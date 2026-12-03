import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Generates a vector embedding using Google's free embedding model.
 */
export async function generateEmbedding(text) {
  try {
    const response = await ai.models.embedContent({
      model: 'gemini-embedding-001',
      contents: text,
    });
    return response.embeddings[0].values;
  } catch (err) {
    if (err?.status === 404) {
      const fallback = await ai.models.embedContent({
        model: 'text-embedding-004',
        contents: text,
      });
      return fallback.embeddings[0].values;
    }
    throw err;
  }
}

/**
 * Generates the chatbot response with automatic retry on 503/429 spikes
 * and fallback models if the primary model is congested.
 */
export async function generateChatReply(systemInstruction, historyMessages) {
  const contents = historyMessages.map((msg) => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: msg.content }],
  }));

  const primaryModel = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const candidateModels = [...new Set([primaryModel, 'gemini-3.5-flash', 'gemini-flash-latest'])];

  let lastError;

  for (const model of candidateModels) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents,
          config: { systemInstruction },
        });
        return response.text;
      } catch (err) {
        lastError = err;
        const status = err?.status;

        // If this fallback model isn't enabled for your key, skip to the next model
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
