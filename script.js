/**
 * EliteTask - Modern To-Do List Application
 * Core Logic and State Management
 */

// --- State Management ---
let tasks = JSON.parse(localStorage.getItem('trackr_tasks')) || [];
let filter = 'all';
let searchQuery = '';
let taskToDeleteId = null;
let taskToEditId = null;

// --- DOM Elements ---
const taskList = document.getElementById('task-list');
const emptyState = document.getElementById('empty-state');
const taskInput = document.getElementById('task-input');
const prioritySelect = document.getElementById('priority-select');
const dueDateInput = document.getElementById('due-date-input');
const addTaskBtn = document.getElementById('add-task-btn');
const searchInput = document.getElementById('search-input');
const filterBtns = document.querySelectorAll('.filter-btn');
const themeToggle = document.getElementById('theme-toggle');
const sunIcon = document.getElementById('sun-icon');
const moonIcon = document.getElementById('moon-icon');

// Stats Elements
const totalTasksEl = document.getElementById('total-tasks');
const pendingTasksEl = document.getElementById('pending-tasks');
const completedTasksEl = document.getElementById('completed-tasks');

// Modals
const editModal = document.getElementById('edit-modal');
const confirmModal = document.getElementById('confirm-modal');
const closeModalBtns = document.querySelectorAll('.close-modal');
const editTaskInput = document.getElementById('edit-task-input');
const editPrioritySelect = document.getElementById('edit-priority-select');
const editDueDateInput = document.getElementById('edit-due-date-input');
const saveEditBtn = document.getElementById('save-edit-btn');
const confirmDeleteBtn = document.getElementById('confirm-delete-btn');

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    renderTasks();
    updateStats();
    setupDragAndDrop();
    requestNotificationPermission();
});

// --- Theme Management ---
function initTheme() {
    const savedTheme = localStorage.getItem('trackr_theme') || 'light';
    document.body.className = savedTheme + '-mode';
    updateThemeIcons(savedTheme);
}

function toggleTheme() {
    const isDark = document.body.classList.contains('dark-mode');
    const newTheme = isDark ? 'light' : 'dark';
    document.body.className = newTheme + '-mode';
    localStorage.setItem('trackr_theme', newTheme);
    updateThemeIcons(newTheme);
}

function updateThemeIcons(theme) {
    if (theme === 'dark') {
        sunIcon.classList.add('hidden');
        moonIcon.classList.remove('hidden');
    } else {
        sunIcon.classList.remove('hidden');
        moonIcon.classList.add('hidden');
    }
    lucide.createIcons();
}

themeToggle.addEventListener('click', toggleTheme);

// --- Task CRUD Operations ---
function addTask() {
    const text = taskInput.value.trim();
    if (!text) return;

    const newTask = {
        id: Date.now().toString(),
        text: text,
        completed: false,
        priority: prioritySelect.value,
        dueDate: dueDateInput.value || null,
        createdAt: new Date().toISOString(),
        order: tasks.length
    };

    tasks.unshift(newTask);
    saveTasks();
    renderTasks();
    updateStats();
    
    // Clear inputs
    taskInput.value = '';
    dueDateInput.value = '';
    prioritySelect.value = 'medium';
}

function deleteTask(id) {
    tasks = tasks.filter(task => task.id !== id);
    saveTasks();
    renderTasks();
    updateStats();
    closeModals();
}

function toggleTaskStatus(id) {
    tasks = tasks.map(task => {
        if (task.id === id) {
            return { ...task, completed: !task.completed };
        }
        return task;
    });
    saveTasks();
    renderTasks();
    updateStats();
}

function updateTask(id, updatedData) {
    tasks = tasks.map(task => {
        if (task.id === id) {
            return { ...task, ...updatedData };
        }
        return task;
    });
    saveTasks();
    renderTasks();
    updateStats();
    closeModals();
}

function saveTasks() {
    localStorage.setItem('trackr_tasks', JSON.stringify(tasks));
}

// --- Rendering Logic ---
function renderTasks() {
    const filteredTasks = tasks.filter(task => {
        const matchesFilter = 
            filter === 'all' || 
            (filter === 'completed' && task.completed) || 
            (filter === 'pending' && !task.completed);
        
        const matchesSearch = task.text.toLowerCase().includes(searchQuery.toLowerCase());
        
        return matchesFilter && matchesSearch;
    });

    // Re-sort by order for drag and drop persistence if desired, 
    // but here we use order for the original list.
    // filteredTasks.sort((a, b) => a.order - b.order);

    if (filteredTasks.length === 0) {
        taskList.innerHTML = '';
        emptyState.classList.remove('hidden');
    } else {
        emptyState.classList.add('hidden');
        taskList.innerHTML = filteredTasks.map(task => createTaskHTML(task)).join('');
        lucide.createIcons();
        setupTaskListeners();
    }
}

function createTaskHTML(task) {
    const date = new Date(task.createdAt).toLocaleString([], { 
        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' 
    });
    const dueDate = task.dueDate ? new Date(task.dueDate).toLocaleDateString() : null;
    
    return `
        <li class="task-item priority-${task.priority} ${task.completed ? 'completed' : ''}" 
            data-id="${task.id}" 
            draggable="true">
            <div class="task-checkbox" onclick="toggleTaskStatus('${task.id}')">
                <i data-lucide="check"></i>
            </div>
            <div class="task-content">
                <span>${escapeHTML(task.text)}</span>
                <div class="task-meta">
                    <span><i data-lucide="calendar"></i> ${date}</span>
                    ${dueDate ? `<span><i data-lucide="bell"></i> Due: ${dueDate}</span>` : ''}
                    <span class="priority-badge">
                        <i data-lucide="flag"></i> ${capitalize(task.priority)}
                    </span>
                </div>
            </div>
            <div class="task-actions">
                <button class="action-btn edit" onclick="openEditModal('${task.id}')">
                    <i data-lucide="edit-3"></i>
                </button>
                <button class="action-btn delete" onclick="openConfirmModal('${task.id}')">
                    <i data-lucide="trash-2"></i>
                </button>
            </div>
        </li>
    `;
}

function setupTaskListeners() {
    const items = document.querySelectorAll('.task-item');
    items.forEach(item => {
        item.addEventListener('dragstart', handleDragStart);
        item.addEventListener('dragover', handleDragOver);
        item.addEventListener('drop', handleDrop);
        item.addEventListener('dragenter', handleDragEnter);
        item.addEventListener('dragleave', handleDragLeave);
        item.addEventListener('dragend', handleDragEnd);
    });
}

// --- Stats and Filtering ---
function updateStats() {
    const total = tasks.length;
    const completed = tasks.filter(t => t.completed).length;
    const pending = total - completed;

    totalTasksEl.textContent = total;
    pendingTasksEl.textContent = pending;
    completedTasksEl.textContent = completed;
}

searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderTasks();
});

filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        filterBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        filter = btn.dataset.filter;
        renderTasks();
    });
});

// --- Modal Management ---
function openEditModal(id) {
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    
    taskToEditId = id;
    editTaskInput.value = task.text;
    editPrioritySelect.value = task.priority;
    editDueDateInput.value = task.dueDate || '';
    
    editModal.classList.add('active');
}

function openConfirmModal(id) {
    taskToDeleteId = id;
    confirmModal.classList.add('active');
}

function closeModals() {
    editModal.classList.remove('active');
    confirmModal.classList.remove('active');
    taskToDeleteId = null;
    taskToEditId = null;
}

closeModalBtns.forEach(btn => btn.addEventListener('click', closeModals));

saveEditBtn.addEventListener('click', () => {
    if (taskToEditId) {
        updateTask(taskToEditId, {
            text: editTaskInput.value.trim(),
            priority: editPrioritySelect.value,
            dueDate: editDueDateInput.value || null
        });
    }
});

confirmDeleteBtn.addEventListener('click', () => {
    if (taskToDeleteId) {
        deleteTask(taskToDeleteId);
    }
});

addTaskBtn.addEventListener('click', addTask);
taskInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') addTask();
});

// --- Drag and Drop API ---
let dragSrcEl = null;

function handleDragStart(e) {
    this.classList.add('dragging');
    dragSrcEl = this;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', this.dataset.id);
}

function handleDragOver(e) {
    if (e.preventDefault) {
        e.preventDefault();
    }
    e.dataTransfer.dropEffect = 'move';
    return false;
}

function handleDragEnter(e) {
    this.classList.add('over');
}

function handleDragLeave(e) {
    this.classList.remove('over');
}

function handleDrop(e) {
    if (e.stopPropagation) {
        e.stopPropagation();
    }

    if (dragSrcEl !== this) {
        const sourceId = e.dataTransfer.getData('text/plain');
        const targetId = this.dataset.id;
        
        const sourceIndex = tasks.findIndex(t => t.id === sourceId);
        const targetIndex = tasks.findIndex(t => t.id === targetId);
        
        // Reorder tasks array
        const [removed] = tasks.splice(sourceIndex, 1);
        tasks.splice(targetIndex, 0, removed);
        
        saveTasks();
        renderTasks();
    }
    return false;
}

function handleDragEnd(e) {
    this.classList.remove('dragging');
    const items = document.querySelectorAll('.task-item');
    items.forEach(item => item.classList.remove('over'));
}

function setupDragAndDrop() {
    // Initial setup handled in setupTaskListeners
}

// --- Notifications ---
function requestNotificationPermission() {
    if ("Notification" in window) {
        Notification.requestPermission();
    }
}

function checkDueDates() {
    const now = new Date();
    tasks.forEach(task => {
        if (task.dueDate && !task.completed) {
            const dueDate = new Date(task.dueDate);
            const timeDiff = dueDate.getTime() - now.getTime();
            const hoursDiff = timeDiff / (1000 * 3600);
            
            // Notify if due in less than 24 hours and not already notified (using simple logic)
            if (hoursDiff > 0 && hoursDiff < 24) {
                showNotification(task);
            }
        }
    });
}

function showNotification(task) {
    if (Notification.permission === "granted") {
        new Notification("Trackr Reminder", {
            body: `Task "${task.text}" is due soon!`,
            icon: "/favicon.ico" // Placeholder
        });
    }
}

// Check every hour
setInterval(checkDueDates, 3600000);

// --- Helpers ---
function escapeHTML(str) {
    const p = document.createElement('p');
    p.textContent = str;
    return p.innerHTML;
}

function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}

// Handle global clicks (to close modals on backdrop click)
window.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal')) {
        closeModals();
    }
});
