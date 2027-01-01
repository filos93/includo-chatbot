import { useEffect, useRef, useState } from 'react';
import ChatMessage from './components/ChatMessage.jsx';
import IncludoAvatar from './components/IncludoAvatar.jsx';
import Modal from './components/Modal.jsx';
import ProgressBar from './components/ProgressBar.jsx';
import { useChat } from './hooks/useChat.js';
import { useSession } from './hooks/useSession.js';
import { SUPPORTED_LANGUAGES, translations } from './i18n/translations.js';
import { generateCoursesPngBlob, triggerBlobDownload } from './utils/canvasExport.js';

/**
 * Root layout shell connecting session/language state, chat flow, and export/reset modals.
 */
export default function App() {
  const {
    sessionId,
    selectedLanguage,
    activeLang,
    selectLanguage,
    ensureLanguage,
    resetSession,
  } = useSession();

  const {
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
  } = useChat({
    sessionId,
    selectedLanguage,
    activeLang,
    onHistoryLoaded: ensureLanguage,
    onLanguageDetected: selectLanguage,
  });

  const [input, setInput] = useState('');
  const [showResetModal, setShowResetModal] = useState(false);
  const [exportModalCourses, setExportModalCourses] = useState(
    /** @type {import('./utils/messageParser.js').RecommendedCourse[] | null} */ (null)
  );
  const chatContainerRef = useRef(/** @type {HTMLDivElement | null} */ (null));
  const inputRef = useRef(/** @type {HTMLInputElement | null} */ (null));
  const wasLoadingRef = useRef(false);

  const t = translations[activeLang];
  const hasProgress = Boolean(selectedLanguage) || serverMessages.length > 0;

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [displayedMessages, isLoading]);

  useEffect(() => {
    if (wasLoadingRef.current && !isLoading) {
      inputRef.current?.focus();
    }
    wasLoadingRef.current = isLoading;
  }, [isLoading]);

  /** @param {import('./i18n/translations.js').LanguageCode} lang */
  function handleSelectLanguage(lang) {
    selectLanguage(lang);
    setError('');
  }

  /** @param {import('react').FormEvent<HTMLFormElement>} event */
  async function handleSend(event) {
    event.preventDefault();
    const message = input.trim();
    if (!message || isLoading) return;

    setInput('');

    try {
      const didSend = await sendMessage(message);
      if (didSend === false) {
        setInput((current) => (current.trim() ? current : message));
      }
    } catch (err) {
      console.error('Failed to send message:', err);
      setInput((current) => (current.trim() ? current : message));
    }
  }

  async function confirmReset() {
    setShowResetModal(false);
    setExportModalCourses(null);
    const didReset = await resetChat(resetSession);
    if (didReset) {
      setInput('');
    }
  }

  /** @param {import('./utils/messageParser.js').RecommendedCourse[]} courses */
  async function handleDownloadImage(courses) {
    try {
      const pngBlob = await generateCoursesPngBlob(courses, t);
      if (!pngBlob) {
        throw new Error('Canvas PNG generation returned null');
      }
      triggerBlobDownload(pngBlob, t.imageFilename);
    } catch (err) {
      console.error('Failed to export courses PNG:', err);
      setExportModalCourses(null);
      setError(t.exportImageError);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F3EDE2] via-[#EAE0D0] to-[#DFD2BE] text-stone-800 flex items-center justify-center p-2 sm:p-4">
      <main
        className="w-full max-w-2xl bg-[#FFFDF9] h-[94vh] sm:h-[90vh] min-h-[540px] max-h-[820px] rounded-3xl shadow-xl border border-[#DFD5C5] flex flex-col overflow-hidden"
        aria-label="IncluDO Orientation Chat"
      >
        {/* Chat Header */}
        <header className="shrink-0 bg-[#1B4332] text-[#FFFDF9] px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-2.5 border-b-2 border-[#C85A32]">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight truncate">
                IncluDO
              </h1>
              <span className="hidden sm:inline-block text-[11px] font-medium uppercase tracking-wider bg-[#C85A32] text-white px-2 py-0.5 rounded-full">
                {selectedLanguage ? t.headerBadge : 'Orientamento · Guidance'}
              </span>
            </div>
            <p className="text-xs text-[#D5E5DC] truncate mt-0.5">
              {selectedLanguage
                ? t.headerSubtitle
                : 'Mestieri dei borghi, turismo e digitale · Village crafts, tourism & digital'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasProgress && (
              <div
                className="inline-flex rounded-xl border border-[#3D7D61] bg-[#163829] p-0.5"
                role="group"
                aria-label={t.switchLanguageAria}
              >
                {SUPPORTED_LANGUAGES.map((lang) => {
                  const isActive = activeLang === lang;
                  return (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => handleSelectLanguage(lang)}
                      aria-pressed={isActive}
                      className={`px-2 py-1 text-[11px] font-semibold uppercase rounded-lg transition cursor-pointer ${
                        isActive
                          ? 'bg-[#C85A32] text-white shadow-sm'
                          : 'text-[#D5E5DC] hover:text-white'
                      }`}
                    >
                      {lang}
                    </button>
                  );
                })}
              </div>
            )}

            {latestRecommendedCourses.length > 0 && (
              <button
                type="button"
                onClick={() => setExportModalCourses(latestRecommendedCourses)}
                className="text-xs font-semibold bg-[#C85A32] hover:bg-[#B24C27] text-white px-3 py-2 rounded-xl transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                title={t.saveOrShareBtn}
              >
                <svg
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className="w-3.5 h-3.5"
                  aria-hidden="true"
                >
                  <path d="M10.75 2.75a.75.75 0 0 0-1.5 0v8.614L6.295 8.235a.75.75 0 1 0-1.09 1.03l4.25 4.5a.75.75 0 0 0 1.09 0l4.25-4.5a.75.75 0 0 0-1.09-1.03l-2.955 3.129V2.75Z" />
                  <path d="M3.5 12.75a.75.75 0 0 0-1.5 0v2.5A2.75 2.75 0 0 0 4.75 18h10.5A2.75 2.75 0 0 0 18 15.25v-2.5a.75.75 0 0 0-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5Z" />
                </svg>
                <span className="hidden sm:inline">{t.yourCoursesBtn}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowResetModal(true)}
              disabled={isLoading || !hasProgress}
              title={!hasProgress ? t.newChatTitleDisabled : t.newChatTitleActive}
              className="text-xs font-medium bg-[#275A44] hover:bg-[#326E54] disabled:opacity-40 text-[#F6E8D5] border border-[#3D7D61] px-3 py-2 rounded-xl transition cursor-pointer disabled:cursor-not-allowed"
            >
              {selectedLanguage ? t.newChatBtn : 'Nuova chat · New chat'}
            </button>
          </div>
        </header>

        {/* 5-Step Orientation Progress Indicator */}
        {selectedLanguage && (
          <ProgressBar
            currentStepNumber={currentStepNumber}
            isCompleted={latestRecommendedCourses.length > 0 || isStepDoneFlag}
            t={t}
          />
        )}

        {/* Conversation Feed */}
        <div
          ref={chatContainerRef}
          className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5 includo-chat-wallpaper"
          aria-live="polite"
          aria-relevant="additions"
        >
          {/* Bilingual Onboarding Card */}
          {!selectedLanguage && serverMessages.length === 0 && (
            <article className="flex items-end gap-2.5 justify-start">
              <IncludoAvatar size="sm" />

              <div className="w-full max-w-md bg-[#FFFDF9] border border-[#E6DDD0] rounded-2xl rounded-bl-sm p-5 shadow-md space-y-4">
                <div className="space-y-2.5">
                  <h2 className="text-base font-bold text-[#1B4332]">
                    Benvenuto in IncluDO · Welcome to IncluDO
                  </h2>

                  <div className="text-xs sm:text-sm text-stone-700 leading-relaxed space-y-1.5 bg-[#FAF6F0] border border-[#EAE0D0] rounded-xl p-3">
                    <p>
                      <span className="font-semibold text-[#1B4332]">IT:</span> Corsi{' '}
                      <strong>100% gratuiti</strong> di artigianato e competenze digitali
                      nei borghi italiani, per imparare un mestiere e costruire il tuo
                      futuro.
                    </p>
                    <p className="border-t border-[#E6DDD0] pt-1.5">
                      <span className="font-semibold text-[#C85A32]">EN:</span>{' '}
                      <strong>100% free</strong> craft and digital training courses in
                      Italian villages to learn practical skills and build your future.
                    </p>
                  </div>

                  <p className="text-xs text-stone-500">
                    Scegli la tua lingua · Choose your language
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleSelectLanguage('it')}
                    className="w-full px-4 py-3.5 rounded-xl text-sm font-semibold bg-[#1B4332] hover:bg-[#275A44] text-[#FFFDF9] shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span className="text-base" aria-hidden="true">
                      🇮🇹
                    </span>
                    <span>Continua in Italiano</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectLanguage('en')}
                    className="w-full px-4 py-3.5 rounded-xl text-sm font-semibold bg-[#C85A32] hover:bg-[#B24C27] text-[#FFFDF9] shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span className="text-base" aria-hidden="true">
                      🇬🇧
                    </span>
                    <span>Continue in English</span>
                  </button>
                </div>
              </div>
            </article>
          )}

          {displayedMessages.map((message, index) => (
            <ChatMessage
              key={`${message.role}-${index}-${message.content.slice(0, 12)}`}
              message={message}
              t={t}
              onOpenExport={setExportModalCourses}
            />
          ))}

          {isLoading && (
            <div className="flex items-end gap-2.5" role="status">
              <IncludoAvatar size="sm" />
              <div className="bg-[#FFFDF9] border border-[#E6DDD0] text-stone-600 rounded-2xl rounded-bl-sm px-4 py-3 text-sm shadow-sm flex items-center gap-2">
                <span className="flex gap-1" aria-hidden="true">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C85A32] animate-bounce [animation-delay:-0.3s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C85A32] animate-bounce [animation-delay:-0.15s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C85A32] animate-bounce" />
                </span>
                <span className="text-xs text-stone-500">{t.typingStatus}</span>
              </div>
            </div>
          )}
        </div>

        {/* Error Banner */}
        {error && (
          <p
            className="shrink-0 px-5 py-2.5 text-xs sm:text-sm text-[#9E3518] bg-[#FDF0EC] border-t border-[#F3CFC4]"
            role="alert"
          >
            {error}
          </p>
        )}

        {/* Composer */}
        <form
          onSubmit={handleSend}
          className="shrink-0 p-3 sm:p-4 bg-[#FFFDF9] border-t border-[#E6DDD0] flex items-center gap-2.5"
        >
          <label className="sr-only" htmlFor="chat-message">
            {t.inputAriaLabel}
          </label>
          <input
            ref={inputRef}
            id="chat-message"
            type="text"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={selectedLanguage ? t.inputPlaceholder : t.inputPlaceholderNoLang}
            disabled={isLoading}
            maxLength={4000}
            className="flex-1 min-w-0 bg-[#FAF6F0] border border-[#DCD1C0] rounded-xl px-4 py-2.5 text-sm text-stone-800 placeholder:text-stone-400 focus:bg-[#FFFDF9] focus:outline-none focus:ring-2 focus:ring-[#C85A32] focus:border-transparent disabled:opacity-60 transition"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="bg-[#C85A32] hover:bg-[#B24C27] disabled:opacity-45 text-white font-medium px-4 sm:px-5 py-2.5 rounded-xl text-sm transition flex items-center gap-1.5 shadow-sm cursor-pointer disabled:cursor-not-allowed"
          >
            <span>{t.sendBtn}</span>
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4"
              aria-hidden="true"
            >
              <path d="M3.105 2.288a.75.75 0 0 0-.826.95l1.414 4.926A1.5 1.5 0 0 0 5.135 9.25h6.115a.75.75 0 0 1 0 1.5H5.135a1.5 1.5 0 0 0-1.442 1.086l-1.414 4.926a.75.75 0 0 0 .826.95 28.897 28.897 0 0 0 15.293-7.155.75.75 0 0 0 0-1.114A28.897 28.897 0 0 0 3.105 2.288Z" />
            </svg>
          </button>
        </form>
      </main>

      {/* Save PNG Modal */}
      <Modal
        isOpen={Boolean(exportModalCourses)}
        onClose={() => setExportModalCourses(null)}
        titleId="export-modal-title"
        maxWidthClass="max-w-md"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <IncludoAvatar size="md" />
            <div>
              <h2 id="export-modal-title" className="text-base font-bold text-[#1B4332]">
                {t.shareModalTitle}
              </h2>
              <p className="text-xs text-stone-500">{t.shareModalSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setExportModalCourses(null)}
            className="text-stone-400 hover:text-stone-700 p-1 rounded-lg cursor-pointer"
            aria-label={t.closeModalAria}
          >
            ✕
          </button>
        </div>

        <div className="bg-[#FAF6F0] border border-[#E2D7C7] rounded-xl p-3.5 text-xs text-stone-700 space-y-2.5 max-h-60 overflow-y-auto">
          {exportModalCourses?.map((course, idx) => (
            <div
              key={`${course.title}-${idx}`}
              className="border-b last:border-b-0 border-[#E6DDD0] pb-2 last:pb-0 space-y-1"
            >
              <p className="font-bold text-[#1B4332]">
                {idx + 1}. {course.title}
              </p>
              <p className="text-[#C85A32] font-medium">
                {t.freeBadge} · {course.modality} · {course.duration}
              </p>
              {course.skills.length > 0 && (
                <p>
                  <span className="font-semibold">{t.skillsHeading}:</span>{' '}
                  {course.skills.join(', ')}
                </p>
              )}
              {course.whyItFits && <p className="text-stone-600">{course.whyItFits}</p>}
            </div>
          ))}
        </div>

        <div className="pt-1">
          <button
            type="button"
            onClick={() => exportModalCourses && handleDownloadImage(exportModalCourses)}
            className="w-full px-4 py-3 rounded-xl text-xs font-semibold bg-[#C85A32] hover:bg-[#B24C27] text-white transition flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M1 5.25A2.25 2.25 0 0 1 3.25 3h13.5A2.25 2.25 0 0 1 19 5.25v9.5A2.25 2.25 0 0 1 16.75 17H3.25A2.25 2.25 0 0 1 1 14.75v-9.5Zm1.5 5.81v3.69c0 .414.336.75.75.75h13.5a.75.75 0 0 0 .75-.75v-2.69l-2.22-2.219a.75.75 0 0 0-1.06 0l-1.91 1.909.47.47a.75.75 0 1 1-1.06 1.06L6.53 8.091a.75.75 0 0 0-1.06 0l-2.97 2.97ZM12 7a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"
                clipRule="evenodd"
              />
            </svg>
            <span>{t.downloadImageBtn}</span>
          </button>
        </div>
      </Modal>

      {/* Confirmation Modal for Reset */}
      <Modal
        isOpen={showResetModal}
        onClose={() => setShowResetModal(false)}
        titleId="reset-modal-title"
        maxWidthClass="max-w-sm"
      >
        <div className="flex items-center gap-3">
          <IncludoAvatar size="md" />
          <h2 id="reset-modal-title" className="text-base font-bold text-[#1B4332]">
            {t.resetModalTitle}
          </h2>
        </div>

        <p className="text-sm text-stone-600 leading-relaxed">{t.resetModalBody}</p>

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => setShowResetModal(false)}
            className="px-4 py-2 rounded-xl text-sm font-medium text-stone-700 bg-[#EFE8DC] hover:bg-[#E4DAC9] transition cursor-pointer"
          >
            {t.cancelBtn}
          </button>
          <button
            type="button"
            onClick={confirmReset}
            className="px-4 py-2 rounded-xl text-sm font-medium text-white bg-[#C85A32] hover:bg-[#B24C27] transition shadow-sm cursor-pointer"
          >
            {t.confirmResetBtn}
          </button>
        </div>
      </Modal>
    </div>
  );
}
