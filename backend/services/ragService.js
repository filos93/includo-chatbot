import { getDb } from './db.js';
import { generateEmbedding } from './geminiService.js';

/**
 * @typedef {object} CourseMetadata
 * @property {string} title
 * @property {string} description
 * @property {string} duration
 * @property {boolean} remote
 * @property {string[]} skills
 */

/**
 * @typedef {object} CourseInput
 * @property {string} id
 * @property {string} title
 * @property {string} [description]
 * @property {string} [duration]
 * @property {boolean} [remote]
 * @property {string[]} [skills]
 */

/**
 * @typedef {object} CourseDocument
 * @property {string} id
 * @property {number[]} [vector]
 * @property {CourseMetadata} metadata
 */

const COURSES_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes per warm instance

/** @type {{ data: CourseDocument[] | null, expiresAt: number }} */
let coursesCache = { data: null, expiresAt: 0 };

const PROFILE_QUERY_FIELDS = [
  ['interest', 'Interesse'],
  ['time', 'Tempo settimanale'],
  ['format', 'Modalità'],
  ['goal', 'Obiettivo'],
];

/**
 * Formats a course JSON object into the exact embedding text string required.
 *
 * @param {CourseInput} course
 * @returns {string}
 */
export function buildCourseEmbeddingText(course) {
  const skillsList = Array.isArray(course.skills) ? course.skills.join(', ') : '';
  const remoteLabel = course.remote ? 'sì' : 'no';
  return [
    course.title,
    course.description,
    course.duration && `Durata: ${course.duration}.`,
    skillsList && `Competenze: ${skillsList}.`,
    `Da remoto: ${remoteLabel}.`,
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * Builds a compact semantic query from the structured learner profile
 * instead of embedding the entire conversation history.
 * Omits `level` because course vectors do not encode starting level.
 *
 * @param {Record<string, unknown> | null | undefined} profile
 * @returns {string}
 */
export function buildProfileQuery(profile) {
  if (!profile || typeof profile !== 'object') return '';

  return PROFILE_QUERY_FIELDS.map(([key, label]) => {
    const raw = profile[key];
    if (typeof raw !== 'string') return '';
    const cleaned = raw.trim().slice(0, 300);
    return cleaned ? `${label}: ${cleaned}` : '';
  })
    .filter(Boolean)
    .join(' | ');
}

/**
 * Clears the in-memory catalog cache after ingestion updates.
 */
export function invalidateCoursesCache() {
  coursesCache = { data: null, expiresAt: 0 };
}

/**
 * @returns {Promise<CourseDocument[]>}
 */
async function loadAllCourses() {
  if (coursesCache.data && Date.now() < coursesCache.expiresAt) {
    return coursesCache.data;
  }

  const db = await getDb();
  const docs = /** @type {CourseDocument[]} */ (
    /** @type {unknown} */ (await db.collection('courses').find({}).toArray())
  );
  coursesCache = {
    data: docs,
    expiresAt: Date.now() + COURSES_CACHE_TTL_MS,
  };
  return docs;
}

/**
 * Fetches course metadata for cached IDs without recomputing embeddings
 * or downloading vectors on a cold instance. Preserves input order.
 *
 * @param {string[]} courseIds
 * @returns {Promise<Array<{ id: string, metadata: CourseMetadata }>>}
 */
export async function getCoursesByIds(courseIds) {
  if (!Array.isArray(courseIds) || courseIds.length === 0) return [];

  const uniqueIds = [
    ...new Set(
      courseIds
        .filter((id) => typeof id === 'string')
        .map((id) => id.trim())
        .filter(Boolean)
    ),
  ];
  if (uniqueIds.length === 0) return [];

  /** @type {CourseDocument[]} */
  let docs;
  if (coursesCache.data && Date.now() < coursesCache.expiresAt) {
    const idSet = new Set(uniqueIds);
    docs = coursesCache.data.filter((course) => idSet.has(course.id));
  } else {
    const db = await getDb();
    docs = /** @type {CourseDocument[]} */ (
      /** @type {unknown} */ (
        await db
          .collection('courses')
          .find({ id: { $in: uniqueIds } }, { projection: { vector: 0 } })
          .toArray()
      )
    );
  }

  const byId = new Map(
    docs.map((course) => [course.id, { id: course.id, metadata: course.metadata }])
  );
  return uniqueIds.map((id) => byId.get(id)).filter((entry) => entry !== undefined);
}

/**
 * Ingests an array of courses, computes embeddings, and upserts into MongoDB.
 *
 * @param {CourseInput[]} courses
 * @returns {Promise<Array<{ id: string, title: string, vectorLength: number }>>}
 */
export async function ingestCourses(courses) {
  if (!Array.isArray(courses)) {
    throw new TypeError('Il catalogo dei corsi deve essere un array.');
  }
  const db = await getDb();
  const collection = db.collection('courses');
  /** @type {Array<{ id: string, title: string, vectorLength: number }>} */
  const results = [];

  try {
    for (const [index, course] of courses.entries()) {
      if (!course || typeof course.id !== 'string' || !course.id.trim()) {
        throw new TypeError(`Il corso all'indice ${index} deve avere un id.`);
      }
      if (typeof course.title !== 'string' || !course.title.trim()) {
        throw new TypeError(`Il corso ${course.id} deve avere un titolo.`);
      }
      const textToEmbed = buildCourseEmbeddingText(course);
      const vector = await generateEmbedding(textToEmbed);
      const courseId = course.id.trim();

      const document = {
        id: courseId,
        vector,
        metadata: {
          title: course.title.trim(),
          description: typeof course.description === 'string' ? course.description : '',
          duration:
            typeof course.duration === 'string' ? course.duration : 'Non specificata',
          remote: Boolean(course.remote),
          skills: Array.isArray(course.skills) ? course.skills : [],
        },
      };

      await collection.updateOne({ id: courseId }, { $set: document }, { upsert: true });

      results.push({ id: course.id, title: course.title, vectorLength: vector.length });
    }
  } finally {
    // Always invalidate, even if a loop fails midway, to avoid stale reads
    invalidateCoursesCache();
  }

  return results;
}

/**
 * Computes cosine similarity between two numeric vectors.
 *
 * @param {number[]} vecA
 * @param {number[]} vecB
 * @returns {number}
 */
function cosineSimilarity(vecA, vecB) {
  if (
    !Array.isArray(vecA) ||
    !Array.isArray(vecB) ||
    vecA.length === 0 ||
    vecA.length !== vecB.length
  ) {
    return 0;
  }
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Retrieves the top K most relevant courses for the given query text.
 *
 * @param {string} queryText
 * @param {number} [topK=4]
 * @returns {Promise<Array<{ id: string, metadata: CourseMetadata, score: number }>>}
 */
export async function retrieveRelevantCourses(queryText, topK = 4) {
  if (typeof queryText !== 'string' || !queryText.trim()) return [];

  const allCourses = await loadAllCourses();
  if (allCourses.length === 0) return [];

  const queryVector = await generateEmbedding(queryText);
  const limit = Math.max(1, Number(topK) || 4);

  const scored = allCourses.map((course) => ({
    id: course.id,
    metadata: course.metadata,
    score: cosineSimilarity(queryVector, course.vector || []),
  }));

  scored.sort((a, b) => b.score - a.score);
  return scored.filter((course) => course.score > 0).slice(0, limit);
}
