/** @typedef {'it' | 'en'} LanguageCode */

/** @type {readonly LanguageCode[]} */
export const SUPPORTED_LANGUAGES = ['it', 'en'];

/** @type {LanguageCode} */
export const DEFAULT_LANGUAGE = 'it';

export const translations = {
  it: {
    headerBadge: 'Orientamento',
    headerSubtitle: 'Mestieri dei borghi, turismo sostenibile e digitale',
    switchLanguageAria: "Seleziona la lingua dell'interfaccia",
    yourCoursesBtn: 'I tuoi corsi',
    newChatBtn: 'Nuova chat',
    newChatTitleActive: 'Ricomincia una nuova sessione',
    newChatTitleDisabled: 'Nessuna conversazione attiva da azzerare',
    welcomeMessage:
      'Ciao! Benvenuto in **IncluDO** 🤝 Ti aiuterò a trovare un corso **100% gratuito** adatto a te, passo dopo passo.\n\n**1. Quale delle due aree ti attira di più?**\n\n* **Artigianato dei borghi:** mestieri manuali e creativi legati alle tradizioni locali, per imparare a creare e restaurare con le tue mani.\n* **Competenze digitali:** strumenti moderni per la comunicazione, il web e il design, pensati per valorizzare botteghe e turismo sostenibile.',
    steps: [
      { shortLabel: 'Interesse', title: 'Area di interesse' },
      { shortLabel: 'Tempo', title: 'Tempo a settimana' },
      { shortLabel: 'Modalità', title: 'Remoto o presenza' },
      { shortLabel: 'Obiettivo', title: 'Obiettivo finale' },
      { shortLabel: 'Livello', title: 'Livello attuale' },
    ],
    progressCompleted: 'Profilo completato · Ecco i percorsi consigliati',
    progressStep: (/** @type {number} */ current, /** @type {number} */ total) =>
      `Passo ${current} di ${total}`,
    progressAriaLabel: 'Avanzamento del questionario di orientamento',
    recommendedTag: (/** @type {number} */ num) => `Percorso Consigliato #${num}`,
    freeBadge: '100% Gratuito',
    remoteLabel: 'Da remoto',
    inPersonLabel: 'In presenza',
    skillsHeading: 'Competenze che acquisirai',
    whyItFitsLabel: 'Perché fa al caso tuo:',
    saveBarHint: 'Salva la scheda dei tuoi corsi consigliati',
    saveOrShareBtn: 'Salva Immagine (PNG)',
    typingStatus: 'Sto preparando una risposta…',
    inputPlaceholder: 'Scrivi qui la tua risposta…',
    inputPlaceholderNoLang: 'Scegli una lingua sopra o scrivi qui…',
    inputAriaLabel: 'Scrivi un messaggio',
    sendBtn: 'Invia',
    genericError: 'La richiesta non è andata a buon fine.',
    exportImageError: "Impossibile generare l'immagine. Riprova.",
    shareModalTitle: 'Salva i tuoi Percorsi',
    shareModalSubtitle: 'Scarica la scheda completa come immagine PNG',
    closeModalAria: 'Chiudi finestra',
    downloadImageBtn: 'Salva Immagine (PNG)',
    imageFilename: 'IncluDO-Percorsi-Consigliati.png',
    resetModalTitle: 'Ricominciare da capo?',
    resetModalBody:
      'Avviando una nuova chat cancellerai le risposte condivise finora in questo percorso di orientamento.',
    cancelBtn: 'Annulla',
    confirmResetBtn: 'Sì, nuova chat',
    docFooterNote:
      'Tutti i corsi IncluDO sono 100% gratuiti e valorizzano i borghi e il turismo sostenibile.',
  },
  en: {
    headerBadge: 'Guidance',
    headerSubtitle: 'Village crafts, sustainable tourism & digital skills',
    switchLanguageAria: 'Select interface language',
    yourCoursesBtn: 'Your courses',
    newChatBtn: 'New chat',
    newChatTitleActive: 'Start a new session',
    newChatTitleDisabled: 'No active conversation to reset',
    welcomeMessage:
      'Hi! Welcome to **IncluDO** 🤝 I will help you find a **100% free** training course that fits you, step by step.\n\n**1. Which of these two areas excites you most?**\n\n* **Village crafts:** hands-on, creative trades rooted in local traditions, where you learn to make and restore things yourself.\n* **Digital skills:** modern tools for communication, web, and design to promote local workshops and sustainable tourism.',
    steps: [
      { shortLabel: 'Interest', title: 'Area of interest' },
      { shortLabel: 'Time', title: 'Weekly availability' },
      { shortLabel: 'Format', title: 'Remote or in-person' },
      { shortLabel: 'Goal', title: 'Final goal' },
      { shortLabel: 'Level', title: 'Current level' },
    ],
    progressCompleted: 'Profile complete · Recommended courses',
    progressStep: (/** @type {number} */ current, /** @type {number} */ total) =>
      `Step ${current} of ${total}`,
    progressAriaLabel: 'Orientation questionnaire progress',
    recommendedTag: (/** @type {number} */ num) => `Recommended Course #${num}`,
    freeBadge: '100% Free',
    remoteLabel: 'Remote',
    inPersonLabel: 'In-person',
    skillsHeading: 'Skills you will learn',
    whyItFitsLabel: 'Why it fits you:',
    saveBarHint: 'Keep a copy of your recommended courses',
    saveOrShareBtn: 'Save Image (PNG)',
    typingStatus: 'Writing a reply…',
    inputPlaceholder: 'Type your answer here…',
    inputPlaceholderNoLang: 'Choose a language above or type here…',
    inputAriaLabel: 'Write a message',
    sendBtn: 'Send',
    genericError: 'Something went wrong with your request.',
    exportImageError: 'Could not generate the image. Please try again.',
    shareModalTitle: 'Save Your Courses',
    shareModalSubtitle: 'Download your full summary as a PNG image',
    closeModalAria: 'Close window',
    downloadImageBtn: 'Save Image (PNG)',
    imageFilename: 'IncluDO-Recommended-Courses.png',
    resetModalTitle: 'Start over?',
    resetModalBody:
      'Starting a new chat will clear the answers you shared so far in this orientation session.',
    cancelBtn: 'Cancel',
    confirmResetBtn: 'Yes, new chat',
    docFooterNote:
      'All IncluDO courses are 100% free and promote local heritage and sustainable tourism.',
  },
};
