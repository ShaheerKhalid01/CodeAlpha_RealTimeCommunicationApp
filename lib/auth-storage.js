import { randomUUID } from 'crypto';
import { mkdir, readFile, writeFile } from 'fs/promises';
import path from 'path';
import User from './models/User';
import { connectDB } from './mongodb';

const AUTH_USERS_FILE = path.join(process.cwd(), '.nexmeet-data', 'auth-users.json');

let mongoUnavailable = false;

function normalizeEmail(email) {
  return email.toLowerCase().trim();
}

async function readFileUsers() {
  try {
    const raw = await readFile(AUTH_USERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return [];
    }

    throw error;
  }
}

async function writeFileUsers(users) {
  await mkdir(path.dirname(AUTH_USERS_FILE), { recursive: true });
  await writeFile(AUTH_USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
}

async function findMongoUserByEmail(email) {
  await connectDB();
  const user = await User.findOne({ email });

  if (!user) {
    return null;
  }

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    passwordHash: user.passwordHash,
  };
}

async function createMongoUser(name, email, passwordHash) {
  await connectDB();
  const user = await User.create({
    name,
    email,
    passwordHash,
  });

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    passwordHash: user.passwordHash,
  };
}

async function findFileUserByEmail(email) {
  const users = await readFileUsers();
  return users.find(user => user.email === email) || null;
}

async function createFileUser(name, email, passwordHash) {
  const users = await readFileUsers();

  if (users.some(user => user.email === email)) {
    const error = new Error('Duplicate email');
    error.code = 11000;
    throw error;
  }

  const user = {
    id: randomUUID(),
    name,
    email,
    passwordHash,
  };

  users.push(user);
  await writeFileUsers(users);
  return user;
}

export async function findAuthUserByEmail(email) {
  const normalizedEmail = normalizeEmail(email);

  if (!mongoUnavailable) {
    try {
      const mongoUser = await findMongoUserByEmail(normalizedEmail);
      if (mongoUser) {
        return mongoUser;
      }
    } catch (err) {
      mongoUnavailable = true;
      console.log('[Auth] Mongo unavailable, using file fallback', err?.message);
    }
  }

  return findFileUserByEmail(normalizedEmail);
}

export async function createAuthUser(name, email, passwordHash) {
  const normalizedName = name.trim();
  const normalizedEmail = normalizeEmail(email);

  const existingUser = await findAuthUserByEmail(normalizedEmail);
  if (existingUser) {
    const error = new Error('Duplicate email');
    error.code = 11000;
    throw error;
  }

  if (!mongoUnavailable) {
    try {
      return await createMongoUser(normalizedName, normalizedEmail, passwordHash);
    } catch (err) {
      mongoUnavailable = true;
      console.log('[Auth] Mongo unavailable, using file fallback', err?.message);
    }
  }

  return createFileUser(normalizedName, normalizedEmail, passwordHash);
}

export function getMongoStatus() {
  return { mongoUnavailable };
}