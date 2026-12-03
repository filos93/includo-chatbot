import { getDb } from './db.js';
import { generateEmbedding } from './geminiService.js';

/**
 * Formats a course JSON object into the exact embedding text string required.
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
 * Ingests an array of courses, computes embeddings, and upserts into MongoDB.
 */
export async function ingestCourses(courses) {
  if (!Array.isArray(courses)) {
    throw new TypeError('Il catalogo dei corsi deve essere un array.');
  }
  const db = await getDb();
  const collection = db.collection('courses');
  const results = [];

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
        duration: typeof course.duration === 'string' ? course.duration : 'Non specificata',
        remote: Boolean(course.remote),
        skills: Array.isArray(course.skills) ? course.skills : [],
      },
    };

    await collection.updateOne(
      { id: courseId },
      { $set: document },
      { upsert: true }
    );

    results.push({ id: course.id, title: course.title, vectorLength: vector.length });
  }

  return results;
}

function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length === 0 || vecA.length !== vecB.length) {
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
 * Retrieves the top K most relevant courses for the user's profile/query.
 */
export async function retrieveRelevantCourses(queryText, topK = 4) {
  const db = await getDb();
  const allCourses = await db.collection('courses').find({}).toArray();

  if (allCourses.length === 0) return [];

  const queryVector = await generateEmbedding(queryText);

  const scored = allCourses.map((course) => ({
    id: course.id,
    metadata: course.metadata,
    score: cosineSimilarity(queryVector, course.vector || []),
  }));

  scored.sort((a, b) => b.score - a.score);
  return scored.filter((course) => course.score > 0).slice(0, topK);
}
