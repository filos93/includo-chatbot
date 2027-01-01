import { GoogleGenAI } from '@google/genai';
import 'dotenv/config';

/** @type {GoogleGenAI | null} */
let aiClient = null;

/**
 * Lazily initializes the Gemini SDK client so importing this module
 * in tests does not require a live API key at load time.
 *
 * @returns {GoogleGenAI}
 */
function getClient() {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY non configurata.');
    }
    aiClient = new GoogleGenAI({ apiKey });
  }
  return aiClient;
}

/**
 * Delays execution for the specified number of milliseconds.
 *
 * @param {number} ms
 * @returns {Promise<void>}
 */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Generates a vector embedding using the configured embedding model.
 * Fails loudly instead of falling back to another model, which would
 * mix incompatible vector spaces with already-indexed courses.
 *
 * @param {string} text
 * @returns {Promise<number[]>}
 */
export async function generateEmbedding(text) {
  if (typeof text !== 'string' || !text.trim()) {
    throw new TypeError('Il testo per l’embedding deve essere una stringa non vuota.');
  }

  const ai = getClient();
  const embeddingModel = process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001';
  const response = await ai.models.embedContent({
    model: embeddingModel,
    contents: text,
  });

  const values = response?.embeddings?.[0]?.values;
  if (!Array.isArray(values) || values.length === 0) {
    throw new Error(`Risposta embedding vuota dal modello ${embeddingModel}.`);
  }

  return values;
}

/**
 * Generates the chatbot response with automatic retry on 503/429 spikes
 * and fallback models if the primary model is congested.
 * Non-retryable client/auth errors (400/401/403) fail immediately.
 *
 * @param {string} systemInstruction
 * @param {Array<{ role: string, content: string }>} historyMessages
 * @returns {Promise<string>}
 */
export async function generateChatReply(systemInstruction, historyMessages) {
  const ai = getClient();
  const contents = historyMessages.map((msg) => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: msg.content }],
  }));

  const primaryModel = process.env.GEMINI_CHAT_MODEL || 'gemini-3.5-flash-lite';
  const candidateModels = [
    ...new Set([primaryModel, 'gemini-3.5-flash', 'gemini-flash-latest']),
  ];

  let lastError;

  for (const model of candidateModels) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents,
          config: { systemInstruction },
        });
        if (typeof response?.text !== 'string' || !response.text.trim()) {
          throw new Error(`Risposta vuota dal modello ${model}.`);
        }
        return response.text;
      } catch (err) {
        lastError = err;
        const status =
          typeof err === 'object' && err !== null && 'status' in err
            ? err.status
            : undefined;

        // Fail fast on bad requests or invalid API keys instead of hitting fallback models
        if (status === 400 || status === 401 || status === 403) {
          throw err;
        }

        // If this model isn't enabled for your key, skip to the next model
        if (status === 404) break;

        // Retry transient 503 (high demand) or 429 (rate limit) errors with backoff
        if ((status === 503 || status === 429) && attempt < 3) {
          const delayMs = attempt * 1500;
          console.warn(`Model ${model} busy (${status}). Retrying in ${delayMs}ms...`);
          await sleep(delayMs);
          continue;
        }

        // Move to next fallback model if retries are exhausted
        break;
      }
    }
  }

  throw lastError;
}
