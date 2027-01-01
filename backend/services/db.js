import { MongoClient } from 'mongodb';
import { attachDatabasePool } from '@vercel/functions';
import 'dotenv/config';

const DB_NAME = process.env.MONGODB_DB_NAME || 'includo_db';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

/** @type {MongoClient | undefined} */
let client;
/** @type {import('mongodb').Db | undefined} */
let dbInstance;
/** @type {Promise<import('mongodb').Db> | undefined} */
let connection;

/**
 * Returns the cached MongoDB database handle, connecting lazily on first call.
 *
 * @returns {Promise<import('mongodb').Db>}
 */
export async function getDb() {
  if (dbInstance) return dbInstance;

  if (!connection) {
    connection = (async () => {
      const uri = process.env.MONGODB_URI;
      if (!uri) {
        throw new Error('MONGODB_URI is required to connect to MongoDB.');
      }

      const mongoClient = new MongoClient(uri, {
        maxIdleTimeMS: 5000,
        serverSelectionTimeoutMS: 10000,
      });

      try {
        await mongoClient.connect();
        const database = mongoClient.db(DB_NAME);

        await Promise.all([
          database.collection('courses').createIndex({ id: 1 }, { unique: true }),
          database
            .collection('chat_sessions')
            .createIndex({ sessionId: 1 }, { unique: true }),
          database
            .collection('chat_sessions')
            .createIndex({ updatedAt: 1 }, { expireAfterSeconds: SESSION_TTL_SECONDS }),
        ]);

        if (process.env.VERCEL) {
          attachDatabasePool(mongoClient);
        }

        client = mongoClient;
        dbInstance = database;
        console.log('Connected to MongoDB Atlas');
        return database;
      } catch (error) {
        connection = undefined;
        await mongoClient.close().catch(() => {});
        throw error;
      }
    })();
  }

  return connection;
}

/**
 * Closes the active MongoDB client and clears cached handles.
 *
 * @returns {Promise<void>}
 */
export async function closeDb() {
  const activeClient = client;
  client = undefined;
  dbInstance = undefined;
  connection = undefined;

  if (activeClient) {
    await activeClient.close();
  }
}
