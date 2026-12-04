import { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";

const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5001";
const sessionStorageKey = "includo_session_id";
const languageStorageKey = "includo_language";

const translations = {
  it: {
    headerBadge: "Orientamento",
    headerSubtitle: "Mestieri dei borghi, digitale e inclusione",
    yourCoursesBtn: "I tuoi corsi",
    newChatBtn: "Nuova chat",
    newChatTitleActive: "Ricomincia una nuova sessione",
    newChatTitleDisabled: "Nessuna conversazione attiva da azzerare",
    welcomeMessage:
      "Ciao! Benvenuto in **IncluDO** 🤝 Ti aiuto a trovare un corso gratuito nei nostri borghi, passo dopo passo.\n\nPrima domanda: come preferisci imparare? **Con le mani in laboratorio** (artigianato), **al computer** (digitale), oppure **a contatto con le persone**?",
    steps: [
      { shortLabel: "Stile", title: "Come preferisci imparare" },
      { shortLabel: "Interesse", title: "Area di interesse" },
      { shortLabel: "Modalità", title: "In presenza o online" },
      { shortLabel: "Tempo", title: "Ritmo settimanale" },
      { shortLabel: "Obiettivo", title: "Livello e obiettivo" },
    ],
    progressCompleted: "Profilo completato · Ecco i percorsi consigliati",
    progressStep: (current, total) => `Passo ${current} di ${total}`,
    progressAriaLabel: "Avanzamento del questionario di orientamento",
    recommendedTag: (num) => `Percorso Consigliato #${num}`,
    freeBadge: "100% Gratuito",
    remoteLabel: "Da remoto",
    inPersonLabel: "In presenza",
    skillsHeading: "Competenze che acquisirai",
    whyItFitsLabel: "Perché fa al caso tuo:",
    saveBarHint: "Conserva i dettagli dei corsi consigliati",
    saveOrShareBtn: "Salva o Condividi Esito",
    typingStatus: "Sto preparando una risposta…",
    inputPlaceholder: "Scrivi qui la tua risposta…",
    inputPlaceholderNoLang: "Scegli una lingua sopra o scrivi qui…",
    inputAriaLabel: "Scrivi un messaggio",
    sendBtn: "Invia",
    genericError: "La richiesta non è andata a buon fine.",
    copyError: "Impossibile copiare automaticamente. Seleziona il testo qui sotto.",
    shareModalTitle: "Salva o Condividi Esito",
    shareModalSubtitle: "I tuoi percorsi formativi gratuiti IncluDO",
    shareTitle: "IncluDO — Percorsi Formativi Consigliati",
    closeModalAria: "Chiudi finestra",
    copiedBtn: "✓ Copiato!",
    copyBtn: "Copia testo",
    shareBtn: "Condividi",
    downloadBtn: "Scarica .txt",
    downloadFilename: "IncluDO-Percorsi-Consigliati.txt",
    resetModalTitle: "Ricominciare da capo?",
    resetModalBody:
      "Avviando una nuova chat cancellerai le risposte condivise finora in questo percorso di orientamento.",
    cancelBtn: "Annulla",
    confirmResetBtn: "Sì, nuova chat",
    summaryHeader:
      "🏔️ IncluDO — Il tuo Esito di Orientamento Formativo (100% Gratuito)\n",
    summaryCost: "• Costo: 100% Gratuito\n",
    summaryModality: "• Modalità: ",
    summaryDuration: "• Durata: ",
    summarySkills: "• Competenze: ",
    summaryReason: "• Perché fa al caso tuo: ",
    summaryFooter:
      "\nTutti i percorsi includono workshop pratici con i turisti nei borghi IncluDO.",
  },
  en: {
    headerBadge: "Guidance",
    headerSubtitle: "Village crafts, digital skills & inclusion",
    yourCoursesBtn: "Your courses",
    newChatBtn: "New chat",
    newChatTitleActive: "Start a new session",
    newChatTitleDisabled: "No active conversation to reset",
    welcomeMessage:
      "Hi! Welcome to **IncluDO** 🤝 I will help you find a free training course in our villages, step by step.\n\nFirst question: how do you prefer to learn? **Hands-on in a workshop** (crafts), **on a computer** (digital), or **working with people**?",
    steps: [
      { shortLabel: "Style", title: "Preferred learning style" },
      { shortLabel: "Interest", title: "Area of interest" },
      { shortLabel: "Setup", title: "In-person or online" },
      { shortLabel: "Time", title: "Weekly schedule" },
      { shortLabel: "Goal", title: "Starting level & goal" },
    ],
    progressCompleted: "Profile complete · Recommended courses",
    progressStep: (current, total) => `Step ${current} of ${total}`,
    progressAriaLabel: "Orientation questionnaire progress",
    recommendedTag: (num) => `Recommended Course #${num}`,
    freeBadge: "100% Free",
    remoteLabel: "Remote",
    inPersonLabel: "In-person",
    skillsHeading: "Skills you will learn",
    whyItFitsLabel: "Why it fits you:",
    saveBarHint: "Keep the details of your recommended courses",
    saveOrShareBtn: "Save or Share Results",
    typingStatus: "Writing a reply…",
    inputPlaceholder: "Type your answer here…",
    inputPlaceholderNoLang: "Choose a language above or type here…",
    inputAriaLabel: "Write a message",
    sendBtn: "Send",
    genericError: "Something went wrong with your request.",
    copyError: "Could not copy automatically. Please select the text below.",
    shareModalTitle: "Save or Share Results",
    shareModalSubtitle: "Your 100% free IncluDO training courses",
    shareTitle: "IncluDO — Recommended Training Courses",
    closeModalAria: "Close window",
    copiedBtn: "✓ Copied!",
    copyBtn: "Copy text",
    shareBtn: "Share",
    downloadBtn: "Download .txt",
    downloadFilename: "IncluDO-Recommended-Courses.txt",
    resetModalTitle: "Start over?",
    resetModalBody:
      "Starting a new chat will clear the answers you shared so far in this orientation session.",
    cancelBtn: "Cancel",
    confirmResetBtn: "Yes, new chat",
    summaryHeader:
      "🏔️ IncluDO — Your Training Orientation Results (100% Free)\n",
    summaryCost: "• Cost: 100% Free\n",
    summaryModality: "• Format: ",
    summaryDuration: "• Duration: ",
    summarySkills: "• Skills: ",
    summaryReason: "• Why it fits you: ",
    summaryFooter:
      "\nAll courses include practical workshops with visitors in IncluDO villages.",
  },
};

function getOrCreateSessionId() {
  let id = localStorage.getItem(sessionStorageKey);
  if (!id) {
    id = `session-${crypto.randomUUID()}`;
    localStorage.setItem(sessionStorageKey, id);
  }
  return id;
}

function getSavedLanguage() {
  const saved = localStorage.getItem(languageStorageKey);
  return saved === "it" || saved === "en" ? saved : null;
}

function detectLanguageFromText(text) {
  const lower = text.toLowerCase();
  const englishHints =
    /\b(the|and|with|want|learn|english|computer|hands|craft|wood|baking|online|hours|week|work|job|zero|beginner)\b/;
  return englishHints.test(lower) ? "en" : "it";
}

async function readResponse(response, fallbackError) {
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || fallbackError);
  }
  return data;
}

function parseAssistantContent(content) {
  const fencedRegex = /```(?:includo-courses|json)\s*([\s\S]*?)```/i;
  const match = content.match(fencedRegex);

  if (!match) {
    return { intro: content, courses: [], outro: "" };
  }

  try {
    const parsed = JSON.parse(match[1].trim());
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return { intro: content, courses: [], outro: "" };
    }

    const courses = parsed
      .filter((item) => item && typeof item.title === "string")
      .map((item) => ({
        title: item.title.trim(),
        duration:
          typeof item.duration === "string" && item.duration.trim()
            ? item.duration.trim()
            : "Flexible",
        modality:
          typeof item.modality === "string" && item.modality.trim()
            ? item.modality.trim()
            : "In-person / Remote",
        skills: Array.isArray(item.skills)
          ? item.skills.filter((s) => typeof s === "string" && s.trim())
          : [],
        whyItFits:
          typeof item.whyItFits === "string" ? item.whyItFits.trim() : "",
      }));

    if (courses.length === 0) {
      return { intro: content, courses: [], outro: "" };
    }

    const matchStart = match.index ?? 0;
    const matchEnd = matchStart + match[0].length;
    const intro = content.slice(0, matchStart).trim();
    const outro = content.slice(matchEnd).trim();

    return { intro, courses, outro };
  } catch {
    return { intro: content, courses: [], outro: "" };
  }
}

function formatCoursesSummary(courses, t) {
  const body = courses
    .map((course, idx) => {
      const skillsLine = course.skills.length
        ? `${t.summarySkills}${course.skills.join(", ")}\n`
        : "";
      const reasonLine = course.whyItFits
        ? `${t.summaryReason}${course.whyItFits}\n`
        : "";
      return (
        `\n${idx + 1}. ${course.title}\n` +
        t.summaryCost +
        `${t.summaryModality}${course.modality}\n` +
        `${t.summaryDuration}${course.duration}\n` +
        skillsLine +
        reasonLine
      );
    })
    .join("");

  return `${t.summaryHeader}${body}${t.summaryFooter}`;
}

function OrientationProgressBar({ userReplyCount, isCompleted, t }) {
  const totalSteps = t.steps.length;
  const currentStep = isCompleted
    ? totalSteps
    : Math.min(userReplyCount + 1, totalSteps);

  const activeStepMeta = t.steps[currentStep - 1];

  return (
    <div
      className="bg-[#F5EFE6] border-b border-[#E3D8C8] px-4 sm:px-6 py-2.5 select-none"
      role="progressbar"
      aria-label={t.progressAriaLabel}
      aria-valuemin={1}
      aria-valuemax={totalSteps}
      aria-valuenow={currentStep}
    >
      <div className="flex items-center justify-between gap-2 text-xs mb-2">
        {isCompleted ? (
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#1B4332]">
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4 text-[#2D6A4F]"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z"
                clipRule="evenodd"
              />
            </svg>
            {t.progressCompleted}
          </span>
        ) : (
          <span className="text-stone-600 truncate">
            <strong className="font-semibold text-[#1B4332]">
              {t.progressStep(currentStep, totalSteps)}
            </strong>
            <span className="mx-1.5 text-stone-400">·</span>
            <span className="text-[#9E3518] font-medium">
              {activeStepMeta.title}
            </span>
          </span>
        )}

        <span className="text-[11px] font-medium text-stone-500 shrink-0">
          {isCompleted
            ? "100%"
            : `${Math.round(((currentStep - 1) / totalSteps) * 100)}%`}
        </span>
      </div>

      <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {t.steps.map((step, idx) => {
          const stepNumber = idx + 1;
          const isStepDone = isCompleted || stepNumber < currentStep;
          const isStepActive = !isCompleted && stepNumber === currentStep;

          return (
            <div key={step.shortLabel} className="space-y-1">
              <div
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  isStepDone
                    ? "bg-[#2D6A4F]"
                    : isStepActive
                      ? "bg-[#C85A32]"
                      : "bg-[#DDD2C0]"
                }`}
              />
              <p
                className={`text-[10px] sm:text-[11px] text-center truncate transition-colors ${
                  isStepDone
                    ? "font-medium text-[#1B4332]"
                    : isStepActive
                      ? "font-semibold text-[#C85A32]"
                      : "text-stone-400"
                }`}
              >
                {step.shortLabel}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function IncluDoAvatar({ size = "md" }) {
  const dimensions = size === "sm" ? "w-7 h-7" : "w-9 h-9";
  const iconSize = size === "sm" ? "w-4 h-4" : "w-5 h-5";

  return (
    <div
      className={`${dimensions} shrink-0 rounded-full bg-gradient-to-br from-[#C85A32] to-[#A84320] text-[#FFFDF9] flex items-center justify-center shadow-sm ring-2 ring-[#E8DDD0]`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={iconSize}
      >
        <path d="m8 3 4 8 5-5 5 15H2L8 3z" />
      </svg>
    </div>
  );
}

function MarkdownText({ content }) {
  return (
    <ReactMarkdown
      components={{
        p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
        ul: ({ children }) => (
          <ul className="list-disc pl-5 space-y-1 my-1 marker:text-[#C85A32]">
            {children}
          </ul>
        ),
        ol: ({ children }) => (
          <ol className="list-decimal pl-5 space-y-1 my-1 marker:text-[#C85A32] marker:font-semibold">
            {children}
          </ol>
        ),
        strong: ({ children }) => (
          <strong className="font-semibold text-[#1B4332]">{children}</strong>
        ),
      }}
    >
      {content}
    </ReactMarkdown>
  );
}

function CourseRecommendationCard({ course, index, t }) {
  const isRemote = /remoto|remote|online/i.test(course.modality);
  const modalityLabel = isRemote ? t.remoteLabel : t.inPersonLabel;

  return (
    <div className="bg-[#FFFDF9] border border-[#DFD3C1] rounded-2xl p-4 sm:p-5 shadow-md space-y-3.5 transition hover:border-[#C85A32]/60">
      <div className="space-y-1.5">
        <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-[#C85A32]">
          {t.recommendedTag(index + 1)}
        </span>
        <h3 className="text-base sm:text-lg font-bold text-[#1B4332] leading-snug">
          {course.title}
        </h3>
      </div>

      <div className="flex flex-wrap gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-[#E3F1EA] text-[#1B4332] border border-[#BBDAC9]">
          <svg
            viewBox="0 0 20 20"
            fill="currentColor"
            className="w-3.5 h-3.5 text-[#2D6A4F]"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z"
              clipRule="evenodd"
            />
          </svg>
          {t.freeBadge}
        </span>

        <span
          className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border ${
            isRemote
              ? "bg-[#EEF4FA] text-[#1E4976] border-[#C8DCF0]"
              : "bg-[#FCEEE8] text-[#9E3518] border-[#F2C7B6]"
          }`}
        >
          {isRemote ? (
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-3.5 h-3.5"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M2 4.25A2.25 2.25 0 0 1 4.25 2h11.5A2.25 2.25 0 0 1 18 4.25v8.5A2.25 2.25 0 0 1 15.75 15h-3.105a3.501 3.501 0 0 0 1.1 1.677A.75.75 0 0 1 13.26 18H6.74a.75.75 0 0 1-.484-1.323A3.501 3.501 0 0 0 7.355 15H4.25A2.25 2.25 0 0 1 2 12.75v-8.5Zm1.5 0a.75.75 0 0 1 .75-.75h11.5a.75.75 0 0 1 .75.75v7.5a.75.75 0 0 1-.75.75H4.25a.75.75 0 0 1-.75-.75v-7.5Z"
                clipRule="evenodd"
              />
            </svg>
          ) : (
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-3.5 h-3.5"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="m9.69 18.933.003.001C9.89 19.02 10 19 10 19s.11.02.308-.066l.002-.001.006-.003.018-.008a5.741 5.741 0 0 0 .281-.14c.186-.096.446-.24.757-.433.62-.384 1.445-.966 2.274-1.765C15.302 14.988 17 12.493 17 9A7 7 0 1 0 3 9c0 3.492 1.698 5.988 3.355 7.584a13.731 13.731 0 0 0 2.273 1.765 11.842 11.842 0 0 0 .976.544l.062.029.018.008.006.003ZM10 11.25a2.25 2.25 0 1 0 0-4.5 2.25 2.25 0 0 0 0 4.5Z"
                clipRule="evenodd"
              />
            </svg>
          )}
          {modalityLabel}
        </span>

        <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-[#F3ECE0] text-stone-700 border border-[#DFD4C2]">
          <svg
            viewBox="0 0 20 20"
            fill="currentColor"
            className="w-3.5 h-3.5 text-stone-500"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm.75-13a.75.75 0 0 0-1.5 0v5c0 .414.336.75.75.75h4a.75.75 0 0 0 0-1.5h-3.25V5Z"
              clipRule="evenodd"
            />
          </svg>
          {course.duration}
        </span>
      </div>

      {course.skills.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
            {t.skillsHeading}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {course.skills.map((skill) => (
              <span
                key={skill}
                className="text-xs bg-[#FAF6F0] text-[#1B4332] border border-[#E2D7C7] px-2.5 py-1 rounded-lg font-medium"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
      )}

      {course.whyItFits && (
        <div className="bg-[#FAF6F0] border-l-3 border-[#C85A32] rounded-r-xl px-3.5 py-2.5 text-xs sm:text-sm text-stone-700 leading-relaxed">
          <span className="font-semibold text-[#1B4332] block mb-0.5">
            {t.whyItFitsLabel}
          </span>
          {course.whyItFits}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [sessionId, setSessionId] = useState(getOrCreateSessionId);
  const [selectedLanguage, setSelectedLanguage] = useState(getSavedLanguage);
  const [serverMessages, setServerMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [showResetModal, setShowResetModal] = useState(false);
  const [shareModalCourses, setShareModalCourses] = useState(null);
  const [copiedFeedback, setCopiedFeedback] = useState(false);
  const messagesEndRef = useRef(null);

  const activeLang = selectedLanguage || "it";
  const t = translations[activeLang];

  useEffect(() => {
    let active = true;

    async function loadHistory() {
      try {
        const response = await fetch(
          `${apiUrl}/api/chat/${encodeURIComponent(sessionId)}`,
        );
        const data = await readResponse(response, t.genericError);
        if (active && data.messages?.length) {
          setServerMessages(data.messages);
          if (!getSavedLanguage()) {
            const firstUserMsg = data.messages.find((m) => m.role === "user");
            const inferred = firstUserMsg
              ? detectLanguageFromText(firstUserMsg.content)
              : "it";
            localStorage.setItem(languageStorageKey, inferred);
            setSelectedLanguage(inferred);
          }
        }
      } catch (loadError) {
        if (active) setError(loadError.message);
      }
    }

    loadHistory();
    return () => {
      active = false;
    };
  }, [sessionId]);

  const displayedMessages = useMemo(() => {
    if (!selectedLanguage && serverMessages.length === 0) {
      return [];
    }
    return [
      { role: "assistant", content: translations[activeLang].welcomeMessage },
      ...serverMessages,
    ];
  }, [selectedLanguage, activeLang, serverMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [displayedMessages, isLoading]);

  useEffect(() => {
    if (!showResetModal && !shareModalCourses) return;

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setShowResetModal(false);
        setShareModalCourses(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showResetModal, shareModalCourses]);

  const latestRecommendedCourses = useMemo(() => {
    for (let i = serverMessages.length - 1; i >= 0; i--) {
      if (serverMessages[i].role === "assistant") {
        const { courses } = parseAssistantContent(serverMessages[i].content);
        if (courses.length > 0) return courses;
      }
    }
    return [];
  }, [serverMessages]);

  const userReplyCount = useMemo(
    () => serverMessages.filter((m) => m.role === "user").length,
    [serverMessages],
  );

  function handleSelectLanguage(lang) {
    localStorage.setItem(languageStorageKey, lang);
    setSelectedLanguage(lang);
    setError("");
  }

  async function handleSend(event) {
    event.preventDefault();
    const message = input.trim();
    if (!message || isLoading) return;

    let effectiveLang = selectedLanguage;
    if (!effectiveLang) {
      effectiveLang = detectLanguageFromText(message);
      localStorage.setItem(languageStorageKey, effectiveLang);
      setSelectedLanguage(effectiveLang);
    }

    setServerMessages((current) => [
      ...current,
      { role: "user", content: message },
    ]);
    setInput("");
    setError("");
    setIsLoading(true);

    try {
      const response = await fetch(`${apiUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, message }),
      });
      const data = await readResponse(
        response,
        translations[effectiveLang].genericError,
      );
      setServerMessages((current) => [
        ...current,
        { role: "assistant", content: data.reply },
      ]);
    } catch (sendError) {
      setError(sendError.message);
    } finally {
      setIsLoading(false);
    }
  }

  async function confirmReset() {
    setError("");
    setShowResetModal(false);
    setShareModalCourses(null);
    try {
      const response = await fetch(
        `${apiUrl}/api/chat/${encodeURIComponent(sessionId)}`,
        { method: "DELETE" },
      );
      await readResponse(response, t.genericError);

      localStorage.removeItem(sessionStorageKey);
      localStorage.removeItem(languageStorageKey);
      const newSessionId = getOrCreateSessionId();
      setSessionId(newSessionId);
      setSelectedLanguage(null);
      setServerMessages([]);
      setInput("");
    } catch (resetError) {
      setError(resetError.message);
    }
  }

  function openShareModal(courses) {
    setCopiedFeedback(false);
    setShareModalCourses(courses);
  }

  async function handleCopySummary(courses) {
    const summaryText = formatCoursesSummary(courses, t);
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopiedFeedback(true);
      setTimeout(() => setCopiedFeedback(false), 2500);
    } catch {
      setError(t.copyError);
    }
  }

  async function handleNativeShare(courses) {
    const summaryText = formatCoursesSummary(courses, t);
    if (navigator.share) {
      try {
        await navigator.share({
          title: t.shareTitle,
          text: summaryText,
        });
        return;
      } catch (err) {
        if (err?.name === "AbortError") return;
      }
    }
    await handleCopySummary(courses);
  }

  function handleDownloadSummary(courses) {
    const summaryText = formatCoursesSummary(courses, t);
    const blob = new Blob([summaryText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = t.downloadFilename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  const hasProgress = Boolean(selectedLanguage) || serverMessages.length > 0;

  return (
    <main className="h-[100dvh] sm:min-h-screen bg-gradient-to-br from-[#F3EDE2] via-[#EAE0D0] to-[#DFD2BE] flex flex-col items-center justify-center p-0 sm:p-6">
      <section
        className="w-full max-w-2xl bg-[#FFFDF9] h-[100dvh] sm:h-[88vh] sm:max-h-[840px] rounded-none sm:rounded-3xl shadow-xl border-0 sm:border sm:border-[#DFD5C5] flex flex-col overflow-hidden"
        aria-label="IncluDO Orientation Chat"
      >
        {/* Header */}
        <header className="bg-[#1B4332] text-[#FFFDF9] px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-2.5 border-b-2 border-[#C85A32]">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight truncate">
                IncluDO
              </h1>
              <span className="hidden sm:inline-block text-[11px] font-medium uppercase tracking-wider bg-[#C85A32] text-white px-2 py-0.5 rounded-full">
                {selectedLanguage ? t.headerBadge : "IT · EN"}
              </span>
            </div>
            <p className="text-xs text-[#D5E5DC] truncate mt-0.5">
              {selectedLanguage
                ? t.headerSubtitle
                : "Mestieri dei borghi · Village crafts & digital skills"}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {latestRecommendedCourses.length > 0 && (
              <button
                type="button"
                onClick={() => openShareModal(latestRecommendedCourses)}
                className="text-xs font-semibold bg-[#C85A32] hover:bg-[#B24C27] text-white px-3 py-2 rounded-xl transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                title={t.saveOrShareBtn}
              >
                <svg
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className="w-3.5 h-3.5"
                  aria-hidden="true"
                >
                  <path d="M13 4.5a2.5 2.5 0 1 1 .702 1.737L6.97 9.604a2.518 2.518 0 0 1 0 .792l6.733 3.367a2.5 2.5 0 1 1-.671 1.341l-6.733-3.367a2.5 2.5 0 1 1 0-3.475l6.733-3.366A2.52 2.52 0 0 1 13 4.5Z" />
                </svg>
                <span className="hidden xs:inline">{t.yourCoursesBtn}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowResetModal(true)}
              disabled={isLoading || !hasProgress}
              title={
                hasProgress ? t.newChatTitleActive : t.newChatTitleDisabled
              }
              className="text-xs font-medium bg-[#275A44] hover:bg-[#326E54] disabled:opacity-40 text-[#F6E8D5] border border-[#3D7D61] px-3 py-2 rounded-xl transition cursor-pointer disabled:cursor-not-allowed"
            >
              {t.newChatBtn}
            </button>
          </div>
        </header>

        {/* 5-Step Orientation Progress Indicator */}
        {selectedLanguage && (
          <OrientationProgressBar
            userReplyCount={userReplyCount}
            isCompleted={latestRecommendedCourses.length > 0}
            t={t}
          />
        )}

        {/* Conversation Feed */}
        <div
          className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5 includo-chat-wallpaper"
          aria-live="polite"
          aria-relevant="additions"
        >
          {/* Bilingual Onboarding Card with Brief ITA-ENG Description */}
          {!selectedLanguage && serverMessages.length === 0 && (
            <article className="flex items-end gap-2.5 justify-start">
              <IncluDoAvatar size="sm" />

              <div className="w-full max-w-md bg-[#FFFDF9] border border-[#E6DDD0] rounded-2xl rounded-bl-sm p-5 shadow-md space-y-4">
                <div className="space-y-2.5">
                  <h2 className="text-base font-bold text-[#1B4332]">
                    Benvenuto in IncluDO · Welcome to IncluDO
                  </h2>

                  <div className="text-xs sm:text-sm text-stone-700 leading-relaxed space-y-1.5 bg-[#FAF6F0] border border-[#EAE0D0] rounded-xl p-3">
                    <p>
                      <span className="font-semibold text-[#1B4332]">ITA:</span>{" "}
                      Corsi <strong>100% gratuiti</strong> di artigianato e
                      competenze digitali nei borghi italiani, per imparare un
                      mestiere e costruire il tuo futuro.
                    </p>
                    <p className="border-t border-[#E6DDD0] pt-1.5">
                      <span className="font-semibold text-[#C85A32]">ENG:</span>{" "}
                      <strong>100% free</strong> craft and digital training
                      courses in Italian villages to learn practical skills and
                      build your future.
                    </p>
                  </div>

                  <p className="text-xs text-stone-500">
                    Scegli la tua lingua · Choose your language
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleSelectLanguage("it")}
                    className="w-full px-4 py-3.5 rounded-xl text-sm font-semibold bg-[#1B4332] hover:bg-[#275A44] text-[#FFFDF9] shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span className="text-base" aria-hidden="true">
                      🇮🇹
                    </span>
                    <span>Continua in Italiano</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectLanguage("en")}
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

          {displayedMessages.map((message, index) => {
            const isUser = message.role === "user";

            if (isUser) {
              return (
                <article
                  key={`${index}-${message.content.slice(0, 12)}`}
                  className="flex justify-end"
                >
                  <div className="max-w-[84%] sm:max-w-[80%] rounded-2xl rounded-br-sm px-4 py-3 text-sm leading-relaxed shadow-sm bg-[#1F4E3D] text-[#FFFDF9] whitespace-pre-line">
                    {message.content}
                  </div>
                </article>
              );
            }

            const { intro, courses, outro } = parseAssistantContent(
              message.content,
            );

            return (
              <article
                key={`${index}-${message.content.slice(0, 12)}`}
                className="flex items-end gap-2.5 justify-start"
              >
                <IncluDoAvatar size="sm" />

                <div className="flex-1 min-w-0 max-w-[90%] sm:max-w-[88%] space-y-3">
                  {intro && (
                    <div className="w-fit max-w-full rounded-2xl rounded-bl-sm px-4 py-3 text-sm leading-relaxed shadow-sm bg-[#FFFDF9] text-stone-800 border border-[#E6DDD0] space-y-2">
                      <MarkdownText content={intro} />
                    </div>
                  )}

                  {courses.length > 0 && (
                    <div className="space-y-3">
                      {courses.map((course, courseIdx) => (
                        <CourseRecommendationCard
                          key={`${course.title}-${courseIdx}`}
                          course={course}
                          index={courseIdx}
                          t={t}
                        />
                      ))}

                      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F3ECE0] border border-[#E0D4C1] rounded-2xl px-4 py-2.5">
                        <span className="text-xs text-stone-600">
                          {t.saveBarHint}
                        </span>
                        <button
                          type="button"
                          onClick={() => openShareModal(courses)}
                          className="text-xs font-semibold bg-[#1B4332] hover:bg-[#275A44] text-[#FFFDF9] px-3.5 py-2 rounded-xl transition flex items-center gap-1.5 shadow-sm cursor-pointer"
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
                          <span>{t.saveOrShareBtn}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {outro && (
                    <div className="w-fit max-w-full rounded-2xl rounded-bl-sm px-4 py-3 text-sm leading-relaxed shadow-sm bg-[#FFFDF9] text-stone-800 border border-[#E6DDD0] space-y-2">
                      <MarkdownText content={outro} />
                    </div>
                  )}
                </div>
              </article>
            );
          })}

          {isLoading && (
            <div className="flex items-end gap-2.5" role="status">
              <IncluDoAvatar size="sm" />
              <div className="bg-[#FFFDF9] border border-[#E6DDD0] text-stone-600 rounded-2xl rounded-bl-sm px-4 py-3 text-sm shadow-sm flex items-center gap-2">
                <span className="flex gap-1" aria-hidden="true">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C85A32] animate-bounce [animation-delay:-0.3s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C85A32] animate-bounce [animation-delay:-0.15s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C85A32] animate-bounce" />
                </span>
                <span className="text-xs text-stone-500">
                  {t.typingStatus}
                </span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Error Banner */}
        {error && (
          <p
            className="px-5 py-2.5 text-xs sm:text-sm text-[#9E3518] bg-[#FDF0EC] border-t border-[#F3CFC4]"
            role="alert"
          >
            {error}
          </p>
        )}

        {/* Composer */}
        <form
          onSubmit={handleSend}
          className="p-3 sm:p-4 bg-[#FFFDF9] border-t border-[#E6DDD0] flex items-center gap-2.5"
        >
          <label className="sr-only" htmlFor="chat-message">
            {t.inputAriaLabel}
          </label>
          <input
            id="chat-message"
            type="text"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={
              selectedLanguage ? t.inputPlaceholder : t.inputPlaceholderNoLang
            }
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
      </section>

      {/* Save / Share Recommendation Modal */}
      {shareModalCourses && (
        <div
          className="fixed inset-0 z-50 bg-stone-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShareModalCourses(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-modal-title"
            className="w-full max-w-md bg-[#FFFDF9] border border-[#E6DDD0] rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <IncluDoAvatar size="md" />
                <div>
                  <h2
                    id="share-modal-title"
                    className="text-base font-bold text-[#1B4332]"
                  >
                    {t.shareModalTitle}
                  </h2>
                  <p className="text-xs text-stone-500">
                    {t.shareModalSubtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShareModalCourses(null)}
                className="text-stone-400 hover:text-stone-700 p-1 rounded-lg cursor-pointer"
                aria-label={t.closeModalAria}
              >
                ✕
              </button>
            </div>

            <pre className="bg-[#FAF6F0] border border-[#E2D7C7] rounded-xl p-3.5 text-xs text-stone-700 whitespace-pre-wrap font-sans max-h-56 overflow-y-auto leading-relaxed">
              {formatCoursesSummary(shareModalCourses, t)}
            </pre>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleCopySummary(shareModalCourses)}
                className="px-3 py-2.5 rounded-xl text-xs font-semibold bg-[#1B4332] hover:bg-[#275A44] text-white transition cursor-pointer"
              >
                {copiedFeedback ? t.copiedBtn : t.copyBtn}
              </button>

              <button
                type="button"
                onClick={() => handleNativeShare(shareModalCourses)}
                className="px-3 py-2.5 rounded-xl text-xs font-semibold bg-[#C85A32] hover:bg-[#B24C27] text-white transition cursor-pointer"
              >
                {t.shareBtn}
              </button>

              <button
                type="button"
                onClick={() => handleDownloadSummary(shareModalCourses)}
                className="px-3 py-2.5 rounded-xl text-xs font-semibold bg-[#EFE8DC] hover:bg-[#E4DAC9] text-stone-800 transition cursor-pointer"
              >
                {t.downloadBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Nuova Chat */}
      {showResetModal && (
        <div
          className="fixed inset-0 z-50 bg-stone-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowResetModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-modal-title"
            className="w-full max-w-sm bg-[#FFFDF9] border border-[#E6DDD0] rounded-2xl p-6 shadow-2xl space-y-4"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <IncluDoAvatar size="md" />
              <h2
                id="reset-modal-title"
                className="text-base font-bold text-[#1B4332]"
              >
                {t.resetModalTitle}
              </h2>
            </div>

            <p className="text-sm text-stone-600 leading-relaxed">
              {t.resetModalBody}
            </p>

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
          </div>
        </div>
      )}
    </main>
  );
}
