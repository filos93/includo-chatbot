// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  LANGUAGE_STORAGE_KEY,
  SESSION_STORAGE_KEY,
  getOrCreateSessionId,
  getSavedLanguage,
  useSession,
} from '../src/hooks/useSession.js';
import { DEFAULT_LANGUAGE } from '../src/i18n/translations.js';

describe('useSession', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('creates and reuses a persistent anonymous session ID', () => {
    const first = getOrCreateSessionId();
    const second = getOrCreateSessionId();

    expect(first).toMatch(/^session-/);
    expect(second).toBe(first);
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBe(first);
  });

  it('returns saved language only when supported', () => {
    expect(getSavedLanguage()).toBeNull();

    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'fr');
    expect(getSavedLanguage()).toBeNull();

    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
    expect(getSavedLanguage()).toBe('en');
  });

  it('selectLanguage persists valid codes and ignores unsupported ones', () => {
    const { result } = renderHook(() => useSession());

    expect(result.current.selectedLanguage).toBeNull();
    expect(result.current.activeLang).toBe(DEFAULT_LANGUAGE);

    act(() => {
      result.current.selectLanguage('de');
    });
    expect(result.current.selectedLanguage).toBeNull();

    act(() => {
      result.current.selectLanguage('en');
    });
    expect(result.current.selectedLanguage).toBe('en');
    expect(result.current.activeLang).toBe('en');
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
  });

  it('ensureLanguage only writes when no language is already saved', () => {
    const { result } = renderHook(() => useSession());

    act(() => {
      result.current.ensureLanguage('en');
    });
    expect(result.current.selectedLanguage).toBe('en');

    act(() => {
      result.current.ensureLanguage('it');
    });
    expect(result.current.selectedLanguage).toBe('en');
  });

  it('ensureLanguage falls back to DEFAULT_LANGUAGE for unsupported values', () => {
    const { result } = renderHook(() => useSession());

    act(() => {
      result.current.ensureLanguage('es');
    });
    expect(result.current.selectedLanguage).toBe(DEFAULT_LANGUAGE);
  });

  it('resetSession rotates the session ID and clears saved language', () => {
    const { result } = renderHook(() => useSession());
    const originalId = result.current.sessionId;

    act(() => {
      result.current.selectLanguage('en');
    });

    let returnedId;
    act(() => {
      returnedId = result.current.resetSession();
    });

    expect(returnedId).not.toBe(originalId);
    expect(result.current.sessionId).toBe(returnedId);
    expect(result.current.selectedLanguage).toBeNull();
    expect(result.current.activeLang).toBe(DEFAULT_LANGUAGE);
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBeNull();
  });
});
