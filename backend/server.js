import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import { 
  getAllStudents, 
  getStudentById, 
  createStudent, 
  updateStudent, 
  deleteStudent 
} from './db.js';
import { registerUser, validateUserCredentials } from './authDb.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(morgan('dev'));
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || 'student_portal_secret_key_2026';

// Auth middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required. Please log in.' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(401).json({ error: 'Invalid or expired session. Please log in again.' });
    }
    req.user = user;
    next();
  });
}

// Register Auth Routes
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }
    if (username.trim().length < 3) {
      return res.status(400).json({ error: 'Username must be at least 3 characters long' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long' });
    }

    const user = await registerUser(username, password);
    res.status(201).json({ message: 'User registered successfully', user });
  } catch (error) {
    if (error.message.includes('already exists')) {
      return res.status(409).json({ error: error.message });
    }
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const user = await validateUserCredentials(username, password);
    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({ message: 'Login successful', token, username: user.username });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Protect Student CRUD routes
app.use('/api/students', authenticateToken);

// Routes
// 1. Get all students (with optional search and filtering)
app.get('/api/students', async (req, res) => {
  try {
    const { search, course } = req.query;
    let students = await getAllStudents();

    if (search) {
      const searchLower = search.toLowerCase();
      students = students.filter(s => 
        s.name.toLowerCase().includes(searchLower) || 
        s.rollNumber.toLowerCase().includes(searchLower)
      );
    }

    if (course) {
      students = students.filter(s => s.course.toLowerCase() === course.toLowerCase());
    }

    // Sort students by creation date (newest first)
    students.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json(students);
  } catch (error) {
    res.status(500).json({ error: error.message || 'Server error reading student records' });
  }
});

// 2. Get single student
app.get('/api/students/:id', async (req, res) => {
  try {
    const student = await getStudentById(req.params.id);
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }
    res.json(student);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 3. Create a student
app.post('/api/students', async (req, res) => {
  try {
    const { name, rollNumber, email, course, age, grade } = req.body;

    // Validation checks
    if (!name || !rollNumber || !email || !course || age === undefined || !grade) {
      return res.status(400).json({ error: 'All fields (name, rollNumber, email, course, age, grade) are required' });
    }

    const parsedAge = parseInt(age, 10);
    if (isNaN(parsedAge) || parsedAge <= 0) {
      return res.status(400).json({ error: 'Age must be a valid positive number' });
    }

    const newStudent = await createStudent({ name, rollNumber, email, course, age: parsedAge, grade });
    res.status(201).json(newStudent);
  } catch (error) {
    if (error.message.includes('already exists')) {
      return res.status(409).json({ error: error.message });
    }
    res.status(500).json({ error: error.message });
  }
});

// 4. Update student
app.put('/api/students/:id', async (req, res) => {
  try {
    const { name, rollNumber, email, course, age, grade } = req.body;
    
    // Check if at least one field is provided
    if (!name && !rollNumber && !email && !course && age === undefined && !grade) {
      return res.status(400).json({ error: 'At least one field must be provided for update' });
    }

    if (age !== undefined) {
      const parsedAge = parseInt(age, 10);
      if (isNaN(parsedAge) || parsedAge <= 0) {
        return res.status(400).json({ error: 'Age must be a valid positive number' });
      }
    }

    const updated = await updateStudent(req.params.id, req.body);
    res.json(updated);
  } catch (error) {
    if (error.message === 'Student not found') {
      return res.status(404).json({ error: error.message });
    }
    if (error.message.includes('already exists')) {
      return res.status(409).json({ error: error.message });
    }
    res.status(500).json({ error: error.message });
  }
});

// 5. Delete student
app.delete('/api/students/:id', async (req, res) => {
  try {
    await deleteStudent(req.params.id);
    res.json({ message: 'Student record deleted successfully', id: req.params.id });
  } catch (error) {
    if (error.message === 'Student not found') {
      return res.status(404).json({ error: error.message });
    }
    res.status(500).json({ error: error.message });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`[Server] Running on http://localhost:${PORT}`);
});
