import { MongoClient } from 'mongodb';
import { attachDatabasePool } from '@vercel/functions';
import 'dotenv/config';

const DB_NAME = process.env.MONGODB_DB_NAME || 'includo_db';

let client;
let dbInstance;
let connection;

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
        ]);

        if (process.env.VERCEL) {
          attachDatabasePool(mongoClient);
        }

        client = mongoClient;
        dbInstance = database;
        console.log('Connected to MongoDB Atlas');
        return database;
      } catch (error) {
        await mongoClient.close().catch(() => {});
        throw error;
      }
    })();
  }

  try {
    return await connection;
  } catch (error) {
    connection = undefined;
    throw error;
  }
}

export async function closeDb() {
  if (client) {
    await client.close();
  }
  client = undefined;
  dbInstance = undefined;
  connection = undefined;
}
