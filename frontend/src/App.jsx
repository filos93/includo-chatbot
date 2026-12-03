import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";

const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5001";
const sessionStorageKey = "includo_session_id";
const welcomeMessage = {
  role: "assistant",
  content:
    "Ciao! Benvenuto in IncluDO 🤝 Sono qui per aiutarti a trovare il percorso formativo gratuito più adatto a te tra i mestieri artigianali e digitali dei nostri borghi.\n\nPer iniziare: quale area o attività ti appassiona di più? (ad esempio lavorazione del legno, ceramica, sartoria, panificazione, programmazione web, digital marketing o UX design)",
};

function getOrCreateSessionId() {
  let id = localStorage.getItem(sessionStorageKey);
  if (!id) {
    id = `session-${crypto.randomUUID()}`;
    localStorage.setItem(sessionStorageKey, id);
  }
  return id;
}

async function readResponse(response) {
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "La richiesta non è andata a buon fine.");
  }
  return data;
}

export default function App() {
  const [sessionId, setSessionId] = useState(getOrCreateSessionId);
  const [messages, setMessages] = useState([welcomeMessage]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const messagesEndRef = useRef(null);

  useEffect(() => {
    let active = true;

    async function loadHistory() {
      try {
        const response = await fetch(
          `${apiUrl}/api/chat/${encodeURIComponent(sessionId)}`,
        );
        const data = await readResponse(response);
        if (active && data.messages?.length) {
          setMessages([welcomeMessage, ...data.messages]);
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

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  async function handleSend(event) {
    event.preventDefault();
    const message = input.trim();
    if (!message || isLoading) return;

    setMessages((current) => [...current, { role: "user", content: message }]);
    setInput("");
    setError("");
    setIsLoading(true);

    try {
      const response = await fetch(`${apiUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, message }),
      });
      const data = await readResponse(response);
      setMessages((current) => [
        ...current,
        { role: "assistant", content: data.reply },
      ]);
    } catch (sendError) {
      setError(sendError.message);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleReset() {
    setError("");
    try {
      const response = await fetch(
        `${apiUrl}/api/chat/${encodeURIComponent(sessionId)}`,
        { method: "DELETE" },
      );
      await readResponse(response);

      localStorage.removeItem(sessionStorageKey);
      const newSessionId = getOrCreateSessionId();
      setSessionId(newSessionId);
      setMessages([welcomeMessage]);
      setInput("");
    } catch (resetError) {
      setError(resetError.message);
    }
  }

  return (
    <main className="min-h-screen bg-stone-100 flex flex-col items-center justify-center p-4">
      <section
        className="w-full max-w-2xl bg-white rounded-2xl shadow-lg border border-stone-200 flex flex-col h-[85vh] min-h-[480px] overflow-hidden"
        aria-label="Chat di orientamento IncluDO"
      >
        <header className="bg-emerald-800 text-white px-6 py-4 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight">
              IncluDO{" "}
              <span className="font-normal text-emerald-200">
                | Orientamento Formativo
              </span>
            </h1>
            <p className="text-xs text-emerald-100 mt-0.5">
              Mestieri tradizionali, competenze digitali e inclusione nei borghi
            </p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            disabled={isLoading}
            className="shrink-0 text-xs bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 px-3 py-2 rounded-lg transition cursor-pointer"
          >
            Nuova chat
          </button>
        </header>

        <div
          className="flex-1 overflow-y-auto p-6 space-y-4 bg-stone-50"
          aria-live="polite"
          aria-relevant="additions"
        >
          {messages.map((message, index) => {
            const isUser = message.role === "user";
            return (
              <article
                key={`${index}-${message.content.slice(0, 12)}`}
                className={`flex ${isUser ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                    isUser
                      ? "bg-emerald-700 text-white rounded-br-none whitespace-pre-line"
                      : "bg-white text-stone-800 border border-stone-200 rounded-bl-none space-y-2"
                  }`}
                >
                  {isUser ? (
                    message.content
                  ) : (
                    <ReactMarkdown
                      components={{
                        p: ({ children }) => (
                          <p className="mb-2 last:mb-0">{children}</p>
                        ),
                        ul: ({ children }) => (
                          <ul className="list-disc pl-5 space-y-1 my-1">
                            {children}
                          </ul>
                        ),
                        ol: ({ children }) => (
                          <ol className="list-decimal pl-5 space-y-1 my-1">
                            {children}
                          </ol>
                        ),
                        strong: ({ children }) => (
                          <strong className="font-semibold text-stone-900">
                            {children}
                          </strong>
                        ),
                      }}
                    >
                      {message.content}
                    </ReactMarkdown>
                  )}
                </div>
              </article>
            );
          })}

          {isLoading && (
            <p
              className="w-fit bg-white border border-stone-200 text-stone-500 rounded-2xl rounded-bl-none px-4 py-3 text-sm animate-pulse"
              role="status"
            >
              Sto preparando una risposta…
            </p>
          )}
          <div ref={messagesEndRef} />
        </div>

        {error && (
          <p className="px-5 py-2 text-sm text-red-700 bg-red-50" role="alert">
            {error}
          </p>
        )}

        <form
          onSubmit={handleSend}
          className="p-4 bg-white border-t border-stone-200 flex gap-2"
        >
          <label className="sr-only" htmlFor="chat-message">
            Scrivi un messaggio
          </label>
          <input
            id="chat-message"
            type="text"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Scrivi qui la tua risposta…"
            disabled={isLoading}
            maxLength={4000}
            className="flex-1 min-w-0 border border-stone-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600 disabled:bg-stone-100"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-medium px-5 py-2.5 rounded-xl text-sm transition cursor-pointer"
          >
            Invia
          </button>
        </form>
      </section>
    </main>
  );
}
