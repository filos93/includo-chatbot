import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { closeDb, getDb } from './services/db.js';
import { ingestCourses, retrieveRelevantCourses } from './services/ragService.js';
import { generateChatReply } from './services/geminiService.js';
import { buildSystemPrompt } from './prompts/systemPrompt.js';

const app = express();
const PORT = Number(process.env.PORT || 5001);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const maxMessageLength = 4000;

const ALLOWED_ORIGINS = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

// Shared MongoDB Atlas rate limiter (works across parallel Vercel instances)
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 20;     // max 20 requests per IP per minute

let rateLimitIndexReady = null;

function ensureRateLimitIndex(db) {
  if (!rateLimitIndexReady) {
    rateLimitIndexReady = db
      .collection('rate_limits')
      .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
      .catch((err) => {
        rateLimitIndexReady = null;
        console.error('Failed to ensure rate_limits TTL index:', err);
      });
  }
  return rateLimitIndexReady;
}

async function chatRateLimiter(req, res, next) {
  try {
    const rawIp =
      req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
      req.socket?.remoteAddress ||
      'unknown';
    const ipHash = crypto.createHash('sha256').update(rawIp).digest('hex');
    const windowBucket = Math.floor(Date.now() / RATE_LIMIT_WINDOW_MS);
    const key = `${ipHash}:${windowBucket}`;

    const db = await getDb();
    await ensureRateLimitIndex(db);

    const result = await db.collection('rate_limits').findOneAndUpdate(
      { _id: key },
      {
        $inc: { count: 1 },
        $setOnInsert: {
          expiresAt: new Date(Date.now() + RATE_LIMIT_WINDOW_MS * 2),
        },
      },
      { upsert: true, returnDocument: 'after' }
    );

    const count = result?.count ?? 0;
    if (count > RATE_LIMIT_MAX_REQUESTS) {
      res.setHeader('Retry-After', '60');
      return res.status(429).json({
        error: 'Troppe richieste. Attendi qualche secondo e riprova.',
      });
    }

    next();
  } catch (error) {
    console.error('Rate limit error:', error);
    return res.status(503).json({
      error: 'Servizio temporaneamente non disponibile.',
    });
  }
}

const STEP_TAG_RE = /\[{1,2}\s*STEP\s*:\s*(\d+|DONE)\s*\]{1,2}/i;
const STEP_TAG_SOURCE = /\[{1,2}\s*STEP\s*:\s*(?:\d+|DONE)\s*\]{1,2}/.source;

const FENCED_STEP_TAG_RE = new RegExp(
  '```[a-zA-Z0-9_-]*\\s*' + STEP_TAG_SOURCE + '\\s*```',
  'gi'
);
const BOLD_BACKTICK_TAG_RE = new RegExp(
  '(^|[\\s])(\\*\\*|\\*|__|_)(`{1,2})[ \\t]*' +
    STEP_TAG_SOURCE +
    '[ \\t]*\\3\\2(?=$|[\\s.,;:!?])',
  'gi'
);
const BACKTICK_BOLD_TAG_RE = new RegExp(
  '(^|[\\s])(`{1,2})(\\*\\*|\\*|__|_)[ \\t]*' +
    STEP_TAG_SOURCE +
    '[ \\t]*\\3\\2(?=$|[\\s.,;:!?])',
  'gi'
);
const WRAPPED_STEP_TAG_RE = new RegExp(
  '(^|[\\s])(\\*\\*|\\*|__|_|`{1,2})[ \\t]*' +
    STEP_TAG_SOURCE +
    '[ \\t]*\\2(?=$|[\\s.,;:!?])',
  'gi'
);
const BARE_STEP_TAG_RE = new RegExp(STEP_TAG_SOURCE, 'gi');

/**
 * Strips hidden [STEP:...] tags (including Markdown/backtick wrappers)
 * and any orphaned empty backtick artifacts left behind by the LLM.
 *
 * @param {string} rawText
 * @returns {string}
 */
function stripStepTag(rawText) {
  if (typeof rawText !== 'string') return '';

  return rawText
    .replace(FENCED_STEP_TAG_RE, '')
    .replace(BOLD_BACKTICK_TAG_RE, '$1')
    .replace(BACKTICK_BOLD_TAG_RE, '$1')
    .replace(WRAPPED_STEP_TAG_RE, '$1')
    .replace(BARE_STEP_TAG_RE, '')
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
    origin(origin, callback) {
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
  if (req.get('authorization') !== `Bearer ${cronSecret}`) {
    return res.status(401).json({ error: 'Non autorizzato.' });
  }

  try {
    const db = await getDb();
    await db.collection('keepalive').updateOne(
      { _id: 'ping' },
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
      req.get('x-ingest-key') !== process.env.INGEST_API_KEY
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
 * Retrieves persisted conversational history for a user session.
 */
app.get('/api/chat/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    if (!sessionId || sessionId.length > 100) {
      return res.status(400).json({ error: 'ID sessione non valido.' });
    }
    const db = await getDb();
    const session = await db
      .collection('chat_sessions')
      .findOne({ sessionId });

    res.json({
      sessionId,
      messages: session ? session.messages : [],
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
app.delete('/api/chat/:sessionId', async (req, res) => {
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
 * Main orientation endpoint: loads memory, runs RAG search, generates LLM reply, persists turn.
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
    const normalizedLanguage =
      language === 'en' || language === 'it' ? language : null;

    const db = await getDb();
    const sessionsCol = db.collection('chat_sessions');

    // 1. Retrieve existing conversation memory
    const existingSession = await sessionsCol.findOne({ sessionId: normalizedSessionId });
    const history = Array.isArray(existingSession?.messages)
      ? existingSession.messages.slice(-39)
      : [];

    // Determine current active step from the last assistant turn (defaults to 1)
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

    // 2. Build semantic query from all user messages in the conversation so far
    const aggregatedUserContext = updatedHistory
      .filter((m) => m.role === 'user')
      .slice(-20)
      .map((m) => m.content.slice(0, 1000))
      .join(' | ');

    // 3. Retrieve relevant courses via RAG (8 results to support primary + complementary matches)
    const relevantCourses = await retrieveRelevantCourses(aggregatedUserContext, 8);

    // 4. Construct system prompt anchored to currentStep & call Gemini
    const systemPrompt = buildSystemPrompt(
      relevantCourses,
      normalizedLanguage,
      currentStep
    );
    const rawAssistantReply = await generateChatReply(systemPrompt, updatedHistory);

    const stepMatch = rawAssistantReply.match(STEP_TAG_RE);
    const rawParsedStep = stepMatch
      ? stepMatch[1].toUpperCase() === 'DONE'
        ? 'DONE'
        : Number(stepMatch[1])
      : null;

    // Enforce monotonic single-step progression (never skip steps or lose state)
    let parsedStep = currentStep;
    if (typeof currentStep === 'number') {
      const allowedNextStep = currentStep < 5 ? currentStep + 1 : 'DONE';
      if (rawParsedStep === currentStep || rawParsedStep === allowedNextStep) {
        parsedStep = rawParsedStep;
      }
    } else if (currentStep === 'DONE') {
      parsedStep = 'DONE';
    }

    const assistantReply = stripStepTag(rawAssistantReply);

    // 5. Persist updated conversation in MongoDB
    const finalHistory = [
      ...updatedHistory,
      {
        role: 'assistant',
        content: assistantReply,
        step: parsedStep,
        timestamp: new Date(),
      },
    ];

    await sessionsCol.updateOne(
      { sessionId: normalizedSessionId },
      {
        $set: {
          sessionId: normalizedSessionId,
          messages: finalHistory.slice(-40),
          updatedAt: new Date(),
        },
        $setOnInsert: { createdAt: new Date() },
      },
      { upsert: true }
    );

    res.json({
      sessionId: normalizedSessionId,
      reply: assistantReply,
      step: parsedStep,
      retrievedCoursesCount: relevantCourses.length,
    });
  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({ error: 'Errore nella generazione della risposta.' });
  }
});

app.use((error, _req, res, _next) => {
  if (error?.type === 'entity.too.large' || error?.status === 413) {
    return res.status(413).json({ error: 'Payload troppo grande.' });
  }
  if (error?.type === 'entity.parse.failed' || error?.status === 400) {
    return res.status(400).json({ error: 'JSON non valido.' });
  }
  console.error('Request error:', error);
  res.status(500).json({ error: 'Si è verificato un errore durante la richiesta.' });
});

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
