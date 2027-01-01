// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useChat } from '../src/hooks/useChat.js';
import { translations } from '../src/i18n/translations.js';

function mockJsonResponse(body, { ok = true, status = ok ? 200 : 500 } = {}) {
  return {
    ok,
    status,
    text: vi.fn().mockResolvedValue(JSON.stringify(body)),
  };
}

describe('useChat', () => {
  let fetchMock;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('loads persisted history on mount and notifies onHistoryLoaded', async () => {
    const onHistoryLoaded = vi.fn();
    fetchMock.mockResolvedValueOnce(
      mockJsonResponse({
        sessionId: 'session-1',
        messages: [{ role: 'user', content: 'Ciao' }],
        language: 'it',
      })
    );

    const { result } = renderHook(() =>
      useChat({
        sessionId: 'session-1',
        selectedLanguage: null,
        activeLang: 'it',
        onHistoryLoaded,
      })
    );

    await waitFor(() => {
      expect(result.current.serverMessages).toHaveLength(1);
    });

    expect(fetchMock).toHaveBeenCalledWith('/api/chat/session-1');
    expect(onHistoryLoaded).toHaveBeenCalledWith('it');
    expect(result.current.displayedMessages[0]).toEqual({
      role: 'assistant',
      content: translations.it.welcomeMessage,
    });
  });

  it('keeps displayedMessages empty before language selection when history is empty', async () => {
    const onHistoryLoaded = vi.fn();
    fetchMock.mockResolvedValueOnce(
      mockJsonResponse({ sessionId: 'session-empty', messages: [], language: null })
    );

    const { result } = renderHook(() =>
      useChat({
        sessionId: 'session-empty',
        selectedLanguage: null,
        activeLang: 'it',
        onHistoryLoaded,
      })
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    expect(onHistoryLoaded).not.toHaveBeenCalled();
    expect(result.current.displayedMessages).toEqual([]);
  });

  it('sends messages, syncs detected language, tracks DONE step, and extracts courses', async () => {
    const onLanguageDetected = vi.fn();
    fetchMock.mockResolvedValueOnce(
      mockJsonResponse({ sessionId: 'session-2', messages: [], language: null })
    );

    const { result } = renderHook(() =>
      useChat({
        sessionId: 'session-2',
        selectedLanguage: null,
        activeLang: 'it',
        onLanguageDetected,
      })
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    let blankSent;
    await act(async () => {
      blankSent = await result.current.sendMessage('   ');
    });
    expect(blankSent).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const finalReply = `Here are your options:
\`\`\`includo-courses
[{"title": "Ceramics", "duration": "3 months", "modality": "In-person", "skills": ["Wheel"], "whyItFits": "Fits your schedule."}]
\`\`\``;
    fetchMock.mockResolvedValueOnce(
      mockJsonResponse({
        sessionId: 'session-2',
        reply: finalReply,
        step: 'DONE',
        language: 'en',
      })
    );

    let sent;
    await act(async () => {
      sent = await result.current.sendMessage('  I want ceramics  ');
    });

    expect(sent).toBe(true);
    expect(fetchMock).toHaveBeenLastCalledWith('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: 'session-2',
        message: 'I want ceramics',
        language: null,
      }),
    });
    expect(onLanguageDetected).toHaveBeenCalledWith('en');
    expect(result.current.isStepDoneFlag).toBe(true);
    expect(result.current.currentStepNumber).toBe(translations.it.steps.length);
    expect(result.current.latestRecommendedCourses).toEqual([
      {
        title: 'Ceramics',
        duration: '3 months',
        modality: 'In-person',
        skills: ['Wheel'],
        whyItFits: 'Fits your schedule.',
      },
    ]);
  });

  it('surfaces backend error messages and falls back on malformed JSON', async () => {
    fetchMock.mockResolvedValueOnce(
      mockJsonResponse({ sessionId: 'session-err', messages: [], language: 'it' })
    );

    const { result } = renderHook(() =>
      useChat({
        sessionId: 'session-err',
        selectedLanguage: 'it',
        activeLang: 'it',
      })
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    fetchMock.mockResolvedValueOnce(
      mockJsonResponse({ error: 'Troppe richieste.' }, { ok: false, status: 429 })
    );

    await act(async () => {
      const ok = await result.current.sendMessage('Ciao');
      expect(ok).toBe(false);
    });
    expect(result.current.error).toBe('Troppe richieste.');

    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: vi.fn().mockResolvedValue('not-json'),
    });

    await act(async () => {
      const ok = await result.current.sendMessage('Ciao ancora');
      expect(ok).toBe(false);
    });
    expect(result.current.error).toBe(translations.it.genericError);
  });

  it('deletes session on resetChat and skips the redundant GET for the new sessionId', async () => {
    fetchMock.mockResolvedValueOnce(
      mockJsonResponse({
        sessionId: 'session-old',
        messages: [{ role: 'user', content: 'Ciao' }],
        language: 'it',
      })
    );

    const { result, rerender } = renderHook(
      ({ sessionId }) =>
        useChat({
          sessionId,
          selectedLanguage: 'it',
          activeLang: 'it',
        }),
      { initialProps: { sessionId: 'session-old' } }
    );

    await waitFor(() => {
      expect(result.current.serverMessages).toHaveLength(1);
    });

    fetchMock.mockResolvedValueOnce(
      mockJsonResponse({ message: 'Conversazione resettata.' })
    );

    await act(async () => {
      const didReset = await result.current.resetChat(() => {
        rerender({ sessionId: 'session-new' });
      });
      expect(didReset).toBe(true);
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenLastCalledWith('/api/chat/session-old', {
      method: 'DELETE',
    });
    expect(result.current.serverMessages).toEqual([]);
  });
});
