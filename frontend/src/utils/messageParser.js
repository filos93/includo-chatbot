/**
 * @typedef {object} RecommendedCourse
 * @property {string} title
 * @property {string} duration
 * @property {string} modality
 * @property {string[]} skills
 * @property {string} whyItFits
 */

/**
 * @typedef {object} ParsedAssistantMessage
 * @property {string} intro
 * @property {RecommendedCourse[]} courses
 * @property {string} outro
 * @property {number | 'DONE' | null} step
 */

const STEP_TAG_MATCH_RE = /\[{1,2}\s*STEP\s*:\s*(\d+|DONE)\s*\]{1,2}/i;
const LEADING_CONTROL_TAGS_RE =
  /^\s*(?:(?:\*{1,2})?\[{1,2}\s*(?:STEP\s*:\s*(?:\d+|DONE)|LANG\s*:\s*(?:it|en))\s*\]{1,2}(?:\*{1,2})?\s*)+/i;
const ALL_CONTROL_TAGS_RE =
  /\[{1,2}\s*(?:STEP\s*:\s*(?:\d+|DONE)|LANG\s*:\s*(?:it|en))\s*\]{1,2}/gi;
const FENCED_COURSES_RE = /```(?:includo-courses|json)\s*([\s\S]*?)```/i;

/**
 * Parses an assistant reply into optional intro prose, structured course cards,
 * optional outro prose, and any embedded legacy step tag.
 *
 * @param {string} rawContent
 * @returns {ParsedAssistantMessage}
 */
export function parseAssistantContent(rawContent) {
  if (typeof rawContent !== 'string') {
    return { intro: '', courses: [], outro: '', step: null };
  }

  const stepMatch = rawContent.match(STEP_TAG_MATCH_RE);
  const parsedStep = stepMatch
    ? stepMatch[1].toUpperCase() === 'DONE'
      ? 'DONE'
      : Number(stepMatch[1])
    : null;

  const cleanContent = rawContent
    .replace(LEADING_CONTROL_TAGS_RE, '')
    .replace(ALL_CONTROL_TAGS_RE, '');
  const match = cleanContent.match(FENCED_COURSES_RE);

  if (!match) {
    return { intro: cleanContent, courses: [], outro: '', step: parsedStep };
  }

  try {
    const parsed = JSON.parse(match[1].trim());
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return { intro: cleanContent, courses: [], outro: '', step: parsedStep };
    }

    const courses = parsed
      .filter((item) => item && typeof item.title === 'string')
      .map((item) => ({
        title: item.title.trim(),
        duration:
          typeof item.duration === 'string' && item.duration.trim()
            ? item.duration.trim()
            : 'Flexible',
        modality:
          typeof item.modality === 'string' && item.modality.trim()
            ? item.modality.trim()
            : 'In-person / Remote',
        skills: Array.isArray(item.skills)
          ? item.skills.filter(
              (/** @type {unknown} */ s) => typeof s === 'string' && s.trim()
            )
          : [],
        whyItFits: typeof item.whyItFits === 'string' ? item.whyItFits.trim() : '',
      }));

    if (courses.length === 0) {
      return { intro: cleanContent, courses: [], outro: '', step: parsedStep };
    }

    const matchStart = match.index ?? 0;
    const matchEnd = matchStart + match[0].length;
    const intro = cleanContent.slice(0, matchStart).trim();
    const outro = cleanContent.slice(matchEnd).trim();

    return { intro, courses, outro, step: parsedStep };
  } catch {
    return { intro: cleanContent, courses: [], outro: '', step: parsedStep };
  }
}
