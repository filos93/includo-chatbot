import crypto from 'crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const {
  getDbMock,
  rateFindOneAndUpdateMock,
  rateCreateIndexMock,
  sessionFindOneMock,
  sessionUpdateOneMock,
  sessionDeleteOneMock,
  keepaliveUpdateOneMock,
  generateChatReplyMock,
  getCoursesByIdsMock,
  ingestCoursesMock,
  retrieveRelevantCoursesMock,
} = vi.hoisted(() => ({
  getDbMock: vi.fn(),
  rateFindOneAndUpdateMock: vi.fn(),
  rateCreateIndexMock: vi.fn(),
  sessionFindOneMock: vi.fn(),
  sessionUpdateOneMock: vi.fn(),
  sessionDeleteOneMock: vi.fn(),
  keepaliveUpdateOneMock: vi.fn(),
  generateChatReplyMock: vi.fn(),
  getCoursesByIdsMock: vi.fn(),
  ingestCoursesMock: vi.fn(),
  retrieveRelevantCoursesMock: vi.fn(),
}));

vi.mock('dotenv/config', () => ({}));

vi.mock('../services/db.js', () => ({
  getDb: getDbMock,
  closeDb: vi.fn(),
}));

vi.mock('../services/geminiService.js', () => ({
  generateChatReply: generateChatReplyMock,
  generateEmbedding: vi.fn(),
}));

vi.mock('../services/ragService.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    buildProfileQuery: actual.buildProfileQuery,
    getCoursesByIds: getCoursesByIdsMock,
    ingestCourses: ingestCoursesMock,
    retrieveRelevantCourses: retrieveRelevantCoursesMock,
  };
});

import { buildProfileQuery } from '../services/ragService.js';

describe('server API routes', () => {
  const originalEnv = { ...process.env };
  let app;

  beforeAll(async () => {
    // Prevent app.listen() on import and exercise production fail-closed checks
    process.env.VERCEL = '1';
    process.env.FRONTEND_URL = 'http://localhost:5173';
    ({ default: app } = await import('../server.js'));
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.CRON_SECRET;
    delete process.env.INGEST_API_KEY;

    rateCreateIndexMock.mockResolvedValue('expiresAt_1');
    rateFindOneAndUpdateMock.mockResolvedValue({ count: 1 });
    sessionFindOneMock.mockResolvedValue(null);
    sessionUpdateOneMock.mockResolvedValue({ acknowledged: true });
    sessionDeleteOneMock.mockResolvedValue({ deletedCount: 1 });
    keepaliveUpdateOneMock.mockResolvedValue({ acknowledged: true });

    getDbMock.mockResolvedValue({
      collection(name) {
        if (name === 'rate_limits') {
          return {
            createIndex: rateCreateIndexMock,
            findOneAndUpdate: rateFindOneAndUpdateMock,
          };
        }
        if (name === 'chat_sessions') {
          return {
            findOne: sessionFindOneMock,
            updateOne: sessionUpdateOneMock,
            deleteOne: sessionDeleteOneMock,
          };
        }
        if (name === 'keepalive') {
          return { updateOne: keepaliveUpdateOneMock };
        }
        throw new Error(`Unexpected collection: ${name}`);
      },
    });
  });

  it('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', service: 'IncluDO Orientation AI' });
  });

  describe('GET /api/cron/keepalive', () => {
    it('fails closed with 503 when CRON_SECRET is missing', async () => {
      const res = await request(app).get('/api/cron/keepalive');
      expect(res.status).toBe(503);
    });

    it('rejects missing or mismatched secrets with 401', async () => {
      process.env.CRON_SECRET = 'super-secret-cron-token';

      const missing = await request(app).get('/api/cron/keepalive');
      const short = await request(app)
        .get('/api/cron/keepalive')
        .set('Authorization', 'Bearer nope');

      expect(missing.status).toBe(401);
      expect(short.status).toBe(401);
    });

    it('pings MongoDB when bearer secret matches', async () => {
      process.env.CRON_SECRET = 'super-secret-cron-token';
      const res = await request(app)
        .get('/api/cron/keepalive')
        .set('Authorization', 'Bearer super-secret-cron-token');

      expect(res.status).toBe(200);
      expect(keepaliveUpdateOneMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('POST /api/courses/ingest', () => {
    it('fails closed with 503 in Vercel when INGEST_API_KEY is missing', async () => {
      const res = await request(app)
        .post('/api/courses/ingest')
        .send([{ id: 'c1', title: 'Ceramica' }]);
      expect(res.status).toBe(503);
    });

    it('rejects invalid x-ingest-key with 401 and accepts valid key', async () => {
      process.env.INGEST_API_KEY = 'valid-ingest-key';
      ingestCoursesMock.mockResolvedValueOnce([
        { id: 'c1', title: 'Ceramica', vectorLength: 3 },
      ]);

      const bad = await request(app)
        .post('/api/courses/ingest')
        .set('x-ingest-key', 'wrong')
        .send([{ id: 'c1', title: 'Ceramica' }]);
      expect(bad.status).toBe(401);

      const good = await request(app)
        .post('/api/courses/ingest')
        .set('x-ingest-key', 'valid-ingest-key')
        .send([{ id: 'c1', title: 'Ceramica' }]);
      expect(good.status).toBe(201);
      expect(ingestCoursesMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('POST /api/chat', () => {
    it('validates body fields', async () => {
      const res = await request(app)
        .post('/api/chat')
        .send({ sessionId: '', message: '' });
      expect(res.status).toBe(400);
    });

    it('returns 429 when rate limit is exceeded and 503 when rate store fails', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      rateFindOneAndUpdateMock.mockResolvedValueOnce({ count: 21 });

      const limited = await request(app)
        .post('/api/chat')
        .send({ sessionId: 's1', message: 'Ciao' });
      expect(limited.status).toBe(429);
      expect(limited.headers['retry-after']).toBeDefined();

      rateFindOneAndUpdateMock.mockRejectedValueOnce(new Error('DB down'));
      const unavailable = await request(app)
        .post('/api/chat')
        .send({ sessionId: 's1', message: 'Ciao' });
      expect(unavailable.status).toBe(503);
      errorSpy.mockRestore();
    });

    it('skips RAG on Step 1, strips wrapped control tags, and saves profile + language', async () => {
      generateChatReplyMock.mockResolvedValueOnce(
        '**`[[STEP:2]] [[LANG:it]]`** Ottima scelta! Quante ore a settimana?'
      );

      const res = await request(app)
        .post('/api/chat')
        .send({ sessionId: 's1', message: 'Ceramica', language: 'it' });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        sessionId: 's1',
        reply: 'Ottima scelta! Quante ore a settimana?',
        step: 2,
        language: 'it',
        retrievedCoursesCount: 0,
      });
      expect(retrieveRelevantCoursesMock).not.toHaveBeenCalled();

      const updateSet = sessionUpdateOneMock.mock.calls[0][1].$set;
      expect(updateSet.profile).toEqual({ interest: 'Ceramica' });
      expect(updateSet.language).toBe('it');
    });

    it('switches persisted language when Gemini emits a new [[LANG:...]] tag', async () => {
      generateChatReplyMock.mockResolvedValueOnce(
        '[[STEP:1]] [[LANG:it]] Perfetto, passiamo subito all’italiano!'
      );

      const res = await request(app)
        .post('/api/chat')
        .send({ sessionId: 's-lang', message: 'italiano', language: 'en' });

      expect(res.status).toBe(200);
      expect(res.body.language).toBe('it');
      expect(res.body.step).toBe(1);
      expect(res.body.reply).toBe('Perfetto, passiamo subito all’italiano!');
      expect(sessionUpdateOneMock.mock.calls[0][1].$set.language).toBe('it');
    });

    it('enforces monotonic step progression when LLM tries to skip ahead', async () => {
      generateChatReplyMock.mockResolvedValueOnce('[[STEP:4]] [[LANG:en]] Skipped?');

      const res = await request(app)
        .post('/api/chat')
        .send({ sessionId: 's1', message: 'hello', language: 'en' });

      expect(res.status).toBe(200);
      expect(res.body.step).toBe(1);
    });

    it('reuses cached course IDs at Step 5 without re-embedding', async () => {
      const profile = {
        interest: 'Ceramica',
        time: '5h',
        format: 'presenza',
        goal: 'lavoro',
      };
      const queryHash = crypto
        .createHash('sha256')
        .update(buildProfileQuery(profile), 'utf8')
        .digest('hex');

      sessionFindOneMock.mockResolvedValueOnce({
        sessionId: 's5',
        profile,
        language: 'it',
        ragCache: { queryHash, courseIds: ['c1'], step: 5 },
        messages: [{ role: 'assistant', content: 'Livello?', step: 5 }],
      });
      getCoursesByIdsMock.mockResolvedValueOnce([
        { id: 'c1', metadata: { title: 'Ceramica', skills: [] } },
      ]);
      generateChatReplyMock.mockResolvedValueOnce(
        '[[STEP:DONE]] [[LANG:it]] Ecco il corso consigliato.'
      );

      const res = await request(app)
        .post('/api/chat')
        .send({ sessionId: 's5', message: 'Principiante', language: 'it' });

      expect(res.status).toBe(200);
      expect(res.body.step).toBe('DONE');
      expect(res.body.retrievedCoursesCount).toBe(1);
      expect(getCoursesByIdsMock).toHaveBeenCalledWith(['c1']);
      expect(retrieveRelevantCoursesMock).not.toHaveBeenCalled();

      const updateSet = sessionUpdateOneMock.mock.calls[0][1].$set;
      expect(updateSet.profile.level).toBe('Principiante');
    });

    it('embeds structured profile once on Step 5 cache miss and persists ragCache', async () => {
      const profile = {
        interest: 'Legno',
        time: '6h',
        format: 'presenza',
        goal: 'mestiere',
      };
      sessionFindOneMock.mockResolvedValueOnce({
        sessionId: 's5-miss',
        profile,
        language: 'it',
        messages: [{ role: 'assistant', content: 'Livello?', step: 5 }],
      });
      retrieveRelevantCoursesMock.mockResolvedValueOnce([
        { id: 'wood', metadata: { title: 'Falegnameria', skills: [] }, score: 0.9 },
      ]);
      generateChatReplyMock.mockResolvedValueOnce(
        '[[STEP:5]] [[LANG:it]] Dimmi il livello.'
      );

      const res = await request(app)
        .post('/api/chat')
        .send({ sessionId: 's5-miss', message: 'asdf', language: 'it' });

      expect(res.status).toBe(200);
      expect(res.body.step).toBe(5);
      expect(res.body.retrievedCoursesCount).toBe(1);
      expect(retrieveRelevantCoursesMock).toHaveBeenCalledWith(
        buildProfileQuery(profile),
        12
      );
      expect(sessionUpdateOneMock.mock.calls[0][1].$set.ragCache.courseIds).toEqual([
        'wood',
      ]);
    });
  });

  describe('GET / DELETE /api/chat/:sessionId', () => {
    it('returns stored messages and language', async () => {
      sessionFindOneMock.mockResolvedValueOnce({
        sessionId: 's1',
        messages: [{ role: 'user', content: 'Hi' }],
        language: 'en',
      });

      const res = await request(app).get('/api/chat/s1');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        sessionId: 's1',
        messages: [{ role: 'user', content: 'Hi' }],
        language: 'en',
      });
    });

    it('deletes session history', async () => {
      const res = await request(app).delete('/api/chat/s1');
      expect(res.status).toBe(200);
      expect(sessionDeleteOneMock).toHaveBeenCalledWith({ sessionId: 's1' });
    });
  });
});
