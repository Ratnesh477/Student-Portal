// Base API URL
const API_URL = 'http://localhost:5000/api/students';
const AUTH_URL = 'http://localhost:5000/api/auth';

// App State
let students = [];
let courses = [];
let activeTab = 'dashboard'; // 'dashboard' or 'students'
let token = localStorage.getItem('token') || '';
let currentAdmin = localStorage.getItem('adminUsername') || '';

// DOM Elements
const elements = {
  // App layouts
  appContainer: document.querySelector('.app-container'),
  authContainer: document.getElementById('auth-container'),
  
  // Auth views
  loginView: document.getElementById('login-view'),
  signupView: document.getElementById('signup-view'),
  loginForm: document.getElementById('login-form'),
  signupForm: document.getElementById('signup-form'),
  loginUsernameInput: document.getElementById('login-username'),
  loginPasswordInput: document.getElementById('login-password'),
  signupUsernameInput: document.getElementById('signup-username'),
  signupPasswordInput: document.getElementById('signup-password'),
  signupConfirmPasswordInput: document.getElementById('signup-confirm-password'),
  linkToSignup: document.getElementById('link-to-signup'),
  linkToLogin: document.getElementById('link-to-login'),
  
  // Admin display
  adminUsername: document.getElementById('admin-username'),
  adminAvatar: document.getElementById('admin-avatar'),
  btnLogout: document.getElementById('btn-logout'),

  // Navigation
  navDashboard: document.getElementById('nav-dashboard'),
  navStudents: document.getElementById('nav-students'),
  pageTitle: document.getElementById('page-title'),
  pageSubtitle: document.getElementById('page-subtitle'),
  currentDate: document.getElementById('current-date'),
  
  // Dashboard Metrics
  statTotalStudents: document.getElementById('stat-total-students'),
  statTotalCourses: document.getElementById('stat-total-courses'),
  statTopGraders: document.getElementById('stat-top-graders'),
  dashboardStats: document.getElementById('dashboard-stats'),
  
  // Controls
  searchInput: document.getElementById('search-input'),
  courseFilter: document.getElementById('course-filter'),
  btnOpenAddModal: document.getElementById('btn-add-student-modal'),
  btnClearFilters: document.getElementById('btn-clear-filters'),
  resultsCount: document.getElementById('results-count'),
  
  // Data Table & Empty State
  tableBody: document.getElementById('students-table-body'),
  emptyState: document.getElementById('table-empty-state'),
  
  // Student Modal (Add/Edit)
  studentModal: document.getElementById('student-modal'),
  studentForm: document.getElementById('student-form'),
  modalTitle: document.getElementById('modal-title'),
  studentIdInput: document.getElementById('student-id'),
  nameInput: document.getElementById('student-name'),
  emailInput: document.getElementById('student-email'),
  rollInput: document.getElementById('student-roll'),
  courseInput: document.getElementById('student-course'),
  ageInput: document.getElementById('student-age'),
  gradeSelect: document.getElementById('student-grade'),
  btnCancelModal: document.getElementById('btn-cancel-modal'),
  btnCloseModal: document.getElementById('btn-close-modal'),
  btnSubmitModal: document.getElementById('btn-submit-modal'),

  // Delete Modal
  deleteModal: document.getElementById('delete-modal'),
  deleteStudentName: document.getElementById('delete-student-name'),
  btnCancelDelete: document.getElementById('btn-cancel-delete'),
  btnCloseDeleteModal: document.getElementById('btn-close-delete-modal'),
  btnConfirmDelete: document.getElementById('btn-confirm-delete'),
  
  // Toast Container
  toastContainer: document.getElementById('toast-container')
};

// ==========================================================================
// INITIALIZATION & SESSION CHECK
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
  updateDateDisplay();
  checkSession();
});

function updateDateDisplay() {
  const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  elements.currentDate.textContent = new Date().toLocaleDateString('en-US', options);
}

function checkSession() {
  if (token) {
    elements.authContainer.classList.add('hidden');
    elements.appContainer.classList.remove('hidden');
    elements.adminUsername.textContent = currentAdmin;
    elements.adminAvatar.textContent = currentAdmin.slice(0, 2).toUpperCase();
    fetchStudents();
  } else {
    elements.appContainer.classList.add('hidden');
    elements.authContainer.classList.remove('hidden');
    toggleAuthView('login');
  }
}

function toggleAuthView(view) {
  clearAuthErrors();
  if (view === 'login') {
    elements.loginView.classList.remove('hidden');
    elements.signupView.classList.add('hidden');
    elements.loginForm.reset();
    elements.loginUsernameInput.focus();
  } else {
    elements.signupView.classList.remove('hidden');
    elements.loginView.classList.add('hidden');
    elements.signupForm.reset();
    elements.signupUsernameInput.focus();
  }
}

function handleUnauthorized() {
  token = '';
  currentAdmin = '';
  localStorage.removeItem('token');
  localStorage.removeItem('adminUsername');
  showToast('Session Expired', 'Please log in again.', 'error');
  checkSession();
}

// ==========================================================================
// AUTHENTICATION FORM HANDLERS
// ==========================================================================
async function handleLoginSubmit(e) {
  e.preventDefault();
  clearAuthErrors();
  
  const username = elements.loginUsernameInput.value.trim();
  const password = elements.loginPasswordInput.value;
  
  let isValid = true;
  if (!username) {
    showInputError(elements.loginUsernameInput, 'Username is required');
    isValid = false;
  }
  if (!password) {
    showInputError(elements.loginPasswordInput, 'Password is required');
    isValid = false;
  }
  if (!isValid) return;

  const btn = elements.loginForm.querySelector('button[type="submit"]');
  btn.disabled = true;
  btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Logging in...`;

  try {
    const response = await fetch(`${AUTH_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Login failed');

    token = data.token;
    currentAdmin = data.username;
    localStorage.setItem('token', token);
    localStorage.setItem('adminUsername', currentAdmin);

    showToast('Welcome back!', `Successfully logged in as ${currentAdmin}.`, 'success');
    checkSession();
  } catch (error) {
    showToast('Login Failed', error.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<span>Log In</span> <i class="fa-solid fa-right-to-bracket"></i>`;
  }
}

async function handleSignupSubmit(e) {
  e.preventDefault();
  clearAuthErrors();

  const username = elements.signupUsernameInput.value.trim();
  const password = elements.signupPasswordInput.value;
  const confirmPassword = elements.signupConfirmPasswordInput.value;

  let isValid = true;
  if (!username) {
    showInputError(elements.signupUsernameInput, 'Username is required');
    isValid = false;
  } else if (username.length < 3) {
    showInputError(elements.signupUsernameInput, 'Username must be at least 3 characters');
    isValid = false;
  }

  if (!password) {
    showInputError(elements.signupPasswordInput, 'Password is required');
    isValid = false;
  } else if (password.length < 6) {
    showInputError(elements.signupPasswordInput, 'Password must be at least 6 characters');
    isValid = false;
  }

  if (password !== confirmPassword) {
    showInputError(elements.signupConfirmPasswordInput, 'Passwords do not match');
    isValid = false;
  }

  if (!isValid) return;

  const btn = elements.signupForm.querySelector('button[type="submit"]');
  btn.disabled = true;
  btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Creating...`;

  try {
    const response = await fetch(`${AUTH_URL}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Registration failed');

    showToast('Account Created', 'Please log in with your new administrator credentials.', 'success');
    toggleAuthView('login');
  } catch (error) {
    showToast('Registration Failed', error.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<span>Register Account</span> <i class="fa-solid fa-user-plus"></i>`;
  }
}

function logout() {
  token = '';
  currentAdmin = '';
  localStorage.removeItem('token');
  localStorage.removeItem('adminUsername');
  showToast('Logged Out', 'Successfully logged out of the portal.', 'info');
  checkSession();
}

function clearAuthErrors() {
  document.querySelectorAll('.error-message').forEach(span => {
    span.textContent = '';
  });
  document.querySelectorAll('.form-group').forEach(group => {
    group.classList.remove('has-error');
  });
}

// ==========================================================================
// EVENT LISTENERS SETUP
// ==========================================================================
function setupEventListeners() {
  // Navigation Tabs
  elements.navDashboard.addEventListener('click', (e) => {
    e.preventDefault();
    switchTab('dashboard');
  });
  elements.navStudents.addEventListener('click', (e) => {
    e.preventDefault();
    switchTab('students');
  });

  // Modal Open/Close Controls
  elements.btnOpenAddModal.addEventListener('click', () => openStudentModal());
  elements.btnCloseModal.addEventListener('click', closeStudentModal);
  elements.btnCancelModal.addEventListener('click', closeStudentModal);
  
  elements.btnCloseDeleteModal.addEventListener('click', closeDeleteModal);
  elements.btnCancelDelete.addEventListener('click', closeDeleteModal);

  // Form Submissions
  elements.studentForm.addEventListener('submit', handleFormSubmit);

  // Search and Filtering Inputs
  elements.searchInput.addEventListener('input', debounce(handleSearchFilterChange, 250));
  elements.courseFilter.addEventListener('change', handleSearchFilterChange);
  elements.btnClearFilters.addEventListener('click', clearFilters);

  // Authentication Triggers
  elements.linkToSignup.addEventListener('click', (e) => {
    e.preventDefault();
    toggleAuthView('signup');
  });
  elements.linkToLogin.addEventListener('click', (e) => {
    e.preventDefault();
    toggleAuthView('login');
  });
  elements.loginForm.addEventListener('submit', handleLoginSubmit);
  elements.signupForm.addEventListener('submit', handleSignupSubmit);
  elements.btnLogout.addEventListener('click', logout);
}

// ==========================================================================
// TABS & NAVIGATION
// ==========================================================================
function switchTab(tab) {
  activeTab = tab;
  
  // Update nav UI active states
  elements.navDashboard.classList.toggle('active', tab === 'dashboard');
  elements.navStudents.classList.toggle('active', tab === 'students');

  if (tab === 'dashboard') {
    elements.pageTitle.textContent = 'Dashboard Overview';
    elements.pageSubtitle.textContent = "Welcome back! Here is what's happening today.";
    elements.dashboardStats.classList.remove('hidden');
  } else {
    elements.pageTitle.textContent = 'Student Registry';
    elements.pageSubtitle.textContent = 'Manage, register, and update student profiles.';
    elements.dashboardStats.classList.add('hidden');
  }
}

// ==========================================================================
// REST API DATA REQUESTS (CRUD)
// ==========================================================================

// READ: Fetch all students
async function fetchStudents() {
  renderLoadingState();
  
  const searchVal = elements.searchInput.value;
  const courseVal = elements.courseFilter.value;
  
  let url = API_URL;
  const params = [];
  if (searchVal) params.push(`search=${encodeURIComponent(searchVal)}`);
  if (courseVal) params.push(`course=${encodeURIComponent(courseVal)}`);
  if (params.length > 0) url += `?${params.join('&')}`;

  try {
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (response.status === 401) {
      handleUnauthorized();
      return;
    }

    if (!response.ok) throw new Error('Could not fetch students from server');
    
    students = await response.json();
    
    // Update courses list dynamically for filters
    updateCourseFiltersOptions();
    
    // Render
    renderDashboardStats();
    renderStudentsTable();
  } catch (error) {
    showToast('Connection Error', error.message || 'Server connection failed', 'error');
    elements.tableBody.innerHTML = `
      <tr>
        <td colspan="7" class="loading-state text-danger">
          <i class="fa-solid fa-triangle-exclamation"></i> Error loading database. Ensure backend server is running on port 5000.
        </td>
      </tr>
    `;
  }
}

// CREATE / UPDATE Form Handler
async function handleFormSubmit(e) {
  e.preventDefault();
  
  if (!validateForm()) return;
  
  const studentId = elements.studentIdInput.value;
  const payload = {
    name: elements.nameInput.value,
    email: elements.emailInput.value,
    rollNumber: elements.rollInput.value,
    course: elements.courseInput.value,
    age: parseInt(elements.ageInput.value, 10),
    grade: elements.gradeSelect.value
  };

  const isEditing = !!studentId;
  const url = isEditing ? `${API_URL}/${studentId}` : API_URL;
  const method = isEditing ? 'PUT' : 'POST';

  // Toggle loading state on button
  elements.btnSubmitModal.disabled = true;
  elements.btnSubmitModal.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Saving...`;

  try {
    const response = await fetch(url, {
      method,
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    });

    if (response.status === 401) {
      handleUnauthorized();
      return;
    }

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Server rejected request');
    }

    showToast(
      isEditing ? 'Record Updated' : 'Record Created',
      `${data.name}'s profile has been successfully saved.`,
      'success'
    );

    closeStudentModal();
    fetchStudents(); // Refresh lists
  } catch (error) {
    showToast('Save Failed', error.message, 'error');
  } finally {
    elements.btnSubmitModal.disabled = false;
    elements.btnSubmitModal.innerHTML = `Save Record`;
  }
}

// DELETE: Perform deletion
let idToDelete = null;

function openDeleteConfirmation(id, name) {
  idToDelete = id;
  elements.deleteStudentName.textContent = name;
  elements.deleteModal.classList.remove('hidden');
  
  // Set up click handler once
  elements.btnConfirmDelete.onclick = async () => {
    try {
      const response = await fetch(`${API_URL}/${idToDelete}`, { 
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.status === 401) {
        handleUnauthorized();
        return;
      }

      const data = await response.json();
      
      if (!response.ok) throw new Error(data.error || 'Failed to delete student');
      
      showToast('Record Deleted', 'Student record has been deleted permanently.', 'success');
      closeDeleteModal();
      fetchStudents();
    } catch (error) {
      showToast('Deletion Failed', error.message, 'error');
    }
  };
}

// ==========================================================================
// RENDER VIEWS & UI UPDATES
// ==========================================================================

function renderDashboardStats() {
  elements.statTotalStudents.textContent = students.length;
  
  // Unique courses count
  const allCourses = students.map(s => s.course.toLowerCase().trim());
  const uniqueCourses = new Set(allCourses);
  elements.statTotalCourses.textContent = uniqueCourses.size;

  // Grade A counts
  const topGraders = students.filter(s => s.grade === 'A').length;
  elements.statTopGraders.textContent = topGraders;
}

function renderStudentsTable() {
  elements.tableBody.innerHTML = '';
  
  if (students.length === 0) {
    elements.emptyState.classList.remove('hidden');
    elements.resultsCount.textContent = '0 students';
    return;
  }
  
  elements.emptyState.classList.add('hidden');
  elements.resultsCount.textContent = `${students.length} student${students.length === 1 ? '' : 's'}`;

  students.forEach(student => {
    const tr = document.createElement('tr');
    
    // Format creation date
    const dateFormatted = new Date(student.createdAt).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });

    const gradeLower = student.grade.toLowerCase();

    tr.innerHTML = `
      <td>
        <div class="student-meta">
          <span class="student-display-name">${escapeHTML(student.name)}</span>
          <span class="student-display-email">${escapeHTML(student.email)}</span>
        </div>
      </td>
      <td>
        <span class="student-roll-badge">${escapeHTML(student.rollNumber)}</span>
      </td>
      <td>${escapeHTML(student.course)}</td>
      <td>${student.age}</td>
      <td>
        <span class="grade-badge ${gradeLower}">${student.grade}</span>
      </td>
      <td>${dateFormatted}</td>
      <td class="text-right">
        <button class="btn-action edit" title="Edit Student" data-id="${student.id}">
          <i class="fa-solid fa-pencil"></i>
        </button>
        <button class="btn-action delete" title="Delete Student" data-id="${student.id}" data-name="${escapeHTML(student.name)}">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </td>
    `;

    // Attach listeners dynamically to actions buttons
    tr.querySelector('.edit').addEventListener('click', () => {
      openStudentModal(student);
    });
    
    tr.querySelector('.delete').addEventListener('click', () => {
      openDeleteConfirmation(student.id, student.name);
    });

    elements.tableBody.appendChild(tr);
  });
}

function renderLoadingState() {
  elements.tableBody.innerHTML = `
    <tr>
      <td colspan="7" class="loading-state">
        <i class="fa-solid fa-circle-notch fa-spin"></i> Refreshing list...
      </td>
    </tr>
  `;
}

// Update filter dropdown with unique courses found in list
function updateCourseFiltersOptions() {
  const currentSelected = elements.courseFilter.value;
  
  // Calculate list of all existing courses (not just filtered ones)
  // To avoid circular filters, we query courses when fetching all students
  const fetchedCourses = [...new Set(students.map(s => s.course))].sort();
  
  // Re-build dropdown options
  elements.courseFilter.innerHTML = '<option value="">All Courses</option>';
  fetchedCourses.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c;
    opt.textContent = c;
    elements.courseFilter.appendChild(opt);
  });

  // Preserve selections
  if (fetchedCourses.includes(currentSelected)) {
    elements.courseFilter.value = currentSelected;
  }
}

// ==========================================================================
// SEARCH & FILTERS CONTROLLER
// ==========================================================================
function handleSearchFilterChange() {
  fetchStudents();
}

function clearFilters() {
  elements.searchInput.value = '';
  elements.courseFilter.value = '';
  fetchStudents();
}

// ==========================================================================
// MODAL FORMS MANAGEMENT (Add/Edit Modal)
// ==========================================================================
function openStudentModal(student = null) {
  clearFormErrors();
  
  if (student) {
    // Edit mode
    elements.modalTitle.textContent = 'Edit Student Record';
    elements.studentIdInput.value = student.id;
    elements.nameInput.value = student.name;
    elements.emailInput.value = student.email;
    elements.rollInput.value = student.rollNumber;
    elements.courseInput.value = student.course;
    elements.ageInput.value = student.age;
    elements.gradeSelect.value = student.grade;
  } else {
    // Add mode
    elements.modalTitle.textContent = 'Add Student Record';
    elements.studentForm.reset();
    elements.studentIdInput.value = '';
    elements.gradeSelect.value = '';
  }
  
  elements.studentModal.classList.remove('hidden');
  elements.nameInput.focus();
}

function closeStudentModal() {
  elements.studentModal.classList.add('hidden');
  elements.studentForm.reset();
  clearFormErrors();
}

function closeDeleteModal() {
  elements.deleteModal.classList.add('hidden');
  idToDelete = null;
}

// ==========================================================================
// INPUT VALIDATION LOGIC (Client-side)
// ==========================================================================
function validateForm() {
  clearFormErrors();
  let isValid = true;

  // Name Validation
  if (!elements.nameInput.value.trim()) {
    showInputError(elements.nameInput, 'Full Name is required');
    isValid = false;
  } else if (elements.nameInput.value.trim().length < 2) {
    showInputError(elements.nameInput, 'Name must be at least 2 characters');
    isValid = false;
  }

  // Email Validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!elements.emailInput.value.trim()) {
    showInputError(elements.emailInput, 'Email Address is required');
    isValid = false;
  } else if (!emailRegex.test(elements.emailInput.value.trim())) {
    showInputError(elements.emailInput, 'Please enter a valid email address');
    isValid = false;
  }

  // Roll Number Validation
  if (!elements.rollInput.value.trim()) {
    showInputError(elements.rollInput, 'Roll Number is required');
    isValid = false;
  } else if (elements.rollInput.value.trim().length < 3) {
    showInputError(elements.rollInput, 'Roll number must be at least 3 characters');
    isValid = false;
  }

  // Course Validation
  if (!elements.courseInput.value.trim()) {
    showInputError(elements.courseInput, 'Course / Department is required');
    isValid = false;
  }

  // Age Validation
  const age = parseInt(elements.ageInput.value, 10);
  if (isNaN(age)) {
    showInputError(elements.ageInput, 'Age is required');
    isValid = false;
  } else if (age < 16 || age > 100) {
    showInputError(elements.ageInput, 'Age must be between 16 and 100');
    isValid = false;
  }

  // Grade Validation
  if (!elements.gradeSelect.value) {
    showInputError(elements.gradeSelect, 'Please select a grade');
    isValid = false;
  }

  return isValid;
}

function showInputError(inputEl, message) {
  const formGroup = inputEl.closest('.form-group');
  formGroup.classList.add('has-error');
  const errorSpan = formGroup.querySelector('.error-message');
  if (errorSpan) {
    errorSpan.textContent = message;
  }
}

function clearFormErrors() {
  document.querySelectorAll('.form-group').forEach(group => {
    group.classList.remove('has-error');
  });
  document.querySelectorAll('.error-message').forEach(span => {
    span.textContent = '';
  });
}

// ==========================================================================
// SYSTEM TOAST NOTIFICATIONS (Alert system)
// ==========================================================================
function showToast(title, message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  // Set icon classes based on types
  let iconClass = 'fa-solid fa-circle-info';
  if (type === 'success') iconClass = 'fa-solid fa-circle-check';
  if (type === 'error') iconClass = 'fa-solid fa-triangle-exclamation';

  toast.innerHTML = `
    <div class="toast-icon">
      <i class="${iconClass}"></i>
    </div>
    <div class="toast-content">
      <div class="toast-title">${escapeHTML(title)}</div>
      <div class="toast-message">${escapeHTML(message)}</div>
    </div>
    <button class="toast-close"><i class="fa-solid fa-xmark"></i></button>
  `;

  // Close event listener
  toast.querySelector('.toast-close').addEventListener('click', () => {
    dismissToast(toast);
  });

  // Append toast
  elements.toastContainer.appendChild(toast);

  // Auto dismiss after 4 seconds
  setTimeout(() => {
    if (elements.toastContainer.contains(toast)) {
      dismissToast(toast);
    }
  }, 4000);
}

function dismissToast(toast) {
  toast.classList.add('fade-out');
  toast.addEventListener('animationend', () => {
    if (elements.toastContainer.contains(toast)) {
      toast.remove();
    }
  });
}

// ==========================================================================
// UTILITY FUNCTIONS (Debounce, Escaping)
// ==========================================================================
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}
