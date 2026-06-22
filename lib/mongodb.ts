import mongoose from 'mongoose';
import { getMongoConnectionUris } from './mongo-uri.js';

const MONGODB_URI = process.env.MONGODB_URI!;

if (!MONGODB_URI) {
  throw new Error('MONGODB_URI not set in .env.local');
}

declare global {
  var _mongooseConn: typeof mongoose | null;
  var _mongoosePromise: Promise<typeof mongoose> | null;
}

export async function connectDB(): Promise<typeof mongoose> {
  if (global._mongooseConn) return global._mongooseConn;

  if (!global._mongoosePromise) {
    const connectionUris = getMongoConnectionUris(MONGODB_URI);
    global._mongoosePromise = (async () => {
      let lastError: unknown = null;

      for (const uri of connectionUris) {
        try {
          if (mongoose.connection.readyState !== 0) {
            await mongoose.disconnect().catch(() => undefined);
          }

          return await mongoose.connect(uri, {
            dbName: 'nexmeet',
            bufferCommands: false,
            serverSelectionTimeoutMS: 10000,
            connectTimeoutMS: 10000,
          });
        } catch (error) {
          lastError = error;
        }
      }

      throw lastError;
    })();
  }

  try {
    global._mongooseConn = await global._mongoosePromise;
    console.log('[MongoDB] Connected ✅');
    return global._mongooseConn;
  } catch (err) {
    global._mongoosePromise = null;
    console.log('[MongoDB] Connection failed:', (err as any)?.message);
    throw err;
  }
}