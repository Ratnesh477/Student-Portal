import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'users.json');

async function initAuthDb() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    try {
      await fs.access(DATA_FILE);
    } catch {
      await fs.writeFile(DATA_FILE, JSON.stringify([], null, 2));
    }
  } catch (err) {
    console.error('Failed to initialize users database directory:', err);
  }
}

async function readUsers() {
  await initAuthDb();
  try {
    const data = await fs.readFile(DATA_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    return [];
  }
}

async function writeUsers(users) {
  await initAuthDb();
  await fs.writeFile(DATA_FILE, JSON.stringify(users, null, 2));
}

export async function registerUser(username, password) {
  const users = await readUsers();
  
  const cleanUsername = username.trim().toLowerCase();
  
  // Check if username exists
  const exists = users.some(u => u.username === cleanUsername);
  if (exists) {
    throw new Error('Username already exists');
  }

  // Hash password
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);

  const newUser = {
    id: uuidv4(),
    username: cleanUsername,
    password: hashedPassword,
    createdAt: new Date().toISOString()
  };

  users.push(newUser);
  await writeUsers(users);

  // Return user without password
  const { password: _, ...userWithoutPassword } = newUser;
  return userWithoutPassword;
}

export async function validateUserCredentials(username, password) {
  const users = await readUsers();
  const cleanUsername = username.trim().toLowerCase();

  const user = users.find(u => u.username === cleanUsername);
  if (!user) {
    return null;
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    return null;
  }

  // Return user without password
  const { password: _, ...userWithoutPassword } = user;
  return userWithoutPassword;
}
