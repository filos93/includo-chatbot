import ReactMarkdown from 'react-markdown';
import { parseAssistantContent } from '../utils/messageParser.js';
import CourseCard from './CourseCard.jsx';
import IncludoAvatar from './IncludoAvatar.jsx';

/**
 * Renders assistant Markdown safely with custom brand styling.
 *
 * @param {{ content: string }} props
 */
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

/**
 * Displays a single user or assistant chat turn, including structured course cards.
 *
 * @param {object} props
 * @param {{ role: string, content: string }} props.message
 * @param {typeof import('../i18n/translations.js').translations.it} props.t
 * @param {(courses: import('../utils/messageParser.js').RecommendedCourse[]) => void} props.onOpenExport
 */
export default function ChatMessage({ message, t, onOpenExport }) {
  if (message.role === 'user') {
    return (
      <article className="flex justify-end">
        <div className="max-w-[84%] sm:max-w-[80%] rounded-2xl rounded-br-sm px-4 py-3 text-sm leading-relaxed shadow-sm bg-[#1F4E3D] text-[#FFFDF9] whitespace-pre-line">
          {message.content}
        </div>
      </article>
    );
  }

  const { intro, courses, outro } = parseAssistantContent(message.content);

  return (
    <article className="flex items-end gap-2.5 justify-start">
      <IncludoAvatar size="sm" />

      <div className="flex-1 min-w-0 max-w-[90%] sm:max-w-[88%] space-y-3">
        {intro && (
          <div className="w-fit max-w-full rounded-2xl rounded-bl-sm px-4 py-3 text-sm leading-relaxed shadow-sm bg-[#FFFDF9] text-stone-800 border border-[#E6DDD0] space-y-2">
            <MarkdownText content={intro} />
          </div>
        )}

        {courses.length > 0 && (
          <div className="space-y-3">
            {courses.map((course, courseIdx) => (
              <CourseCard
                key={`${course.title}-${courseIdx}`}
                course={course}
                index={courseIdx}
                t={t}
              />
            ))}

            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F3ECE0] border border-[#E0D4C1] rounded-2xl px-4 py-2.5">
              <span className="text-xs text-stone-600">{t.saveBarHint}</span>
              <button
                type="button"
                onClick={() => onOpenExport(courses)}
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
}
