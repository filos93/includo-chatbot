import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { translations } from '../i18n/translations.js';
import { parseAssistantContent } from '../utils/messageParser.js';

const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

/**
 * @typedef {object} ChatMessage
 * @property {string} role
 * @property {string} content
 * @property {number | 'DONE' | null} [step]
 */

/**
 * Safely parses a JSON HTTP response and throws a readable error on failure.
 *
 * @param {Response} response
 * @param {string} fallbackError
 * @returns {Promise<any>}
 */
async function readResponse(response, fallbackError) {
  const raw = await response.text();
  let data = null;

  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    throw new Error(data?.error || fallbackError);
  }
  if (data === null) {
    throw new Error(fallbackError);
  }
  return data;
}

/**
 * Manages persisted chat history, API requests, step progression,
 * language synchronization, and derived recommendations.
 *
 * @param {object} options
 * @param {string} options.sessionId
 * @param {import('../i18n/translations.js').LanguageCode | null} options.selectedLanguage
 * @param {import('../i18n/translations.js').LanguageCode} options.activeLang
 * @param {(lang: import('../i18n/translations.js').LanguageCode | null) => void} [options.onHistoryLoaded]
 * @param {(lang: import('../i18n/translations.js').LanguageCode) => void} [options.onLanguageDetected]
 */
export function useChat({
  sessionId,
  selectedLanguage,
  activeLang,
  onHistoryLoaded,
  onLanguageDetected,
}) {
  const [serverMessages, setServerMessages] = useState(/** @type {ChatMessage[]} */ ([]));
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const genericErrorRef = useRef(translations[activeLang].genericError);
  const onHistoryLoadedRef = useRef(onHistoryLoaded);
  const onLanguageDetectedRef = useRef(onLanguageDetected);
  const skipNextLoadRef = useRef(false);

  useEffect(() => {
    genericErrorRef.current = translations[activeLang].genericError;
  }, [activeLang]);

  useEffect(() => {
    onHistoryLoadedRef.current = onHistoryLoaded;
  }, [onHistoryLoaded]);

  useEffect(() => {
    onLanguageDetectedRef.current = onLanguageDetected;
  }, [onLanguageDetected]);

  useEffect(() => {
    if (skipNextLoadRef.current) {
      skipNextLoadRef.current = false;
      return;
    }

    let active = true;

    async function loadHistory() {
      try {
        const response = await fetch(
          `${API_URL}/api/chat/${encodeURIComponent(sessionId)}`
        );
        const data = await readResponse(response, genericErrorRef.current);
        if (active && data.messages?.length) {
          setServerMessages(data.messages);
          onHistoryLoadedRef.current?.(data.language ?? null);
        }
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error ? loadError.message : genericErrorRef.current
          );
        }
      }
    }

    loadHistory();
    return () => {
      active = false;
    };
  }, [sessionId]);

  const totalSteps = translations[activeLang].steps.length;

  const displayedMessages = useMemo(() => {
    if (!selectedLanguage && serverMessages.length === 0) {
      return [];
    }
    return [
      { role: 'assistant', content: translations[activeLang].welcomeMessage },
      ...serverMessages,
    ];
  }, [selectedLanguage, activeLang, serverMessages]);

  const latestRecommendedCourses = useMemo(() => {
    for (let i = serverMessages.length - 1; i >= 0; i--) {
      if (serverMessages[i].role === 'assistant') {
        const { courses } = parseAssistantContent(serverMessages[i].content);
        if (courses.length > 0) return courses;
      }
    }
    return [];
  }, [serverMessages]);

  const { currentStepNumber, isStepDoneFlag } = useMemo(() => {
    let highestStep = 1;
    let done = false;

    for (const msg of serverMessages) {
      if (msg.role !== 'assistant') continue;
      const step = msg.step ?? parseAssistantContent(msg.content).step;
      if (step === 'DONE') {
        highestStep = totalSteps;
        done = true;
      } else if (typeof step === 'number' && step >= 1 && step <= totalSteps) {
        highestStep = Math.max(highestStep, step);
      }
    }

    return { currentStepNumber: highestStep, isStepDoneFlag: done };
  }, [serverMessages, totalSteps]);

  const sendMessage = useCallback(
    /** @param {string} rawMessage */
    async (rawMessage) => {
      const message = rawMessage.trim();
      if (!message || isLoading) return false;

      /** @type {ChatMessage} */
      const optimisticMessage = { role: 'user', content: message };
      setServerMessages((current) => [...current, optimisticMessage]);
      setError('');
      setIsLoading(true);

      try {
        const response = await fetch(`${API_URL}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId,
            message,
            // Explicit selector value ('it' | 'en'), or null so Gemini detects natively.
            language: selectedLanguage,
          }),
        });
        const data = await readResponse(response, genericErrorRef.current);
        setServerMessages((current) => [
          ...current,
          { role: 'assistant', content: data.reply, step: data.step },
        ]);
        if (data.language === 'it' || data.language === 'en') {
          onLanguageDetectedRef.current?.(data.language);
        }
        return true;
      } catch (sendError) {
        setServerMessages((current) =>
          current.filter((msg) => msg !== optimisticMessage)
        );
        setError(
          sendError instanceof Error ? sendError.message : genericErrorRef.current
        );
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [isLoading, selectedLanguage, sessionId]
  );

  const resetChat = useCallback(
    /** @param {() => void} onResetSession */
    async (onResetSession) => {
      setError('');
      try {
        const response = await fetch(
          `${API_URL}/api/chat/${encodeURIComponent(sessionId)}`,
          { method: 'DELETE' }
        );
        await readResponse(response, genericErrorRef.current);

        // Skip redundant GET for the newly generated client-side UUID
        skipNextLoadRef.current = true;
        onResetSession();
        setServerMessages([]);
        return true;
      } catch (resetError) {
        setError(
          resetError instanceof Error ? resetError.message : genericErrorRef.current
        );
        return false;
      }
    },
    [sessionId]
  );

  return {
    serverMessages,
    displayedMessages,
    isLoading,
    error,
    setError,
    sendMessage,
    resetChat,
    latestRecommendedCourses,
    currentStepNumber,
    isStepDoneFlag,
  };
}
