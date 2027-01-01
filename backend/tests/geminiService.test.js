import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { embedContentMock, generateContentMock } = vi.hoisted(() => ({
  embedContentMock: vi.fn(),
  generateContentMock: vi.fn(),
}));

vi.mock('dotenv/config', () => ({}));

vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn(function () {
    this.models = {
      embedContent: embedContentMock,
      generateContent: generateContentMock,
    };
  }),
}));

describe('geminiService', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
    embedContentMock.mockReset();
    generateContentMock.mockReset();
    process.env = {
      ...originalEnv,
      GEMINI_API_KEY: 'test-key',
      GEMINI_CHAT_MODEL: 'gemini-3.5-flash-lite',
      GEMINI_EMBEDDING_MODEL: 'gemini-embedding-001',
    };
  });

  afterEach(() => {
    vi.useRealTimers();
    process.env = originalEnv;
  });

  it('rejects empty embedding text before calling SDK', async () => {
    const { generateEmbedding } = await import('../services/geminiService.js');
    await expect(generateEmbedding('   ')).rejects.toThrow(TypeError);
    expect(embedContentMock).not.toHaveBeenCalled();
  });

  it('throws when GEMINI_API_KEY is missing on first call', async () => {
    delete process.env.GEMINI_API_KEY;
    const { generateEmbedding } = await import('../services/geminiService.js');
    await expect(generateEmbedding('Ceramica')).rejects.toThrow(
      'GEMINI_API_KEY non configurata.'
    );
  });

  it('uses GEMINI_EMBEDDING_MODEL and does not fall back on 404', async () => {
    embedContentMock.mockRejectedValueOnce({ status: 404 });
    const { generateEmbedding } = await import('../services/geminiService.js');

    await expect(generateEmbedding('Ceramica')).rejects.toMatchObject({ status: 404 });
    expect(embedContentMock).toHaveBeenCalledTimes(1);
    expect(embedContentMock).toHaveBeenCalledWith({
      model: 'gemini-embedding-001',
      contents: 'Ceramica',
    });
  });

  it('returns embedding vector and throws on empty embedding response', async () => {
    embedContentMock.mockResolvedValueOnce({ embeddings: [{ values: [0.1, 0.2] }] });
    const { generateEmbedding } = await import('../services/geminiService.js');

    expect(await generateEmbedding('Legno')).toEqual([0.1, 0.2]);

    embedContentMock.mockResolvedValueOnce({ embeddings: [] });
    await expect(generateEmbedding('Legno')).rejects.toThrow('Risposta embedding vuota');
  });

  it('maps assistant role to model and sends GEMINI_CHAT_MODEL', async () => {
    generateContentMock.mockResolvedValueOnce({ text: 'Ciao!' });
    const { generateChatReply } = await import('../services/geminiService.js');

    const reply = await generateChatReply('System', [
      { role: 'user', content: 'Hi' },
      { role: 'assistant', content: 'Hello' },
    ]);

    expect(reply).toBe('Ciao!');
    expect(generateContentMock).toHaveBeenCalledWith({
      model: 'gemini-3.5-flash-lite',
      contents: [
        { role: 'user', parts: [{ text: 'Hi' }] },
        { role: 'model', parts: [{ text: 'Hello' }] },
      ],
      config: { systemInstruction: 'System' },
    });
  });

  it('fails fast on 400/401/403 without trying fallback models', async () => {
    generateContentMock.mockRejectedValueOnce({ status: 401 });
    const { generateChatReply } = await import('../services/geminiService.js');

    await expect(
      generateChatReply('Sys', [{ role: 'user', content: 'Ciao' }])
    ).rejects.toMatchObject({ status: 401 });
    expect(generateContentMock).toHaveBeenCalledTimes(1);
  });

  it('skips to fallback model on 404', async () => {
    generateContentMock
      .mockRejectedValueOnce({ status: 404 })
      .mockResolvedValueOnce({ text: 'Fallback OK' });
    const { generateChatReply } = await import('../services/geminiService.js');

    const reply = await generateChatReply('Sys', [{ role: 'user', content: 'Ciao' }]);
    expect(reply).toBe('Fallback OK');
    expect(generateContentMock.mock.calls[0][0].model).toBe('gemini-3.5-flash-lite');
    expect(generateContentMock.mock.calls[1][0].model).toBe('gemini-3.5-flash');
  });

  it('retries transient 503 error on the same model', async () => {
    vi.useFakeTimers();
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    generateContentMock
      .mockRejectedValueOnce({ status: 503 })
      .mockResolvedValueOnce({ text: 'Recovered' });

    const { generateChatReply } = await import('../services/geminiService.js');
    const promise = generateChatReply('Sys', [{ role: 'user', content: 'Ciao' }]);
    await vi.advanceTimersByTimeAsync(1500);

    expect(await promise).toBe('Recovered');
    expect(generateContentMock).toHaveBeenCalledTimes(2);
    expect(generateContentMock.mock.calls[1][0].model).toBe('gemini-3.5-flash-lite');
    warnSpy.mockRestore();
  });

  it('throws when model returns blank text', async () => {
    generateContentMock.mockResolvedValue({ text: '   ' });
    const { generateChatReply } = await import('../services/geminiService.js');

    await expect(
      generateChatReply('Sys', [{ role: 'user', content: 'Ciao' }])
    ).rejects.toThrow('Risposta vuota');
  });
});
