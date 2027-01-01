import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getDbMock, generateEmbeddingMock } = vi.hoisted(() => ({
  getDbMock: vi.fn(),
  generateEmbeddingMock: vi.fn(),
}));

vi.mock('../services/db.js', () => ({
  getDb: getDbMock,
}));

vi.mock('../services/geminiService.js', () => ({
  generateEmbedding: generateEmbeddingMock,
}));

import {
  buildCourseEmbeddingText,
  buildProfileQuery,
  getCoursesByIds,
  ingestCourses,
  invalidateCoursesCache,
  retrieveRelevantCourses,
} from '../services/ragService.js';

function createCoursesDb(docs = []) {
  const toArrayMock = vi.fn().mockResolvedValue(docs);
  const findMock = vi.fn(() => ({ toArray: toArrayMock }));
  const updateOneMock = vi.fn().mockResolvedValue({ acknowledged: true });
  const collectionMock = vi.fn(() => ({
    find: findMock,
    updateOne: updateOneMock,
  }));

  getDbMock.mockResolvedValue({ collection: collectionMock });
  return { collectionMock, findMock, toArrayMock, updateOneMock };
}

describe('ragService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invalidateCoursesCache();
  });

  describe('buildCourseEmbeddingText', () => {
    it('formats course fields with remote label', () => {
      const text = buildCourseEmbeddingText({
        title: 'Web Development',
        description: 'Siti per botteghe.',
        duration: '3 mesi',
        skills: ['HTML', 'CSS'],
        remote: true,
      });

      expect(text).toBe(
        'Web Development Siti per botteghe. Durata: 3 mesi. Competenze: HTML, CSS. Da remoto: sì.'
      );
    });

    it('marks non-remote courses accurately', () => {
      const text = buildCourseEmbeddingText({
        title: 'Ceramica',
        description: 'Decorazione al tornio.',
        remote: false,
      });

      expect(text).toContain('Da remoto: no.');
    });
  });

  describe('buildProfileQuery', () => {
    it('includes interest, time, format, and goal while omitting level', () => {
      const query = buildProfileQuery({
        interest: '  Ceramica  ',
        time: '5 ore',
        format: 'in presenza',
        goal: 'imparare un mestiere',
        level: 'principiante',
      });

      expect(query).toBe(
        'Interesse: Ceramica | Tempo settimanale: 5 ore | Modalità: in presenza | Obiettivo: imparare un mestiere'
      );
      expect(query).not.toContain('principiante');
    });

    it('returns empty string for invalid input and truncates long values', () => {
      expect(buildProfileQuery(null)).toBe('');
      const longValue = 'a'.repeat(400);
      const query = buildProfileQuery({ interest: longValue });
      expect(query).toBe(`Interesse: ${'a'.repeat(300)}`);
    });
  });

  describe('retrieveRelevantCourses', () => {
    it('returns empty array on blank query without calling DB or embeddings', async () => {
      expect(await retrieveRelevantCourses('   ')).toEqual([]);
      expect(getDbMock).not.toHaveBeenCalled();
      expect(generateEmbeddingMock).not.toHaveBeenCalled();
    });

    it('ranks by cosine similarity, filters non-positive scores, and caches catalog', async () => {
      const { findMock } = createCoursesDb([
        { id: 'c1', metadata: { title: 'Best' }, vector: [1, 0] },
        { id: 'c2', metadata: { title: 'Second' }, vector: [0.8, 0.6] },
        { id: 'c3', metadata: { title: 'Orthogonal' }, vector: [0, 1] },
        { id: 'c4', metadata: { title: 'Opposite' }, vector: [-1, 0] },
      ]);
      generateEmbeddingMock.mockResolvedValue([1, 0]);

      const first = await retrieveRelevantCourses('Ceramica', 4);
      const second = await retrieveRelevantCourses('Ceramica', 1);

      expect(first.map((c) => c.id)).toEqual(['c1', 'c2']);
      expect(second.map((c) => c.id)).toEqual(['c1']);
      expect(findMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('getCoursesByIds', () => {
    it('projects out vectors on cold cache, deduplicates, and preserves order', async () => {
      const { findMock } = createCoursesDb([
        { id: 'c2', metadata: { title: 'Second' } },
        { id: 'c1', metadata: { title: 'First' } },
      ]);

      const results = await getCoursesByIds(['c1', 'c2', 'c1', 'missing']);

      expect(findMock).toHaveBeenCalledWith(
        { id: { $in: ['c1', 'c2', 'missing'] } },
        { projection: { vector: 0 } }
      );
      expect(results.map((c) => c.id)).toEqual(['c1', 'c2']);
    });

    it('serves from in-memory cache when catalog is already loaded', async () => {
      const { findMock } = createCoursesDb([
        { id: 'c1', metadata: { title: 'First' }, vector: [1, 0] },
        { id: 'c2', metadata: { title: 'Second' }, vector: [0, 1] },
      ]);
      generateEmbeddingMock.mockResolvedValue([1, 0]);

      await retrieveRelevantCourses('First', 2);
      const cached = await getCoursesByIds(['c2', 'c1']);

      expect(findMock).toHaveBeenCalledTimes(1);
      expect(cached.map((c) => c.id)).toEqual(['c2', 'c1']);
    });
  });

  describe('ingestCourses', () => {
    it('validates input shape', async () => {
      await expect(ingestCourses('bad')).rejects.toThrow(TypeError);

      createCoursesDb();
      await expect(ingestCourses([{ title: 'No ID' }])).rejects.toThrow(TypeError);
      await expect(ingestCourses([{ id: 'c1', title: '   ' }])).rejects.toThrow(
        TypeError
      );
    });

    it('upserts embedded documents and invalidates cache even on partial failure', async () => {
      const { findMock, updateOneMock } = createCoursesDb([
        { id: 'c1', metadata: { title: 'Old' }, vector: [1, 0] },
      ]);
      generateEmbeddingMock
        .mockResolvedValueOnce([1, 0])
        .mockResolvedValueOnce([0.5, 0.5])
        .mockRejectedValueOnce(new Error('API error'));

      // Warm cache
      await retrieveRelevantCourses('Old', 1);
      expect(findMock).toHaveBeenCalledTimes(1);

      await expect(
        ingestCourses([
          { id: 'c1', title: 'Updated' },
          { id: 'c2', title: 'Fails' },
        ])
      ).rejects.toThrow('API error');

      expect(updateOneMock).toHaveBeenCalledTimes(1);

      // Cache must have been cleared by finally block
      await retrieveRelevantCourses('Updated', 1);
      expect(findMock).toHaveBeenCalledTimes(2);
    });
  });
});
