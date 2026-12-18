import { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";

const apiUrl = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
const sessionStorageKey = "includo_session_id";
const languageStorageKey = "includo_language";

const translations = {
  it: {
    headerBadge: "Orientamento",
    headerSubtitle: "Mestieri dei borghi, turismo sostenibile e digitale",
    yourCoursesBtn: "I tuoi corsi",
    newChatBtn: "Nuova chat",
    newChatTitleActive: "Ricomincia una nuova sessione",
    newChatTitleDisabled: "Nessuna conversazione attiva da azzerare",
    welcomeMessage:
      "Ciao! Benvenuto in **IncluDO** 🤝 Ti aiuterò a trovare un corso **100% gratuito** adatto a te, passo dopo passo.\n\n**1. Quale delle due aree ti attira di più?**\n\n* **Artigianato dei borghi:** mestieri manuali e creativi legati alle tradizioni locali, per imparare a creare e restaurare con le tue mani.\n* **Competenze digitali:** strumenti moderni per la comunicazione, il web e il design, pensati per valorizzare botteghe e turismo sostenibile.",
    steps: [
      { shortLabel: "Interesse", title: "Area di interesse" },
      { shortLabel: "Tempo", title: "Tempo a settimana" },
      { shortLabel: "Modalità", title: "Remoto o presenza" },
      { shortLabel: "Obiettivo", title: "Obiettivo finale" },
      { shortLabel: "Livello", title: "Livello attuale" },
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
    saveBarHint: "Salva la scheda dei tuoi corsi consigliati",
    saveOrShareBtn: "Salva Immagine (PNG)",
    typingStatus: "Sto preparando una risposta…",
    inputPlaceholder: "Scrivi qui la tua risposta…",
    inputPlaceholderNoLang: "Scegli una lingua sopra o scrivi qui…",
    inputAriaLabel: "Scrivi un messaggio",
    sendBtn: "Invia",
    genericError: "La richiesta non è andata a buon fine.",
    shareModalTitle: "Salva i tuoi Percorsi",
    shareModalSubtitle: "Scarica la scheda completa come immagine PNG",
    closeModalAria: "Chiudi finestra",
    downloadImageBtn: "Salva Immagine (PNG)",
    imageFilename: "IncluDO-Percorsi-Consigliati.png",
    resetModalTitle: "Ricominciare da capo?",
    resetModalBody:
      "Avviando una nuova chat cancellerai le risposte condivise finora in questo percorso di orientamento.",
    cancelBtn: "Annulla",
    confirmResetBtn: "Sì, nuova chat",
    docFooterNote:
      "Tutti i corsi IncluDO sono 100% gratuiti e valorizzano i borghi e il turismo sostenibile.",
  },
  en: {
    headerBadge: "Guidance",
    headerSubtitle: "Village crafts, sustainable tourism & digital skills",
    yourCoursesBtn: "Your courses",
    newChatBtn: "New chat",
    newChatTitleActive: "Start a new session",
    newChatTitleDisabled: "No active conversation to reset",
    welcomeMessage:
      "Hi! Welcome to **IncluDO** 🤝 I will help you find a **100% free** training course that fits you, step by step.\n\n**1. Which of these two areas excites you most?**\n\n* **Village crafts:** hands-on, creative trades rooted in local traditions, where you learn to make and restore things yourself.\n* **Digital skills:** modern tools for communication, web, and design to promote local workshops and sustainable tourism.",
    steps: [
      { shortLabel: "Interest", title: "Area of interest" },
      { shortLabel: "Time", title: "Weekly availability" },
      { shortLabel: "Format", title: "Remote or in-person" },
      { shortLabel: "Goal", title: "Final goal" },
      { shortLabel: "Level", title: "Current level" },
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
    saveBarHint: "Keep a copy of your recommended courses",
    saveOrShareBtn: "Save Image (PNG)",
    typingStatus: "Writing a reply…",
    inputPlaceholder: "Type your answer here…",
    inputPlaceholderNoLang: "Choose a language above or type here…",
    inputAriaLabel: "Write a message",
    sendBtn: "Send",
    genericError: "Something went wrong with your request.",
    shareModalTitle: "Save Your Courses",
    shareModalSubtitle: "Download your full summary as a PNG image",
    closeModalAria: "Close window",
    downloadImageBtn: "Save Image (PNG)",
    imageFilename: "IncluDO-Recommended-Courses.png",
    resetModalTitle: "Start over?",
    resetModalBody:
      "Starting a new chat will clear the answers you shared so far in this orientation session.",
    cancelBtn: "Cancel",
    confirmResetBtn: "Yes, new chat",
    docFooterNote:
      "All IncluDO courses are 100% free and promote local heritage and sustainable tourism.",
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
    /\b(hi|hello|hey|yes|no|the|and|with|want|learn|english|computer|hands|craft|crafts|wood|woodworking|carpentry|pottery|ceramics|tailoring|sewing|baking|bread|leather|herbalism|cosmetics|photography|online|hours|week|work|job|zero|beginner|tourism|hospitality|programming|marketing|design)\b/;
  return englishHints.test(lower) ? "en" : "it";
}

function detectExplicitLanguage(text, currentLang) {
  const lower = ` ${text.toLowerCase().replace(/[.,!?;:()"'’]/g, " ")} `;

  if (
    /\b(in\s+italiano|parliamo\s+italiano|parlare\s+italiano|lingua\s+italiana|passiamo\s+all\s+italiano|italiano\s+per\s+favore|switch\s+to\s+italian|speak\s+italian|in\s+italian|italian\s+please)\b/.test(
      lower,
    )
  ) {
    return "it";
  }

  if (
    /\b(in\s+english|speak\s+english|switch\s+to\s+english|english\s+please|in\s+inglese|parliamo\s+inglese|parlare\s+inglese|lingua\s+inglese|passiamo\s+all\s+inglese|inglese\s+per\s+favore)\b/.test(
      lower,
    )
  ) {
    return "en";
  }

  const hasItalianMarkers =
    /\b(ciao|salve|italiano|possiamo|parlare|parliamo|lingua|passiamo|continuiamo|grazie|vorrei|voglio|preferisco|posso|sono|con|nel|nella|del|della|dei|per|non|ho|un|una|mi|piace|piacerebbe|artigianato|legno|ceramica|sartoria|panificazione|pelletteria|cuoio|erboristeria|cosmesi|fotografia|turismo|accoglienza|presenza|remoto|ore|settimana|lavoro|zero|principiante|borgo|programmazione|falegnameria|restauro|tornio)\b/.test(
      lower,
    ) || /[àèéìòù]/.test(lower);

  const hasEnglishMarkers =
    /\b(hi|hello|hey|english|speak|switch|thanks|thank|i|would|like|want|prefer|can|am|the|and|with|for|at|to|my|have|not|don\s+t|crafts|wood|woodworking|pottery|ceramics|tailoring|sewing|baking|leather|herbalism|cosmetics|photography|hospitality|hours|week|work|job|zero|beginner|village|programming)\b/.test(
      lower,
    );

  if (hasItalianMarkers && !hasEnglishMarkers) return "it";
  if (hasEnglishMarkers && !hasItalianMarkers) return "en";
  return currentLang || detectLanguageFromText(text);
}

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

function parseAssistantContent(rawContent) {
  const stepMatch = rawContent.match(
    /\[{1,2}\s*STEP\s*:\s*(\d+|DONE)\s*\]{1,2}/i,
  );
  const parsedStep = stepMatch
    ? stepMatch[1].toUpperCase() === "DONE"
      ? "DONE"
      : Number(stepMatch[1])
    : null;

  const cleanContent = rawContent
    .replace(
      /^\s*(?:\*{1,2})?\[{1,2}\s*STEP\s*:\s*(?:\d+|DONE)\s*\]{1,2}(?:\*{1,2})?\s*/i,
      "",
    )
    .replace(/\[{1,2}\s*STEP\s*:\s*(?:\d+|DONE)\s*\]{1,2}/gi, "");
  const fencedRegex = /```(?:includo-courses|json)\s*([\s\S]*?)```/i;
  const match = cleanContent.match(fencedRegex);

  if (!match) {
    return { intro: cleanContent, courses: [], outro: "", step: parsedStep };
  }

  try {
    const parsed = JSON.parse(match[1].trim());
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return { intro: cleanContent, courses: [], outro: "", step: parsedStep };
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
      return { intro: cleanContent, courses: [], outro: "", step: parsedStep };
    }

    const matchStart = match.index ?? 0;
    const matchEnd = matchStart + match[0].length;
    const intro = cleanContent.slice(0, matchStart).trim();
    const outro = cleanContent.slice(matchEnd).trim();

    return { intro, courses, outro, step: parsedStep };
  } catch {
    return { intro: cleanContent, courses: [], outro: "", step: parsedStep };
  }
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function wrapCanvasText(ctx, text, maxWidth) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function generateCoursesPngBlob(courses, t) {
  return new Promise((resolve) => {
    const scale = 2;
    const width = 760;
    const padX = 40;
    const cardPad = 24;
    const innerWidth = width - padX * 2 - cardPad * 2;

    const measureCanvas = document.createElement("canvas");
    const mCtx = measureCanvas.getContext("2d");

    const prepared = courses.map((course, idx) => {
      mCtx.font = "bold 20px system-ui, -apple-system, sans-serif";
      const titleLines = wrapCanvasText(
        mCtx,
        `${idx + 1}. ${course.title}`,
        innerWidth,
      );

      mCtx.font = "600 13px system-ui, -apple-system, sans-serif";
      const metaText = `${t.freeBadge}  ·  ${course.modality}  ·  ${course.duration}`;
      const metaLines = wrapCanvasText(mCtx, metaText, innerWidth);

      mCtx.font = "14px system-ui, -apple-system, sans-serif";
      const skillsLines = course.skills.length
        ? wrapCanvasText(
            mCtx,
            `${t.skillsHeading}: ${course.skills.join(", ")}`,
            innerWidth,
          )
        : [];

      const reasonLines = course.whyItFits
        ? wrapCanvasText(
            mCtx,
            `${t.whyItFitsLabel} ${course.whyItFits}`,
            innerWidth,
          )
        : [];

      const height =
        cardPad +
        titleLines.length * 26 +
        8 +
        metaLines.length * 20 +
        (skillsLines.length ? 10 + skillsLines.length * 20 : 0) +
        (reasonLines.length ? 10 + reasonLines.length * 20 : 0) +
        cardPad;

      return { titleLines, metaLines, skillsLines, reasonLines, height };
    });

    const headerHeight = 116;
    const footerHeight = 64;
    const cardsTotalHeight = prepared.reduce(
      (sum, item, idx) => sum + item.height + (idx > 0 ? 20 : 0),
      0,
    );
    const totalHeight = headerHeight + 28 + cardsTotalHeight + footerHeight;

    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = totalHeight * scale;
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    ctx.fillStyle = "#F5EFE6";
    ctx.fillRect(0, 0, width, totalHeight);

    ctx.fillStyle = "#1B4332";
    ctx.fillRect(0, 0, width, headerHeight);
    ctx.fillStyle = "#C85A32";
    ctx.fillRect(0, headerHeight, width, 5);

    ctx.fillStyle = "#FFFDF9";
    ctx.font = "bold 26px system-ui, -apple-system, sans-serif";
    ctx.fillText("IncluDO", padX, 48);

    ctx.fillStyle = "#D5E5DC";
    ctx.font = "15px system-ui, -apple-system, sans-serif";
    ctx.fillText(t.headerSubtitle, padX, 78);

    let y = headerHeight + 30;

    prepared.forEach((item) => {
      ctx.fillStyle = "#FFFDF9";
      ctx.strokeStyle = "#DFD3C1";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(padX, y, width - padX * 2, item.height, 16);
      ctx.fill();
      ctx.stroke();

      let cursorY = y + cardPad + 16;

      ctx.fillStyle = "#1B4332";
      ctx.font = "bold 20px system-ui, -apple-system, sans-serif";
      for (const line of item.titleLines) {
        ctx.fillText(line, padX + cardPad, cursorY);
        cursorY += 26;
      }

      cursorY += 4;

      ctx.fillStyle = "#C85A32";
      ctx.font = "600 13px system-ui, -apple-system, sans-serif";
      for (const line of item.metaLines) {
        ctx.fillText(line, padX + cardPad, cursorY);
        cursorY += 20;
      }

      if (item.skillsLines.length) {
        cursorY += 6;
        ctx.fillStyle = "#1B4332";
        ctx.font = "600 14px system-ui, -apple-system, sans-serif";
        for (const line of item.skillsLines) {
          ctx.fillText(line, padX + cardPad, cursorY);
          cursorY += 20;
        }
      }

      if (item.reasonLines.length) {
        cursorY += 6;
        ctx.fillStyle = "#44403C";
        ctx.font = "14px system-ui, -apple-system, sans-serif";
        for (const line of item.reasonLines) {
          ctx.fillText(line, padX + cardPad, cursorY);
          cursorY += 20;
        }
      }

      y += item.height + 20;
    });

    ctx.fillStyle = "#57534E";
    ctx.font = "13px system-ui, -apple-system, sans-serif";
    ctx.fillText(t.docFooterNote, padX, totalHeight - 24);

    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}

function OrientationProgressBar({ currentStepNumber, isCompleted, t }) {
  const totalSteps = t.steps.length;
  const currentStep = isCompleted
    ? totalSteps
    : Math.min(Math.max(currentStepNumber, 1), totalSteps);

  const activeStepMeta = t.steps[currentStep - 1];

  return (
    <div
      className="shrink-0 bg-[#F5EFE6] border-b border-[#E3D8C8] px-4 sm:px-6 py-2.5 select-none"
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
  const [exportModalCourses, setExportModalCourses] = useState(null);
  const chatContainerRef = useRef(null);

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
              ? detectExplicitLanguage(firstUserMsg.content, null)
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
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop =
        chatContainerRef.current.scrollHeight;
    }
  }, [displayedMessages, isLoading]);

  useEffect(() => {
    if (!showResetModal && !exportModalCourses) return;

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setShowResetModal(false);
        setExportModalCourses(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showResetModal, exportModalCourses]);

  const latestRecommendedCourses = useMemo(() => {
    for (let i = serverMessages.length - 1; i >= 0; i--) {
      if (serverMessages[i].role === "assistant") {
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
      if (msg.role !== "assistant") continue;
      const step = msg.step ?? parseAssistantContent(msg.content).step;
      if (step === "DONE") {
        highestStep = t.steps.length;
        done = true;
      } else if (
        typeof step === "number" &&
        step >= 1 &&
        step <= t.steps.length
      ) {
        highestStep = Math.max(highestStep, step);
      }
    }

    return { currentStepNumber: highestStep, isStepDoneFlag: done };
  }, [serverMessages, t.steps.length]);

  function handleSelectLanguage(lang) {
    localStorage.setItem(languageStorageKey, lang);
    setSelectedLanguage(lang);
    setError("");
  }

  async function handleSend(event) {
    event.preventDefault();
    const message = input.trim();
    if (!message || isLoading) return;

    const effectiveLang = detectExplicitLanguage(message, selectedLanguage);
    if (effectiveLang !== selectedLanguage) {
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
        body: JSON.stringify({
          sessionId,
          message,
          language: effectiveLang,
        }),
      });
      const data = await readResponse(
        response,
        translations[effectiveLang].genericError,
      );
      setServerMessages((current) => [
        ...current,
        { role: "assistant", content: data.reply, step: data.step },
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
    setExportModalCourses(null);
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

  async function handleDownloadImage(courses) {
    const pngBlob = await generateCoursesPngBlob(courses, t);
    if (pngBlob) {
      triggerBlobDownload(pngBlob, t.imageFilename);
    }
  }

  const hasProgress = Boolean(selectedLanguage) || serverMessages.length > 0;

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
                {selectedLanguage ? t.headerBadge : "Orientamento · Guidance"}
              </span>
            </div>
            <p className="text-xs text-[#D5E5DC] truncate mt-0.5">
              {selectedLanguage
                ? t.headerSubtitle
                : "Mestieri dei borghi, turismo e digitale · Village crafts, tourism & digital"}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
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
                <span className="hidden xs:inline">{t.yourCoursesBtn}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowResetModal(true)}
              disabled={isLoading || !hasProgress}
              title={
                !selectedLanguage
                  ? "Nessuna conversazione attiva da azzerare · No active conversation to reset"
                  : hasProgress
                    ? t.newChatTitleActive
                    : t.newChatTitleDisabled
              }
              className="text-xs font-medium bg-[#275A44] hover:bg-[#326E54] disabled:opacity-40 text-[#F6E8D5] border border-[#3D7D61] px-3 py-2 rounded-xl transition cursor-pointer disabled:cursor-not-allowed"
            >
              {selectedLanguage ? t.newChatBtn : "Nuova chat · New chat"}
            </button>
          </div>
        </header>

        {/* 5-Step Orientation Progress Indicator */}
        {selectedLanguage && (
          <OrientationProgressBar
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
              <IncluDoAvatar size="sm" />

              <div className="w-full max-w-md bg-[#FFFDF9] border border-[#E6DDD0] rounded-2xl rounded-bl-sm p-5 shadow-md space-y-4">
                <div className="space-y-2.5">
                  <h2 className="text-base font-bold text-[#1B4332]">
                    Benvenuto in IncluDO · Welcome to IncluDO
                  </h2>

                  <div className="text-xs sm:text-sm text-stone-700 leading-relaxed space-y-1.5 bg-[#FAF6F0] border border-[#EAE0D0] rounded-xl p-3">
                    <p>
                      <span className="font-semibold text-[#1B4332]">IT:</span>{" "}
                      Corsi <strong>100% gratuiti</strong> di artigianato e
                      competenze digitali nei borghi italiani, per imparare un
                      mestiere e costruire il tuo futuro.
                    </p>
                    <p className="border-t border-[#E6DDD0] pt-1.5">
                      <span className="font-semibold text-[#C85A32]">EN:</span>{" "}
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
                          onClick={() => setExportModalCourses(courses)}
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
      </main>

      {/* Save PNG Modal */}
      {exportModalCourses && (
        <div
          className="fixed inset-0 z-50 bg-stone-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setExportModalCourses(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="export-modal-title"
            className="w-full max-w-md bg-[#FFFDF9] border border-[#E6DDD0] rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <IncluDoAvatar size="md" />
                <div>
                  <h2
                    id="export-modal-title"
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
                onClick={() => setExportModalCourses(null)}
                className="text-stone-400 hover:text-stone-700 p-1 rounded-lg cursor-pointer"
                aria-label={t.closeModalAria}
              >
                ✕
              </button>
            </div>

            <div className="bg-[#FAF6F0] border border-[#E2D7C7] rounded-xl p-3.5 text-xs text-stone-700 space-y-2.5 max-h-60 overflow-y-auto">
              {exportModalCourses.map((course, idx) => (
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
                      <span className="font-semibold">{t.skillsHeading}:</span>{" "}
                      {course.skills.join(", ")}
                    </p>
                  )}
                  {course.whyItFits && (
                    <p className="text-stone-600">{course.whyItFits}</p>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => handleDownloadImage(exportModalCourses)}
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
    </div>
  );
}
