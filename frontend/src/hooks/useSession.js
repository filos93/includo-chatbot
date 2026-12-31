import { useCallback, useState } from "react";
import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES } from "../i18n/translations.js";

export const SESSION_STORAGE_KEY = "includo_session_id";
export const LANGUAGE_STORAGE_KEY = "includo_language";

/**
 * Returns the persisted anonymous session ID or creates a new UUID one.
 *
 * @returns {string}
 */
export function getOrCreateSessionId() {
  let id = localStorage.getItem(SESSION_STORAGE_KEY);
  if (!id) {
    id = `session-${crypto.randomUUID()}`;
    localStorage.setItem(SESSION_STORAGE_KEY, id);
  }
  return id;
}

/**
 * Reads the explicitly saved UI language from localStorage, if valid.
 *
 * @returns {import('../i18n/translations.js').LanguageCode | null}
 */
export function getSavedLanguage() {
  const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
  return SUPPORTED_LANGUAGES.includes(saved) ? saved : null;
}

/**
 * Manages the anonymous session identifier and explicit IT/EN preference.
 */
export function useSession() {
  const [sessionId, setSessionId] = useState(getOrCreateSessionId);
  const [selectedLanguage, setSelectedLanguage] = useState(getSavedLanguage);

  const selectLanguage = useCallback((lang) => {
    if (!SUPPORTED_LANGUAGES.includes(lang)) return;
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    setSelectedLanguage(lang);
  }, []);

  const ensureLanguage = useCallback((lang) => {
    if (!getSavedLanguage()) {
      const resolved = SUPPORTED_LANGUAGES.includes(lang)
        ? lang
        : DEFAULT_LANGUAGE;
      localStorage.setItem(LANGUAGE_STORAGE_KEY, resolved);
      setSelectedLanguage(resolved);
    }
  }, []);

  const resetSession = useCallback(() => {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    const newSessionId = getOrCreateSessionId();
    setSessionId(newSessionId);
    setSelectedLanguage(null);
    return newSessionId;
  }, []);

  return {
    sessionId,
    selectedLanguage,
    activeLang: selectedLanguage || DEFAULT_LANGUAGE,
    selectLanguage,
    ensureLanguage,
    resetSession,
  };
}
