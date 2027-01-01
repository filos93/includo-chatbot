import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { closeDb, getDb } from './services/db.js';
import {
  buildProfileQuery,
  getCoursesByIds,
  ingestCourses,
  retrieveRelevantCourses,
} from './services/ragService.js';
import { generateChatReply } from './services/geminiService.js';
import { buildSystemPrompt } from './prompts/systemPrompt.js';

const app = express();
const PORT = Number(process.env.PORT || 5001);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const maxMessageLength = 4000;

/** @type {Record<number, string>} */
const STEP_PROFILE_FIELDS = {
  1: 'interest',
  2: 'time',
  3: 'format',
  4: 'goal',
  5: 'level',
};

const ALLOWED_ORIGINS = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

// Shared MongoDB Atlas rate limiter (works across parallel Vercel instances)
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const CHAT_RATE_LIMIT_MAX = 20; // POST /api/chat
const SESSION_READ_RATE_LIMIT_MAX = 60; // GET /api/chat/:sessionId
const SESSION_DELETE_RATE_LIMIT_MAX = 15; // DELETE /api/chat/:sessionId

/** @type {Promise<string | void> | null} */
let rateLimitIndexReady = null;

/**
 * Ensures the TTL index exists for the shared rate_limits collection.
 *
 * @param {import('mongodb').Db} db
 * @returns {Promise<string | void>}
 */
function ensureRateLimitIndex(db) {
  if (!rateLimitIndexReady) {
    rateLimitIndexReady = db
      .collection('rate_limits')
      .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
      .catch((/** @type {unknown} */ err) => {
        rateLimitIndexReady = null;
        console.error('Failed to ensure rate_limits TTL index:', err);
      });
  }
  return rateLimitIndexReady;
}

/**
 * Compares two strings in constant time using SHA-256 digests so
 * mismatched lengths neither throw a RangeError nor leak secret length.
 *
 * @param {unknown} provided
 * @param {string | undefined} expected
 * @returns {boolean}
 */
function safeCompareSecret(provided, expected) {
  if (
    typeof provided !== 'string' ||
    typeof expected !== 'string' ||
    provided.length === 0 ||
    expected.length === 0
  ) {
    return false;
  }

  const providedDigest = crypto.createHash('sha256').update(provided, 'utf8').digest();
  const expectedDigest = crypto.createHash('sha256').update(expected, 'utf8').digest();

  return crypto.timingSafeEqual(providedDigest, expectedDigest);
}

/**
 * Builds a MongoDB-backed fixed-window rate limiter scoped per route group.
 * Preserves fail-closed (503) behavior if the rate_limits store is unreachable.
 *
 * @param {object} options
 * @param {string} options.scope - Bucket prefix so routes do not share quotas.
 * @param {number} options.maxRequests - Maximum requests per hashed IP per window.
 * @param {number} [options.windowMs=60000] - Window length in milliseconds.
 * @returns {import('express').RequestHandler}
 */
function createRateLimiter({ scope, maxRequests, windowMs = RATE_LIMIT_WINDOW_MS }) {
  return async (req, res, next) => {
    try {
      const forwardedFor = req.headers['x-forwarded-for'];
      const rawIp =
        (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor)
          ?.split(',')[0]
          ?.trim() ||
        req.socket?.remoteAddress ||
        'unknown';

      const ipHash = crypto.createHash('sha256').update(rawIp).digest('hex');
      const now = Date.now();
      const windowBucket = Math.floor(now / windowMs);
      const key = `${scope}:${ipHash}:${windowBucket}`;
      const expiresAt = new Date((windowBucket + 2) * windowMs);

      const db = await getDb();
      await ensureRateLimitIndex(db);

      const result = await db.collection('rate_limits').findOneAndUpdate(
        { _id: /** @type {any} */ (key) },
        {
          $inc: { count: 1 },
          $setOnInsert: { expiresAt },
        },
        { upsert: true, returnDocument: 'after' }
      );

      // Handles MongoDB driver v6+ (doc directly) and v5 ({ value }).
      const count = result?.count ?? result?.value?.count ?? 0;
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - count)));

      if (count > maxRequests) {
        const retryAfterSec = Math.max(
          1,
          Math.ceil(((windowBucket + 1) * windowMs - now) / 1000)
        );
        res.setHeader('Retry-After', String(retryAfterSec));
        return res.status(429).json({
          error: 'Troppe richieste. Attendi qualche secondo e riprova.',
        });
      }

      next();
    } catch (error) {
      console.error(`Rate limit error (${scope}):`, error);
      return res.status(503).json({
        error: 'Servizio temporaneamente non disponibile.',
      });
    }
  };
}

const chatRateLimiter = createRateLimiter({
  scope: 'chat',
  maxRequests: CHAT_RATE_LIMIT_MAX,
});
const sessionReadRateLimiter = createRateLimiter({
  scope: 'session_read',
  maxRequests: SESSION_READ_RATE_LIMIT_MAX,
});
const sessionDeleteRateLimiter = createRateLimiter({
  scope: 'session_delete',
  maxRequests: SESSION_DELETE_RATE_LIMIT_MAX,
});

const STEP_TAG_RE = /\[{1,2}\s*STEP\s*:\s*(\d+|DONE)\s*\]{1,2}/i;
const LANG_TAG_RE = /\[{1,2}\s*LANG\s*:\s*(it|en)\s*\]{1,2}/i;
const SUBSTEP_TAG_RE = /\[{1,2}\s*SUBSTEP\s*:\s*(1B)\s*\]{1,2}/i;
const STEP_TAG_SOURCE = /\[{1,2}\s*STEP\s*:\s*(?:\d+|DONE)\s*\]{1,2}/.source;
const LANG_TAG_SOURCE = /\[{1,2}\s*LANG\s*:\s*(?:it|en)\s*\]{1,2}/.source;
const SUBSTEP_TAG_SOURCE = /\[{1,2}\s*SUBSTEP\s*:\s*1B\s*\]{1,2}/.source;

const CONTROL_TAG_SOURCE = `(?:${STEP_TAG_SOURCE}|${LANG_TAG_SOURCE}|${SUBSTEP_TAG_SOURCE})`;
const CONTROL_TAG_GROUP_SOURCE = `${CONTROL_TAG_SOURCE}(?:[ \\t]*${CONTROL_TAG_SOURCE})*`;

const FENCED_CONTROL_TAG_RE = new RegExp(
  '```[a-zA-Z0-9_-]*\\s*' +
    CONTROL_TAG_SOURCE +
    '(?:[ \\t\\r\\n]*' +
    CONTROL_TAG_SOURCE +
    ')*\\s*```',
  'gi'
);
const BOLD_BACKTICK_TAG_RE = new RegExp(
  '(^|[\\s])(\\*\\*|\\*|__|_)(`{1,2})[ \\t]*' +
    CONTROL_TAG_GROUP_SOURCE +
    '[ \\t]*\\3\\2(?=$|[\\s.,;:!?])',
  'gi'
);
const BACKTICK_BOLD_TAG_RE = new RegExp(
  '(^|[\\s])(`{1,2})(\\*\\*|\\*|__|_)[ \\t]*' +
    CONTROL_TAG_GROUP_SOURCE +
    '[ \\t]*\\3\\2(?=$|[\\s.,;:!?])',
  'gi'
);
const WRAPPED_CONTROL_TAG_RE = new RegExp(
  '(^|[\\s])(\\*\\*|\\*|__|_|`{1,2})[ \\t]*' +
    CONTROL_TAG_GROUP_SOURCE +
    '[ \\t]*\\2(?=$|[\\s.,;:!?])',
  'gi'
);
const BARE_CONTROL_TAG_RE = new RegExp(CONTROL_TAG_SOURCE, 'gi');

/**
 * Strips hidden [STEP:...], [LANG:...], and [SUBSTEP:...] tags (including
 * Markdown/backtick wrappers) and any orphaned empty backtick artifacts left by the LLM.
 *
 * @param {string} rawText
 * @returns {string}
 */
function stripControlTags(rawText) {
  if (typeof rawText !== 'string') return '';

  return rawText
    .replace(FENCED_CONTROL_TAG_RE, '')
    .replace(BOLD_BACKTICK_TAG_RE, '$1')
    .replace(BACKTICK_BOLD_TAG_RE, '$1')
    .replace(WRAPPED_CONTROL_TAG_RE, '$1')
    .replace(BARE_CONTROL_TAG_RE, '')
    .replace(/^[ \t]*`{1,2}(?:[ \t]+`{1,2})*[ \t]*$/gm, '')
    .replace(/^[ \t]*`[ \t]*`(?=\s|$)/gm, '')
    .replace(/(?:^|[ \t])`[ \t]*`[ \t]*$/gm, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/(?<=\S)[ \t]{2,}(?=\S)/g, ' ')
    .trim();
}

app.use(
  cors({
    origin(
      /** @type {string | undefined} */ origin,
      /** @type {(err: Error | null, allow?: boolean) => void} */ callback
    ) {
      if (!origin || ALLOWED_ORIGINS.includes(origin.replace(/\/+$/, ''))) {
        return callback(null, true);
      }
      return callback(null, false);
    },
  })
);
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'IncluDO Orientation AI' });
});

// Daily Vercel Cron target to keep MongoDB Atlas free-tier active
app.get('/api/cron/keepalive', async (req, res) => {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return res.status(503).json({ error: 'CRON_SECRET non configurato.' });
  }
  if (!safeCompareSecret(req.get('authorization'), `Bearer ${cronSecret}`)) {
    return res.status(401).json({ error: 'Non autorizzato.' });
  }

  try {
    const db = await getDb();
    await db
      .collection('keepalive')
      .updateOne(
        { _id: /** @type {any} */ ('ping') },
        { $set: { lastSeen: new Date() } },
        { upsert: true }
      );
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  } catch (error) {
    console.error('Keepalive error:', error);
    res.status(500).json({ error: 'Errore nel keepalive del database.' });
  }
});

/**
 * POST /api/courses/ingest
 * Accepts a JSON array of courses, builds strings, generates embeddings, and stores in DB.
 * If body is empty, falls back to local ./data/courses.json for quick seeding.
 */
app.post('/api/courses/ingest', async (req, res) => {
  try {
    if (process.env.VERCEL && !process.env.INGEST_API_KEY) {
      return res.status(503).json({ error: 'INGEST_API_KEY non configurata.' });
    }
    if (
      process.env.INGEST_API_KEY &&
      !safeCompareSecret(req.get('x-ingest-key'), process.env.INGEST_API_KEY)
    ) {
      return res.status(401).json({ error: 'Non autorizzato.' });
    }

    let courses = Array.isArray(req.body) ? req.body : req.body?.courses;
    if (!Array.isArray(courses) || courses.length === 0) {
      const filePath = path.join(__dirname, 'data', 'courses.json');
      const raw = await fs.readFile(filePath, 'utf-8');
      courses = JSON.parse(raw);
    }

    const ingested = await ingestCourses(courses);
    res.status(201).json({
      message: `${ingested.length} corsi indicizzati con successo nel database vettoriale.`,
      courses: ingested,
    });
  } catch (error) {
    console.error('Ingest error:', error);
    res.status(500).json({ error: 'Errore durante l’indicizzazione dei corsi.' });
  }
});

/**
 * GET /api/chat/:sessionId
 * Retrieves persisted conversational history and active language for a user session.
 */
app.get('/api/chat/:sessionId', sessionReadRateLimiter, async (req, res) => {
  try {
    const { sessionId } = req.params;
    if (!sessionId || sessionId.length > 100) {
      return res.status(400).json({ error: 'ID sessione non valido.' });
    }
    const db = await getDb();
    const session = await db.collection('chat_sessions').findOne({ sessionId });

    res.json({
      sessionId,
      messages: session ? session.messages : [],
      language:
        session?.language === 'it' || session?.language === 'en'
          ? session.language
          : null,
    });
  } catch (error) {
    console.error('Fetch history error:', error);
    res.status(500).json({ error: 'Errore nel recupero della conversazione.' });
  }
});

/**
 * DELETE /api/chat/:sessionId
 * Clears a session to restart the orientation flow.
 */
app.delete('/api/chat/:sessionId', sessionDeleteRateLimiter, async (req, res) => {
  try {
    const { sessionId } = req.params;
    if (!sessionId || sessionId.length > 100) {
      return res.status(400).json({ error: 'ID sessione non valido.' });
    }
    const db = await getDb();
    await db.collection('chat_sessions').deleteOne({ sessionId });
    res.json({ message: 'Conversazione resettata.' });
  } catch (error) {
    console.error('Reset error:', error);
    res.status(500).json({ error: 'Errore nel reset della chat.' });
  }
});

/**
 * POST /api/chat
 * Main orientation endpoint: loads memory, skips RAG on Steps 1–4,
 * embeds structured profile once on Step 5 / DONE (cached in MongoDB),
 * generates LLM reply, syncs detected language, and persists turn + profile.
 */
app.post('/api/chat', chatRateLimiter, async (req, res) => {
  try {
    const { sessionId, message, language } = req.body || {};
    if (
      typeof sessionId !== 'string' ||
      !sessionId.trim() ||
      sessionId.length > 100 ||
      typeof message !== 'string' ||
      !message.trim() ||
      message.length > maxMessageLength
    ) {
      return res.status(400).json({
        error: `Inserisci un ID sessione valido e un messaggio di massimo ${maxMessageLength} caratteri.`,
      });
    }
    const normalizedSessionId = sessionId.trim();
    const normalizedMessage = message.trim();
    const normalizedLanguage = language === 'en' || language === 'it' ? language : null;

    const db = await getDb();
    const sessionsCol = db.collection('chat_sessions');

    // 1. Retrieve existing conversation memory
    const existingSession = await sessionsCol.findOne({ sessionId: normalizedSessionId });
    const history = Array.isArray(existingSession?.messages)
      ? existingSession.messages.slice(-39)
      : [];

    const existingProfile =
      existingSession?.profile && typeof existingSession.profile === 'object'
        ? existingSession.profile
        : {};
    const existingStep1FollowUpAsked = Boolean(existingSession?.step1FollowUpAsked);
    const existingRagCache = existingSession?.ragCache || null;
    const sessionLanguage =
      existingSession?.language === 'it' || existingSession?.language === 'en'
        ? existingSession.language
        : null;
    const effectiveLanguage = normalizedLanguage ?? sessionLanguage;

    // Determine current active step from the last assistant turn (defaults to 1)
    /** @type {number | 'DONE'} */
    let currentStep = 1;
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].role === 'assistant') {
        const prevStep = history[i].step;
        if (prevStep === 'DONE') {
          currentStep = 'DONE';
        } else if (typeof prevStep === 'number' && prevStep >= 1 && prevStep <= 5) {
          currentStep = prevStep;
        }
        break;
      }
    }

    // Append current user message
    const updatedHistory = [
      ...history,
      { role: 'user', content: normalizedMessage, timestamp: new Date() },
    ];

    // 2. Skip RAG on Steps 1–4 (systemPrompt only uses broad area themes there — no course menu).
    //    On Step 5 / DONE, embed the compact structured profile only on cache miss.
    /** @type {Array<{ id: string, metadata: import('./services/ragService.js').CourseMetadata }>} */
    let relevantCourses = [];
    let nextRagCache = existingRagCache;

    if (currentStep === 5 || currentStep === 'DONE') {
      const structuredQuery = buildProfileQuery(existingProfile);
      const queryText =
        structuredQuery ||
        updatedHistory
          .filter((m) => m.role === 'user')
          .slice(-5)
          .map((m) => m.content.slice(0, 300))
          .join(' | ');

      const queryHash = crypto
        .createHash('sha256')
        .update(queryText, 'utf8')
        .digest('hex');

      if (
        existingRagCache?.queryHash === queryHash &&
        Array.isArray(existingRagCache.courseIds) &&
        existingRagCache.courseIds.length > 0
      ) {
        relevantCourses = await getCoursesByIds(existingRagCache.courseIds);
      }

      // Cache miss or stale course IDs (e.g., catalog re-ingested) -> embed once.
      // Retrieve up to 12 so a Step 3 craft-to-online switch never starves Track B courses.
      if (relevantCourses.length === 0) {
        relevantCourses = await retrieveRelevantCourses(queryText, 12);
        if (relevantCourses.length > 0) {
          nextRagCache = {
            queryHash,
            courseIds: relevantCourses.map((course) => course.id),
            step: currentStep,
            updatedAt: new Date(),
          };
        }
      }
    }

    // 3. Construct system prompt anchored to currentStep & effectiveLanguage, then call Gemini
    const systemPrompt = buildSystemPrompt(
      relevantCourses,
      effectiveLanguage,
      currentStep,
      { step1FollowUpAsked: existingStep1FollowUpAsked }
    );
    const rawAssistantReply = await generateChatReply(systemPrompt, updatedHistory);

    const stepMatch = rawAssistantReply.match(STEP_TAG_RE);
    const rawParsedStep = stepMatch
      ? stepMatch[1].toUpperCase() === 'DONE'
        ? 'DONE'
        : Number(stepMatch[1])
      : null;

    // Enforce monotonic single-step progression (never skip steps or lose state)
    /** @type {number | 'DONE'} */
    let parsedStep = currentStep;
    if (typeof currentStep === 'number') {
      const allowedNextStep = currentStep < 5 ? currentStep + 1 : 'DONE';
      if (rawParsedStep === currentStep || rawParsedStep === allowedNextStep) {
        parsedStep = rawParsedStep;
      }
    } else if (currentStep === 'DONE') {
      parsedStep = 'DONE';
    }

    const langMatch = rawAssistantReply.match(LANG_TAG_RE);
    const rawParsedLang = langMatch ? langMatch[1].toLowerCase() : null;
    const parsedLanguage =
      rawParsedLang === 'it' || rawParsedLang === 'en'
        ? rawParsedLang
        : effectiveLanguage;

    const substepMatch = rawAssistantReply.match(SUBSTEP_TAG_RE);
    const rawSubstep = substepMatch ? substepMatch[1].toUpperCase() : null;

    const assistantReply = stripControlTags(rawAssistantReply);

    // Track the single Step 1 Option B follow-up and merge Turn 1 + Turn 2 interests
    const nextProfile = { ...existingProfile };
    let nextStep1FollowUpAsked = existingStep1FollowUpAsked;

    if (currentStep === 1 && parsedStep === 1 && rawSubstep === '1B') {
      if (!existingStep1FollowUpAsked) {
        nextProfile.interest = normalizedMessage.slice(0, 300);
        nextStep1FollowUpAsked = true;
      }
    } else if (
      typeof currentStep === 'number' &&
      parsedStep !== currentStep &&
      STEP_PROFILE_FIELDS[currentStep]
    ) {
      const field = STEP_PROFILE_FIELDS[currentStep];
      if (currentStep === 1 && existingProfile.interest) {
        nextProfile[field] =
          `${existingProfile.interest.slice(0, 140)} — ${normalizedMessage.slice(0, 150)}`;
      } else {
        nextProfile[field] = normalizedMessage.slice(0, 300);
      }
      if (currentStep === 1) {
        nextStep1FollowUpAsked = false;
      }
    }

    // 4. Persist updated conversation, profile, language, and RAG cache in MongoDB
    const finalHistory = [
      ...updatedHistory,
      {
        role: 'assistant',
        content: assistantReply,
        step: parsedStep,
        timestamp: new Date(),
      },
    ];

    /** @type {Record<string, any>} */
    const updateFields = {
      sessionId: normalizedSessionId,
      messages: finalHistory.slice(-40),
      profile: nextProfile,
      step1FollowUpAsked: nextStep1FollowUpAsked,
      updatedAt: new Date(),
    };
    if (nextRagCache) {
      updateFields.ragCache = nextRagCache;
    }
    if (parsedLanguage) {
      updateFields.language = parsedLanguage;
    }

    await sessionsCol.updateOne(
      { sessionId: normalizedSessionId },
      {
        $set: updateFields,
        $setOnInsert: { createdAt: new Date() },
      },
      { upsert: true }
    );

    res.json({
      sessionId: normalizedSessionId,
      reply: assistantReply,
      step: parsedStep,
      language: parsedLanguage,
      retrievedCoursesCount: relevantCourses.length,
    });
  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({ error: 'Errore nella generazione della risposta.' });
  }
});

/** @type {import('express').ErrorRequestHandler<any, { error: string }>} */
const errorHandler = (error, _req, res, _next) => {
  if (error?.type === 'entity.too.large' || error?.status === 413) {
    return res.status(413).json({ error: 'Payload troppo grande.' });
  }
  if (error?.type === 'entity.parse.failed' || error?.status === 400) {
    return res.status(400).json({ error: 'JSON non valido.' });
  }
  console.error('Request error:', error);
  res.status(500).json({ error: 'Si è verificato un errore durante la richiesta.' });
};

app.use(errorHandler);

if (!process.env.VERCEL) {
  const server = app.listen(PORT, () => {
    console.log(`IncluDO Backend running on http://localhost:${PORT}`);
  });

  const shutdown = () => {
    server.close(async () => {
      await closeDb();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

export default app;
