import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'students.json');

// Ensure database file exists
async function initDb() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    try {
      await fs.access(DATA_FILE);
    } catch {
      // File doesn't exist, create it with empty list
      await fs.writeFile(DATA_FILE, JSON.stringify([], null, 2));
    }
  } catch (err) {
    console.error('Failed to initialize database directory:', err);
  }
}

// Call database initialization helper
async function ensureDb() {
  await initDb();
}

async function readData() {
  await ensureDb();
  try {
    const data = await fs.readFile(DATA_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    return [];
  }
}

async function writeData(data) {
  await ensureDb();
  await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
}

export async function getAllStudents() {
  return await readData();
}

export async function getStudentById(id) {
  const students = await readData();
  return students.find(s => s.id === id);
}

export async function createStudent(studentData) {
  const students = await readData();
  
  // Validation for uniqueness (rollNumber and email, case-insensitive)
  const existsRoll = students.some(s => s.rollNumber.toLowerCase() === studentData.rollNumber.trim().toLowerCase());
  const existsEmail = students.some(s => s.email.toLowerCase() === studentData.email.trim().toLowerCase());
  
  if (existsRoll) {
    throw new Error('Roll Number already exists');
  }
  if (existsEmail) {
    throw new Error('Email already exists');
  }

  const newStudent = {
    id: uuidv4(),
    name: studentData.name.trim(),
    rollNumber: studentData.rollNumber.trim().toUpperCase(),
    email: studentData.email.trim(),
    course: studentData.course.trim(),
    age: parseInt(studentData.age, 10),
    grade: studentData.grade.trim().toUpperCase(),
    createdAt: new Date().toISOString()
  };

  students.push(newStudent);
  await writeData(students);
  return newStudent;
}

export async function updateStudent(id, studentData) {
  const students = await readData();
  const index = students.findIndex(s => s.id === id);
  if (index === -1) {
    throw new Error('Student not found');
  }

  // Check unique constraints for rollNumber and email excluding the current student
  const existsRoll = students.some(s => s.id !== id && s.rollNumber.toLowerCase() === studentData.rollNumber.trim().toLowerCase());
  const existsEmail = students.some(s => s.id !== id && s.email.toLowerCase() === studentData.email.trim().toLowerCase());

  if (existsRoll) {
    throw new Error('Roll Number already exists');
  }
  if (existsEmail) {
    throw new Error('Email already exists');
  }

  const updatedStudent = {
    ...students[index],
    name: studentData.name ? studentData.name.trim() : students[index].name,
    rollNumber: studentData.rollNumber ? studentData.rollNumber.trim().toUpperCase() : students[index].rollNumber,
    email: studentData.email ? studentData.email.trim() : students[index].email,
    course: studentData.course ? studentData.course.trim() : students[index].course,
    age: studentData.age !== undefined ? parseInt(studentData.age, 10) : students[index].age,
    grade: studentData.grade ? studentData.grade.trim().toUpperCase() : students[index].grade,
    updatedAt: new Date().toISOString()
  };

  students[index] = updatedStudent;
  await writeData(students);
  return updatedStudent;
}

export async function deleteStudent(id) {
  const students = await readData();
  const filteredStudents = students.filter(s => s.id !== id);
  if (students.length === filteredStudents.length) {
    throw new Error('Student not found');
  }
  await writeData(filteredStudents);
  return true;
}
