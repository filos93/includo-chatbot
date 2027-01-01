import { describe, expect, it } from 'vitest';
import { parseAssistantContent } from '../src/utils/messageParser.js';

describe('parseAssistantContent', () => {
  it('returns an empty structure for non-string input', () => {
    expect(parseAssistantContent(null)).toEqual({
      intro: '',
      courses: [],
      outro: '',
      step: null,
    });
  });

  it('extracts step tag and strips leading STEP/LANG control tags', () => {
    expect(parseAssistantContent('**[[STEP:3]]** [[LANG:en]] Great choice!')).toEqual({
      intro: 'Great choice!',
      courses: [],
      outro: '',
      step: 3,
    });
  });

  it('parses fenced includo-courses blocks with defaults and trims fields', () => {
    const raw = `[[STEP:DONE]] [[LANG:it]] Ecco il corso consigliato:
\`\`\`includo-courses
[
  {
    "title": "  Ceramica  ",
    "duration": "3 mesi",
    "modality": "In presenza",
    "skills": ["Tornio", "  ", 42, "Decorazione"],
    "whyItFits": "  Adatto ai tuoi orari.  "
  },
  {
    "title": "Web Development"
  },
  {
    "duration": "invalid without title"
  }
]
\`\`\`
Tutti i corsi sono gratuiti.`;

    expect(parseAssistantContent(raw)).toEqual({
      intro: 'Ecco il corso consigliato:',
      courses: [
        {
          title: 'Ceramica',
          duration: '3 mesi',
          modality: 'In presenza',
          skills: ['Tornio', 'Decorazione'],
          whyItFits: 'Adatto ai tuoi orari.',
        },
        {
          title: 'Web Development',
          duration: 'Flexible',
          modality: 'In-person / Remote',
          skills: [],
          whyItFits: '',
        },
      ],
      outro: 'Tutti i corsi sono gratuiti.',
      step: 'DONE',
    });
  });

  it('supports generic json fences as a fallback', () => {
    const raw = `\`\`\`json
[{"title": "Pelletteria"}]
\`\`\``;
    const parsed = parseAssistantContent(raw);
    expect(parsed.courses).toHaveLength(1);
    expect(parsed.courses[0].title).toBe('Pelletteria');
  });

  it('falls back to plain prose on malformed JSON or empty course arrays', () => {
    const malformed = 'Intro ```includo-courses {not valid json} ```';
    expect(parseAssistantContent(malformed).courses).toEqual([]);
    expect(parseAssistantContent(malformed).intro).toBe(malformed);

    const empty = 'Intro ```includo-courses [] ```';
    expect(parseAssistantContent(empty).courses).toEqual([]);
    expect(parseAssistantContent(empty).intro).toBe(empty);
  });
});
