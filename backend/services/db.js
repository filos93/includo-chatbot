import { MongoClient } from 'mongodb';
import 'dotenv/config';

let client;
let dbInstance;
let connection;

export async function getDb() {
  if (dbInstance) return dbInstance;
  if (!connection) {
    connection = (async () => {
      if (!process.env.MONGODB_URI) {
        throw new Error('MONGODB_URI is required to connect to MongoDB.');
      }

      const mongoClient = new MongoClient(process.env.MONGODB_URI);
      await mongoClient.connect();
      const database = mongoClient.db(process.env.MONGODB_DB_NAME || 'includo_db');
      await Promise.all([
        database.collection('courses').createIndex({ id: 1 }, { unique: true }),
        database.collection('chat_sessions').createIndex({ sessionId: 1 }, { unique: true }),
      ]);
      client = mongoClient;
      dbInstance = database;
      console.log('Connected to MongoDB Atlas');
      return database;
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
  if (client) await client.close();
  client = undefined;
  dbInstance = undefined;
  connection = undefined;
}
