
// =====================================
// 1. SELECT HTML ELEMENTS
// =====================================

const taskForm = document.getElementById("taskForm");
const taskTitle = document.getElementById("taskTitle");
const category = document.getElementById("category");
const priority = document.getElementById("priority");
const dueDate = document.getElementById("dueDate");

const taskList = document.getElementById("taskList");
const searchInput = document.getElementById("searchInput");
const categoryFilter = document.getElementById("categoryFilter");

const totalTasks = document.getElementById("totalTasks");
const pendingTasks = document.getElementById("pendingTasks");
const completedTasks = document.getElementById("completedTasks");
const progress = document.getElementById("progress");

const todayDate = document.getElementById("todayDate");
const sortSelect = document.getElementById("sortSelect");
const themeToggle = document.getElementById("themeToggle");
const overdueTasks = document.getElementById("overdueTasks");
const exportButton = document.getElementById("exportButton");
const importButton = document.getElementById("importButton");
const importInput = document.getElementById("importInput");
const clearCompletedButton = document.getElementById("clearCompletedButton");
const formTitle = document.getElementById("formTitle");
const submitButton = document.getElementById("submitButton");
const cancelEditButton = document.getElementById("cancelEdit");
const taskFormSection = document.getElementById("taskFormSection");
const navigationButtons = document.querySelectorAll(".nav-item[data-filter]");


// =====================================
// 2. APPLICATION DATA
// =====================================

let tasks = [];

let currentFilter = "all";

// ID of the task being edited (null = adding a new task)
let editingTaskId = null;

// Newly added task (used for its entrance animation)
let lastAddedId = null;

const STORAGE_KEY = "studentTaskManagerTasks";
const COMPLETION_DAYS_KEY = "studentTaskManagerCompletionDays";


// =====================================
// 2B. TASK VALIDATION
// =====================================

// Used when loading saved data and when importing a backup file
function isValidTask(task) {
    return Boolean(task) &&
        typeof task.id === "string" && task.id !== "" &&
        typeof task.title === "string" &&
        task.title.trim() !== "" &&
        task.title.length <= 100 &&
        typeof task.completed === "boolean" &&
        ["College", "Personal", "Project", "Other"].includes(task.category) &&
        ["High", "Medium", "Low"].includes(task.priority) &&
        typeof task.dueDate === "string" &&
        (task.dueDate === "" || /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate)) &&
        (task.subtasks === undefined || (Array.isArray(task.subtasks) && task.subtasks.every(subtask =>
            subtask && typeof subtask.id === "string" && typeof subtask.title === "string" &&
            subtask.title.trim() !== "" && subtask.title.length <= 100 && typeof subtask.completed === "boolean")));
}


// =====================================
// 3. LOAD SAVED TASKS
// =====================================

function loadTasks() {
    try {
        const savedTasks = localStorage.getItem(STORAGE_KEY);

        if (savedTasks === null) {
            tasks = [];
            return;
        }

        const parsedTasks = JSON.parse(savedTasks);

        if (!Array.isArray(parsedTasks)) {
            tasks = [];
            return;
        }

        tasks = parsedTasks.filter(isValidTask).map(task => ({ ...task, subtasks: task.subtasks || [] }));

    } catch (error) {
        console.error("Unable to load tasks:", error);
        tasks = [];
    }
}


// =====================================
// 4. SAVE TASKS
// =====================================

function saveTasks() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (error) {
        console.error("Unable to save tasks:", error);
        showToast("Could not save tasks. Check your browser storage.", "error");
    }
}


// =====================================
// 5. DISPLAY CURRENT DATE
// =====================================

function displayDate() {
    const today = new Date();

    todayDate.textContent = today.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}


// =====================================
// 5B. TOASTS AND CONFIRM DIALOG
// =====================================

const toastContainer = document.getElementById("toastContainer");
const confirmModal = document.getElementById("confirmModal");
const modalTitle = document.getElementById("modalTitle");
const modalText = document.getElementById("modalText");
const modalCancel = document.getElementById("modalCancel");
const modalConfirm = document.getElementById("modalConfirm");

// Small message that appears and disappears by itself
function showToast(message, type = "success") {
    const toast = document.createElement("div");
    toast.className = "toast " + type;
    toast.textContent = message;
    toastContainer.appendChild(toast);

    setTimeout(() => toast.classList.add("hide"), 3000);
    setTimeout(() => toast.remove(), 3300);
}

// Custom replacement for confirm(). Returns a Promise: true or false.
function showConfirm(message, title = "Delete task?", confirmText = "Delete") {
    return new Promise(resolve => {
        modalTitle.textContent = title;
        modalText.textContent = message;
        modalConfirm.textContent = confirmText;
        confirmModal.hidden = false;
        modalCancel.focus();

        function close(result) {
            confirmModal.hidden = true;
            modalConfirm.removeEventListener("click", onConfirm);
            modalCancel.removeEventListener("click", onCancel);
            confirmModal.removeEventListener("click", onOverlay);
            document.removeEventListener("keydown", onKey);
            resolve(result);
        }

        function onConfirm() { close(true); }
        function onCancel() { close(false); }
        function onOverlay(event) { if (event.target === confirmModal) close(false); }
        function onKey(event) { if (event.key === "Escape") close(false); }

        modalConfirm.addEventListener("click", onConfirm);
        modalCancel.addEventListener("click", onCancel);
        confirmModal.addEventListener("click", onOverlay);
        document.addEventListener("keydown", onKey);
    });
}


// =====================================
// 6. ADD NEW TASK
// =====================================


function addTask(event) {
    event.preventDefault();

    const title = taskTitle.value.trim();

    if (title === "") {
        showToast("Please enter a task name.", "error");
        return;
    }

    const selectedDate = dueDate.value;
    const editingTask = tasks.find(item => item.id === editingTaskId);

    if (selectedDate) {
        const [year, month, day] = selectedDate.split("-").map(Number);

        const deadline = new Date(year, month - 1, day);

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const dateUnchanged = editingTask && editingTask.dueDate === selectedDate;

        if (deadline < today && !dateUnchanged) {
            showToast("Please select today or a future date.", "error");
            return;
        }
    }

    // EDIT MODE: update the existing task and stop
    if (editingTask) {
        editingTask.title = title;
        editingTask.category = category.value;
        editingTask.priority = priority.value;
        editingTask.dueDate = selectedDate;

        saveTasks();
        stopEditing();
        renderTasks();
        showToast("Task updated.");
        return;
    }

    // Create a unique task ID
    const taskId = (crypto.randomUUID)
        ? crypto.randomUUID()
        : Date.now().toString() + Math.random().toString(36).slice(2);

    // Create a new task object
    const newTask = {
        id: taskId,
        title: title,
        category: category.value,
        priority: priority.value,
        dueDate: selectedDate,
        completed: false,
        subtasks: [],
        createdAt: new Date().toISOString()
    };

    // Add task to array
    tasks.push(newTask);
    lastAddedId = taskId;

    // Save tasks
    saveTasks();

    // Reset filters to show the newly added task
    currentFilter = "all";
    categoryFilter.value = "all";

    // Reset form
    taskForm.reset();

    category.value = "College";
    priority.value = "Medium";

    // Update dashboard
    renderTasks();

    showToast("Task added successfully.");
}


// =====================================
// 6B. EDIT TASKS
// =====================================

function startEditing(taskId) {
    const task = tasks.find(item => item.id === taskId);

    if (!task) {
        return;
    }

    editingTaskId = taskId;

    taskTitle.value = task.title;
    category.value = task.category;
    priority.value = task.priority;
    dueDate.value = task.dueDate;

    formTitle.textContent = "Edit Task";
    submitButton.textContent = "Save Changes";
    cancelEditButton.hidden = false;
    taskFormSection.classList.add("editing");

    taskFormSection.scrollIntoView({ behavior: "smooth", block: "center" });
    taskTitle.focus({ preventScroll: true });
}

function stopEditing() {
    editingTaskId = null;

    taskForm.reset();
    category.value = "College";
    priority.value = "Medium";

    formTitle.textContent = "Add a New Task";
    submitButton.textContent = "+ Add Task";
    cancelEditButton.hidden = true;
    taskFormSection.classList.remove("editing");
}


// =====================================
// 7. SAFE HTML TEXT
// =====================================

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[character];
    });
}


// =====================================
// 8. FORMAT DUE DATE
// =====================================

function formatDate(dateString) {
    if (!dateString) {
        return "No deadline";
    }

    const [year, month, day] = dateString.split("-").map(Number);

    const date = new Date(year, month - 1, day);

    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}


// =====================================
// 9. DISPLAY TASKS
// =====================================

// Returns "overdue", "today" or "" for a task
function getDueStatus(task) {
    if (task.completed || !task.dueDate) {
        return "";
    }

    const [year, month, day] = task.dueDate.split("-").map(Number);
    const deadline = new Date(year, month - 1, day);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (deadline < today) return "overdue";
    if (deadline.getTime() === today.getTime()) return "today";
    return "";
}

function displayTasks(filteredTasks) {

    taskList.innerHTML = "";

    if (filteredTasks.length === 0) {
        const hasTasks = tasks.length > 0;

        taskList.innerHTML = `
            <div class="empty-message">
                <div class="empty-icon">${hasTasks ? "🔍" : "📝"}</div>
                <h3>${hasTasks ? "No matching tasks" : "No tasks yet"}</h3>
                <p>${hasTasks
                    ? "Try a different search or filter."
                    : "Add your first task above to get started."}</p>
            </div>
        `;
        return;
    }

    filteredTasks.forEach(task => {

        const taskElement = document.createElement("div");

        const dueStatus = getDueStatus(task);

        taskElement.className = "task-item"
            + (task.completed ? " completed" : "")
            + (dueStatus ? " " + dueStatus : "");
        taskElement.classList.add("category-" + task.category.toLowerCase());

        if (task.id === lastAddedId) {
            taskElement.classList.add("enter");
        }

        const dueBadge = dueStatus === "overdue"
            ? '<span class="due-badge overdue">Overdue</span>'
            : dueStatus === "today"
                ? '<span class="due-badge today">Due today</span>'
                : "";

        const subtasks = task.subtasks || [];
        const completedSubtasks = subtasks.filter(subtask => subtask.completed).length;
        const subtaskProgress = subtasks.length
            ? Math.round((completedSubtasks / subtasks.length) * 100)
            : 0;
        const subtasksMarkup = subtasks.map(subtask => `
            <li class="subtask-item${subtask.completed ? " completed" : ""}">
                <label><input type="checkbox" data-action="toggle-subtask" data-id="${escapeHTML(task.id)}" data-subtask-id="${escapeHTML(subtask.id)}" ${subtask.completed ? "checked" : ""} aria-label="Complete subtask ${escapeHTML(subtask.title)}"> <span>${escapeHTML(subtask.title)}</span></label>
                <button type="button" class="subtask-delete" data-action="delete-subtask" data-id="${escapeHTML(task.id)}" data-subtask-id="${escapeHTML(subtask.id)}" aria-label="Remove subtask ${escapeHTML(subtask.title)}">×</button>
            </li>`).join("");

        taskElement.innerHTML = `
            <div class="task-info">

                <input
                    type="checkbox"
                    class="task-checkbox"
                    data-action="toggle"
                    data-id="${escapeHTML(task.id)}"
                    ${task.completed ? "checked" : ""}
                    aria-label="Mark ${escapeHTML(task.title)} as completed"
                >

                <div class="task-details">
                    <h3>${escapeHTML(task.title)}</h3>

                    <p>
                        Due: ${escapeHTML(formatDate(task.dueDate))} ${dueBadge}
                    </p>
                </div>

            </div>

            <div class="task-meta">

                <span class="tag">
                    ${escapeHTML(task.category)}
                </span>

                <span class="priority ${task.priority}">
                    ${escapeHTML(task.priority)}
                </span>

                <button

                    class="edit-button"

                    data-action="edit"

                    data-id="${escapeHTML(task.id)}"

                    aria-label="Edit ${escapeHTML(task.title)}"

                >

                    Edit

                </button>


                <button
                    class="delete-button"
                    data-action="delete"
                    data-id="${escapeHTML(task.id)}"
                    aria-label="Delete ${escapeHTML(task.title)}"
                >
                    Delete
                </button>

            </div>

            <div class="subtasks-panel">
                <details open>
                    <summary>Subtasks: ${completedSubtasks}/${subtasks.length} (${subtaskProgress}%)</summary>
                    <div class="subtask-progress" role="progressbar" aria-label="Subtask progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${subtaskProgress}"><span style="width: ${subtaskProgress}%"></span></div>
                    <ul class="subtask-list">${subtasksMarkup}</ul>
                    <div class="subtask-add-row">
                        <input type="text" maxlength="100" placeholder="Add a subtask..." aria-label="New subtask for ${escapeHTML(task.title)}" data-subtask-input="${escapeHTML(task.id)}">
                        <button type="button" class="subtask-add" data-action="add-subtask" data-id="${escapeHTML(task.id)}">Add</button>
                    </div>
                </details>
            </div>
        `;

        taskList.appendChild(taskElement);
    });
}


// =====================================
// 10. FILTER AND SEARCH TASKS
// =====================================

// Returns a sorted copy of the list (the original array is not changed)
function sortTasks(list) {
    const sorted = [...list];
    const priorityOrder = { High: 0, Medium: 1, Low: 2 };

    switch (sortSelect.value) {
        case "oldest":
            sorted.sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || ""));
            break;

        case "due":
            sorted.sort((a, b) => {
                if (!a.dueDate && !b.dueDate) return 0;
                if (!a.dueDate) return 1;      // no deadline goes last
                if (!b.dueDate) return -1;
                return a.dueDate.localeCompare(b.dueDate);
            });
            break;

        case "priority":
            sorted.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
            break;

        default: // newest
            sorted.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
    }

    return sorted;
}

function filterTasks() {

    const searchText = searchInput.value.toLowerCase().trim();

    const selectedCategory = categoryFilter.value;

    let filteredTasks = tasks.filter(task => {

        const matchesSearch = task.title
            .toLowerCase()
            .includes(searchText);

        const matchesCategory =
            selectedCategory === "all" ||
            task.category === selectedCategory;

        let matchesStatus = true;

        if (currentFilter === "pending") {
            matchesStatus = !task.completed;
        }

        if (currentFilter === "completed") {
            matchesStatus = task.completed;
        }

        return (
            matchesSearch &&
            matchesCategory &&
            matchesStatus
        );
    });

    displayTasks(sortTasks(filteredTasks));
    lastAddedId = null;
}


// =====================================
// 11. UPDATE DASHBOARD STATISTICS
// =====================================


function getLocalDateKey(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function recordCompletionDay() {
    try {
        const saved = JSON.parse(localStorage.getItem(COMPLETION_DAYS_KEY) || "[]");
        const days = Array.isArray(saved) ? saved.filter(day => /^\d{4}-\d{2}-\d{2}$/.test(day)) : [];
        const today = getLocalDateKey();
        if (!days.includes(today)) days.push(today);
        localStorage.setItem(COMPLETION_DAYS_KEY, JSON.stringify(days));
    } catch (error) {
        console.error("Unable to save completion streak:", error);
    }
}

function getCurrentStreak() {
    try {
        const saved = JSON.parse(localStorage.getItem(COMPLETION_DAYS_KEY) || "[]");
        const days = new Set(Array.isArray(saved) ? saved : []);
        const today = new Date();
        const todayKey = getLocalDateKey(today);
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        let cursor = days.has(todayKey) ? today : yesterday;
        if (!days.has(getLocalDateKey(cursor))) return 0;

        let streak = 0;
        while (days.has(getLocalDateKey(cursor))) {
            streak++;
            cursor.setDate(cursor.getDate() - 1);
        }
        return streak;
    } catch (error) {
        console.error("Unable to read completion streak:", error);
        return 0;
    }
}

function updateStatistics() {

    // First calculate statistics
    const total = tasks.length;

    const completed = tasks.filter(task =>
        task.completed
    ).length;

    const pending = total - completed;

    const percentage = total === 0
        ? 0
        : Math.round((completed / total) * 100);

    // Update dashboard statistics
    totalTasks.textContent = total;
    completedTasks.textContent = completed;
    pendingTasks.textContent = pending;
    progress.textContent = percentage + "%";
    const streak = getCurrentStreak();
    document.getElementById("streakCount").textContent = streak;
    document.getElementById("streakLabel").textContent = streak === 1 ? "day in a row" : "days in a row";
    document.getElementById("progressFill").style.width = percentage + "%";

    // Update sidebar counters
    document.getElementById("allCount").textContent = total;
    document.getElementById("pendingCount").textContent = pending;
    document.getElementById("completedCount").textContent = completed;

    // Overdue count and data-tool buttons
    const overdue = tasks.filter(task => getDueStatus(task) === "overdue").length;
    overdueTasks.textContent = overdue;
    overdueTasks.classList.toggle("has-overdue", overdue > 0);

    exportButton.disabled = total === 0;
    clearCompletedButton.disabled = completed === 0;
}



// =====================================
// 12. TASK ACTIONS
// =====================================

function toggleTask(taskId, isCompleted) {
    const task = tasks.find(item => item.id === taskId);

    if (!task) {
        return;
    }

    const newlyCompleted = !task.completed && isCompleted;
    task.completed = isCompleted;
    (task.subtasks || []).forEach(subtask => { subtask.completed = isCompleted; });
    if (newlyCompleted) recordCompletionDay();
    saveTasks();
    renderTasks();
}

async function deleteTask(taskId) {
    const task = tasks.find(item => item.id === taskId);

    if (!task) {
        return;
    }

    const confirmed = await showConfirm(
        'Delete "' + task.title + '"? This cannot be undone.'
    );

    if (!confirmed) {
        return;
    }

    tasks = tasks.filter(item => item.id !== taskId);

    if (editingTaskId === taskId) {
        stopEditing();
    }
    saveTasks();
    renderTasks();
    showToast("Task deleted.");
}

// Checkbox changes -> toggle only
function handleTaskListChange(event) {
    const target = event.target;

    if (target.dataset.action === "toggle") {
        toggleTask(target.dataset.id, target.checked);
    }

    if (target.dataset.action === "toggle-subtask") {
        const task = tasks.find(item => item.id === target.dataset.id);
        const subtask = task && (task.subtasks || []).find(item => item.id === target.dataset.subtaskId);
        if (subtask) {
            const wasCompleted = task.completed;
            subtask.completed = target.checked;
            if (task.subtasks.length > 0) {
                task.completed = task.subtasks.every(item => item.completed);
            }
            if (!wasCompleted && task.completed) recordCompletionDay();
            saveTasks();
            renderTasks();
        }
    }
}

// Button clicks -> delete only
function handleTaskListClick(event) {
    const button = event.target.closest("[data-action]");

    if (!button) {
        return;
    }

    if (button.dataset.action === "delete") {
        deleteTask(button.dataset.id);
    }

    if (button.dataset.action === "edit") {
        startEditing(button.dataset.id);
    }

    if (button.dataset.action === "add-subtask") {
        addSubtask(button.dataset.id);
    }

    if (button.dataset.action === "delete-subtask") {
        const task = tasks.find(item => item.id === button.dataset.id);
        if (task) {
            task.subtasks = (task.subtasks || []).filter(item => item.id !== button.dataset.subtaskId);
            if (task.subtasks.length > 0) task.completed = task.subtasks.every(item => item.completed);
            saveTasks();
            renderTasks();
        }
    }
}

function addSubtask(taskId) {
    const input = taskList.querySelector(`[data-subtask-input="${CSS.escape(taskId)}"]`);
    if (!input) return;

    const title = input.value.trim();
    if (!title) { input.focus(); return; }

    const task = tasks.find(item => item.id === taskId);
    if (!task) return;

    task.subtasks = task.subtasks || [];
    task.subtasks.push({
        id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString() + Math.random().toString(36).slice(2),
        title,
        completed: false
    });
    task.completed = false;
    saveTasks();
    renderTasks();
    showToast("Subtask added.");
}

taskList.addEventListener("keydown", event => {
    if (event.key === "Enter" && event.target.matches("[data-subtask-input]")) {
        event.preventDefault();
        addSubtask(event.target.dataset.subtaskInput);
    }
});


// =====================================
// 12B. DATA TOOLS: CLEAR, EXPORT, IMPORT
// =====================================

async function clearCompleted() {
    const count = tasks.filter(task => task.completed).length;

    if (count === 0) {
        return;
    }

    const confirmed = await showConfirm(
        "Delete " + count + " completed task" + (count === 1 ? "" : "s") + "? This cannot be undone.",
        "Clear completed?",
        "Clear"
    );

    if (!confirmed) {
        return;
    }

    tasks = tasks.filter(task => !task.completed);

    if (editingTaskId && !tasks.some(task => task.id === editingTaskId)) {
        stopEditing();
    }

    saveTasks();
    renderTasks();
    showToast("Completed tasks cleared.");
}

// Download all tasks as a JSON backup file
function exportTasks() {
    const backup = {
        app: "TaskFlow",
        version: 1,
        exportedAt: new Date().toISOString(),
        tasks: tasks
    };

    const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: "application/json"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "taskflow-backup-" + new Date().toLocaleDateString("en-CA") + ".json";

    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    showToast("Exported " + tasks.length + " tasks.");
}

// Read a backup file and ADD its tasks (existing tasks are never overwritten)
async function importTasks(event) {
    const file = event.target.files[0];

    event.target.value = ""; // lets you choose the same file again later

    if (!file) {
        return;
    }

    try {
        const data = JSON.parse(await file.text());
        const list = Array.isArray(data) ? data : data.tasks;

        if (!Array.isArray(list)) {
            throw new Error("No task list found in file");
        }

        const knownIds = new Set(tasks.map(task => task.id));
        let added = 0;
        let skipped = 0;

        list.forEach(item => {
            if (!isValidTask(item) || knownIds.has(item.id)) {
                skipped++;
                return;
            }

            tasks.push({
                id: item.id,
                title: item.title.trim(),
                category: item.category,
                priority: item.priority,
                dueDate: item.dueDate,
                completed: item.completed,
                subtasks: item.subtasks || [],
                createdAt: typeof item.createdAt === "string"
                    ? item.createdAt
                    : new Date().toISOString()
            });

            knownIds.add(item.id);
            added++;
        });

        saveTasks();
        renderTasks();

        showToast(
            "Imported " + added + " task" + (added === 1 ? "" : "s") +
            (skipped ? " (" + skipped + " skipped)." : "."),
            added > 0 ? "success" : "error"
        );

    } catch (error) {
        console.error("Import failed:", error);
        showToast("Could not read that file. Choose a TaskFlow backup (.json).", "error");
    }
}


// =====================================
// 13. SIDEBAR NAVIGATION
// =====================================

const categoryButtons = document.querySelectorAll(".category-nav");

// Highlight the sidebar buttons that match the current filters
function syncSidebar() {
    navigationButtons.forEach(button => {
        button.classList.toggle("active", button.dataset.filter === currentFilter);
    });

    categoryButtons.forEach(button => {
        button.classList.toggle("active", button.dataset.categoryNav === categoryFilter.value);
    });
}

// Status buttons (All / Pending / Completed): keep the category filter
navigationButtons.forEach(button => {
    button.addEventListener("click", () => {
        currentFilter = button.dataset.filter;
        renderTasks();
    });
});

// Category buttons: click again to clear the category
categoryButtons.forEach(button => {
    button.addEventListener("click", () => {
        const selected = button.dataset.categoryNav;

        categoryFilter.value =
            categoryFilter.value === selected ? "all" : selected;

        renderTasks();
    });
});


// =====================================
// 13B. MOBILE MENU (DRAWER)
// =====================================

const sidebar = document.getElementById("sidebar");
const menuToggle = document.getElementById("menuToggle");
const sidebarBackdrop = document.getElementById("sidebarBackdrop");
const desktopQuery = window.matchMedia("(min-width: 769px)");

function setSidebarOpen(isOpen) {
    sidebar.classList.toggle("open", isOpen);
    sidebarBackdrop.hidden = !isOpen;
    document.body.classList.toggle("no-scroll", isOpen);

    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
}

menuToggle.addEventListener("click", () => {
    const willOpen = !sidebar.classList.contains("open");

    setSidebarOpen(willOpen);

    if (willOpen) {
        sidebar.querySelector(".nav-item").focus();
    }
});

sidebarBackdrop.addEventListener("click", () => setSidebarOpen(false));

document.addEventListener("keydown", event => {
    if (event.key === "Escape" && sidebar.classList.contains("open")) {
        setSidebarOpen(false);
        menuToggle.focus();
    }
});

// After choosing a filter on a phone: close the menu and jump to the task list
sidebar.querySelectorAll(".nav-item").forEach(button => {
    button.addEventListener("click", () => {
        setSidebarOpen(false);

        if (!desktopQuery.matches) {
            document.querySelector(".task-list-section")
                .scrollIntoView({ behavior: "smooth" });
        }
    });
});

// Growing the window to desktop size resets the drawer
desktopQuery.addEventListener("change", event => {
    if (event.matches) {
        setSidebarOpen(false);
    }
});


// =====================================
// 14. RENDER COMPLETE APPLICATION
// =====================================

function renderTasks() {

    updateStatistics();

    filterTasks();

    syncSidebar();
}


// =====================================
// 15. EVENT LISTENERS
// =====================================

taskForm.addEventListener("submit", addTask);

searchInput.addEventListener("input", renderTasks);

categoryFilter.addEventListener("change", renderTasks);

sortSelect.addEventListener("change", renderTasks);

cancelEditButton.addEventListener("click", stopEditing);

clearCompletedButton.addEventListener("click", clearCompleted);

exportButton.addEventListener("click", exportTasks);

importButton.addEventListener("click", () => importInput.click());

importInput.addEventListener("change", importTasks);

taskList.addEventListener("change", handleTaskListChange);

taskList.addEventListener("click", handleTaskListClick);

const cursorLight = document.createElement("div");
cursorLight.className = "cursor-light";
cursorLight.setAttribute("aria-hidden", "true");
document.body.appendChild(cursorLight);

document.addEventListener("pointermove", event => {
    if (event.pointerType === "touch" || document.documentElement.getAttribute("data-theme") !== "dark") {
        cursorLight.classList.remove("active");
        return;
    }

    if (document.querySelector(".modal-overlay:not([hidden])")) {
        cursorLight.classList.remove("active");
        return;
    }

    const target = event.target instanceof Element
        ? event.target.closest(".main-content, .stat-card, .task-item, button, input, select, .date-display, .sidebar, .mobile-header, .task-form-section, .task-list-section, .section-heading, .task-toolbar, .sidebar-note")
        : null;

    if (!target) {
        cursorLight.classList.remove("active");
        return;
    }

    cursorLight.style.left = event.clientX + "px";
    cursorLight.style.top = event.clientY + "px";
    cursorLight.classList.add("active");
});

document.addEventListener("pointerleave", () => cursorLight.classList.remove("active"));

// =====================================
// 15B. DARK MODE
// =====================================

const THEME_KEY = "taskflowTheme";

function applyTheme(theme, shouldSave) {
    document.documentElement.setAttribute("data-theme", theme);

    themeToggle.textContent = theme === "dark" ? "☀️" : "🌙";
    themeToggle.setAttribute(
        "aria-label",
        theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
    );

    if (shouldSave) {
        try {
            localStorage.setItem(THEME_KEY, theme);
        } catch (error) {
            console.error("Unable to save theme:", error);
        }
    }
}

function toggleTheme() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    applyTheme(isDark ? "light" : "dark", true);
}

function initTheme() {
    // The small script in <head> already chose the theme; sync the button to it
    applyTheme(document.documentElement.getAttribute("data-theme") || "light", false);
    themeToggle.addEventListener("click", toggleTheme);
}


// =====================================
// 16. INITIALIZE APPLICATION
// =====================================

loadTasks();

initTheme();

displayDate();

renderTasks();
