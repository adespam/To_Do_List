/**
 * script.js — Task List
 * -------------------------------------------------------
 * Full CRUD task manager with filter (All / Active / Completed)
 * and localStorage persistence.
 *
 * Architecture:
 *  - State:  { tasks[], currentFilter }
 *  - Store:  localStorage serialisation helpers
 *  - Render: pure re-render from state on every mutation
 *  - Events: delegated + direct listeners
 * -------------------------------------------------------
 */

'use strict';

/* =====================================================
   STATE
   ===================================================== */

/**
 * @typedef {{ id: string, text: string, completed: boolean }} Task
 */

/** @type {{ tasks: Task[], currentFilter: 'all'|'active'|'completed' }} */
const state = {
  tasks: [],
  currentFilter: 'all',
};

/* =====================================================
   LOCALSTORAGE HELPERS
   ===================================================== */

const STORAGE_KEY = 'tasklist_tasks';

/** Persist tasks array to localStorage */
function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tasks));
}

/** Load tasks from localStorage (on app start) */
function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    state.tasks = raw ? JSON.parse(raw) : [];
  } catch {
    state.tasks = [];
  }
}

/* =====================================================
   ID GENERATOR
   ===================================================== */

/** Generate a unique string ID */
function generateId() {
  return `t_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

/* =====================================================
   DOM REFERENCES
   ===================================================== */

const taskForm       = document.getElementById('taskForm');
const taskInput      = document.getElementById('taskInput');
const validationMsg  = document.getElementById('validationMsg');
const taskList       = document.getElementById('taskList');
const emptyState     = document.getElementById('emptyState');
const emptyMsg       = document.getElementById('emptyMsg');
const taskCount        = document.getElementById('taskCount');
const clearCompleted   = document.getElementById('clearCompleted');
const filterButtons    = document.querySelectorAll('.filter-btn');

// Filter tab count badges
const countAll       = document.getElementById('countAll');
const countActive    = document.getElementById('countActive');
const countCompleted = document.getElementById('countCompleted');

// Modal elements
const editModal  = document.getElementById('editModal');
const editInput  = document.getElementById('editInput');
const cancelEdit = document.getElementById('cancelEdit');
const saveEdit   = document.getElementById('saveEdit');

/** ID of the task currently being edited */
let editingTaskId = null;

/* =====================================================
   FILTER HELPERS
   ===================================================== */

/**
 * Return tasks visible under the active filter.
 * @returns {Task[]}
 */
function getFilteredTasks() {
  switch (state.currentFilter) {
    case 'active':
      return state.tasks.filter(t => !t.completed);
    case 'completed':
      return state.tasks.filter(t => t.completed);
    default:
      return state.tasks;
  }
}

/* =====================================================
   RENDER
   ===================================================== */

/**
 * Build a single <li> task item element.
 * @param {Task} task
 * @returns {HTMLLIElement}
 */
function createTaskElement(task) {
  const li = document.createElement('li');
  li.dataset.id = task.id;
  li.className = [
    'task-item',
    'flex items-center gap-3 rounded-xl px-4 py-3',
    'bg-slate-50 border border-slate-100',
    'hover:border-blue-100 hover:bg-blue-50/40',
    'transition duration-200 group',
    task.completed ? 'completed' : '',
  ].join(' ');

  // ── Checkbox ──
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.className = 'task-checkbox';
  checkbox.checked = task.completed;
  checkbox.setAttribute('aria-label', `Mark "${task.text}" as ${task.completed ? 'active' : 'completed'}`);

  // ── Task text ──
  const span = document.createElement('span');
  span.className = 'task-text flex-1 text-sm text-slate-700 break-words min-w-0';
  span.textContent = task.text;

  // ── Action buttons (edit + delete) ──
  const actions = document.createElement('div');
  actions.className = 'flex gap-1 opacity-0 group-hover:opacity-100 transition duration-200 flex-shrink-0';

  const editBtn = document.createElement('button');
  editBtn.className = [
    'p-1.5 rounded-lg text-slate-400',
    'hover:text-brand-blue hover:bg-blue-100',
    'transition duration-150',
  ].join(' ');
  editBtn.setAttribute('aria-label', `Edit task: ${task.text}`);
  editBtn.innerHTML = `
    <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2"
         viewBox="0 0 24 24" aria-hidden="true">
      <path stroke-linecap="round" stroke-linejoin="round"
            d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582
               16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1
               1.13-1.897l8.932-8.931Zm0 0L19.5 7.125"/>
    </svg>`;

  const deleteBtn = document.createElement('button');
  deleteBtn.className = [
    'p-1.5 rounded-lg text-slate-400',
    'hover:text-red-500 hover:bg-red-50',
    'transition duration-150',
  ].join(' ');
  deleteBtn.setAttribute('aria-label', `Delete task: ${task.text}`);
  deleteBtn.innerHTML = `
    <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2"
         viewBox="0 0 24 24" aria-hidden="true">
      <path stroke-linecap="round" stroke-linejoin="round"
            d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166
               m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25
               2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0
               0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0
               0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09
               -2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09
               2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"/>
    </svg>`;

  actions.appendChild(editBtn);
  actions.appendChild(deleteBtn);

  li.appendChild(checkbox);
  li.appendChild(span);
  li.appendChild(actions);

  // ── Inline events for this item ──
  checkbox.addEventListener('change', () => toggleTask(task.id));
  editBtn.addEventListener('click', () => openEditModal(task.id));
  deleteBtn.addEventListener('click', () => deleteTask(task.id, li));

  return li;
}

/**
 * Re-render the entire task list from current state.
 * Called after every state mutation.
 */
function render() {
  const filtered = getFilteredTasks();

  // Clear list
  taskList.innerHTML = '';

  if (filtered.length === 0) {
    // Show empty state
    emptyState.classList.remove('hidden');
    emptyState.classList.add('flex');
    const msgs = {
      all:       'No tasks yet. Add one above!',
      active:    'No active tasks. Great job! 🎉',
      completed: 'No completed tasks yet.',
    };
    emptyMsg.textContent = msgs[state.currentFilter];
  } else {
    emptyState.classList.add('hidden');
    emptyState.classList.remove('flex');
    filtered.forEach(task => {
      taskList.appendChild(createTaskElement(task));
    });
  }

  updateFooter();
  syncFilterButtons();
}

/**
 * Update the footer "N tasks left" label and toggle "Clear completed".
 * Active count is derived from the same tasks array — no duplication.
 */
function updateFooter() {
  const activeCount  = state.tasks.filter(t => !t.completed).length;
  taskCount.textContent = `${activeCount} task${activeCount !== 1 ? 's' : ''} left`;

  const hasCompleted = state.tasks.some(t => t.completed);
  clearCompleted.disabled = !hasCompleted;
}

/**
 * Sync aria-selected on filter buttons and update their count badges.
 * Reuses already-computed task counts — no extra iterations.
 */
function syncFilterButtons() {
  const totalCount     = state.tasks.length;
  const activeCount    = state.tasks.filter(t => !t.completed).length;
  const completedCount = totalCount - activeCount;

  // Update badge numbers
  countAll.textContent       = totalCount;
  countActive.textContent    = activeCount;
  countCompleted.textContent = completedCount;

  // Sync active tab highlight
  filterButtons.forEach(btn => {
    const isActive = btn.dataset.filter === state.currentFilter;
    btn.setAttribute('aria-selected', String(isActive));
  });
}

/* =====================================================
   CRUD OPERATIONS
   ===================================================== */

/**
 * Create a new task and add it to state.
 * @param {string} text - Task label (already trimmed)
 */
function addTask(text) {
  /** @type {Task} */
  const task = {
    id: generateId(),
    text,
    completed: false,
  };
  state.tasks.unshift(task); // newest first
  saveTasks();
  render();
}

/**
 * Toggle the completed state of a task.
 * @param {string} id
 */
function toggleTask(id) {
  const task = state.tasks.find(t => t.id === id);
  if (!task) return;
  task.completed = !task.completed;
  saveTasks();
  render();
}

/**
 * Delete a task with a short fade-out animation.
 * @param {string} id
 * @param {HTMLElement} liElement
 */
function deleteTask(id, liElement) {
  liElement.classList.add('removing');
  // Wait for animation to complete before mutating DOM
  liElement.addEventListener('animationend', () => {
    state.tasks = state.tasks.filter(t => t.id !== id);
    saveTasks();
    render();
  }, { once: true });
}

/**
 * Update the text of a task (called from modal save).
 * @param {string} id
 * @param {string} newText
 */
function updateTask(id, newText) {
  const task = state.tasks.find(t => t.id === id);
  if (!task) return;
  task.text = newText;
  saveTasks();
  render();
}

/**
 * Remove all completed tasks.
 */
function clearCompletedTasks() {
  state.tasks = state.tasks.filter(t => !t.completed);
  saveTasks();
  render();
}

/* =====================================================
   MODAL HELPERS
   ===================================================== */

/**
 * Open the edit modal pre-filled with the task's current text.
 * @param {string} id
 */
function openEditModal(id) {
  const task = state.tasks.find(t => t.id === id);
  if (!task) return;

  editingTaskId = id;
  editInput.value = task.text;

  editModal.classList.remove('hidden');
  // Focus input after a tick to allow display change to settle
  setTimeout(() => editInput.focus(), 50);
}

/** Close the edit modal and reset state. */
function closeEditModal() {
  editModal.classList.add('hidden');
  editingTaskId = null;
  editInput.value = '';
}

/* =====================================================
   EVENT LISTENERS
   ===================================================== */

// ── Add task form submit ──
taskForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = taskInput.value.trim();

  if (!text) {
    showValidation('Please enter a task.');
    return;
  }
  if (text.length < 2) {
    showValidation('Task must be at least 2 characters.');
    return;
  }

  hideValidation();
  addTask(text);
  taskInput.value = '';
  taskInput.focus();
});

// ── Filter buttons ──
filterButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    state.currentFilter = /** @type {'all'|'active'|'completed'} */ (btn.dataset.filter);
    render();
  });
});

// ── Clear completed button ──
clearCompleted.addEventListener('click', () => {
  clearCompletedTasks();
});

// ── Modal: save ──
saveEdit.addEventListener('click', () => {
  const newText = editInput.value.trim();
  if (!newText || newText.length < 2) {
    editInput.classList.add('border-red-400');
    editInput.focus();
    return;
  }
  editInput.classList.remove('border-red-400');
  updateTask(editingTaskId, newText);
  closeEditModal();
});

// ── Modal: cancel ──
cancelEdit.addEventListener('click', closeEditModal);

// ── Modal: close on overlay click ──
editModal.addEventListener('click', (e) => {
  if (e.target === editModal) closeEditModal();
});

// ── Modal: close on Escape key ──
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !editModal.classList.contains('hidden')) {
    closeEditModal();
  }
});

// ── Edit input: save on Enter ──
editInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') saveEdit.click();
});

/* =====================================================
   VALIDATION MESSAGE HELPERS
   ===================================================== */

/**
 * Show an inline validation message below the input.
 * @param {string} message
 */
function showValidation(message) {
  validationMsg.textContent = message;
  validationMsg.classList.remove('hidden');
}

/** Hide the inline validation message. */
function hideValidation() {
  validationMsg.classList.add('hidden');
  validationMsg.textContent = '';
}

// Clear validation as user types
taskInput.addEventListener('input', hideValidation);

/* =====================================================
   INIT
   ===================================================== */

/** Bootstrap the app. */
function init() {
  loadTasks();
  render();
}

init();
