import mongoose from 'mongoose';
import { env } from './env.js';

const DB_READY_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let listenersRegistered = false;

function registerConnectionListeners() {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('error', (error) => {
    console.error('MongoDB runtime connection error:', error.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected.');
  });
}

/**
 * Returns the human-readable Mongoose connection state.
 */
export function getDatabaseStatus() {
  return DB_READY_STATES[mongoose.connection.readyState] || 'unknown';
}

/**
 * Connects to MongoDB using the configured MONGODB_URI environment variable.
 * Skips connection with a warning if MONGODB_URI is not yet configured.
 */
export async function connectDB() {
  if (!env.mongodbUri) {
    console.warn(
      'MONGODB_URI is not set in .env. Skipping MongoDB connection until configured.'
    );
    return false;
  }

  registerConnectionListeners();

  try {
    const connection = await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(
      `MongoDB connected: ${connection.connection.host}/${connection.connection.name}`
    );
    return true;
  } catch (error) {
    console.error(`MongoDB connection failed: ${error.message}`);
    throw error;
  }
}
