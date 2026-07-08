// Expense & Budget Visualizer — Main Script

// === CONSTANTS ===

const CATEGORIES = ['Food', 'Transport', 'Fun'];

const STORAGE_KEYS = {
  transactions: 'ebv_transactions',
  limit: 'ebv_spending_limit',
  theme: 'ebv_theme',
};

const SORT_OPTIONS = {
  DEFAULT: 'default',
  AMOUNT_ASC: 'amount-asc',
  AMOUNT_DESC: 'amount-desc',
  CATEGORY_AZ: 'category-az',
};

const MAX_NAME_LENGTH = 100;
const MAX_LIMIT = 999_999_999.99;

const CHART_COLORS = {
  Food: '#FF6384',
  Transport: '#36A2EB',
  Fun: '#FFCE56',
};

/** Maps category name → CSS class suffix for badge colouring */
const CATEGORY_CLASS = {
  Food: 'cat-food',
  Transport: 'cat-transport',
  Fun: 'cat-fun',
};

// === STATE ===

let state = {
  transactions: [],
  spendingLimit: null,
  theme: 'light',
  sortOrder: 'default',
};

let storageAvailable   = true;
let storageWarningShown = false;
let chartInstance      = null;

/** ID of the transaction currently being edited, or null when adding */
let editingId = null;

/** Current value of the search input (not persisted) */
let searchQuery = '';

/** Whether the monthly summary panel is open */
let monthlySummaryOpen = false;

// === STORAGE ===

/**
 * Loads persisted state from localStorage.
 * Returns { transactions, spendingLimit, theme } with safe defaults on any error.
 */
function loadState() {
  const defaults = { transactions: [], spendingLimit: null, theme: 'light' };

  try {
    localStorage.getItem(STORAGE_KEYS.transactions);
  } catch (err) {
    if (err.name === 'SecurityError') {
      storageAvailable = false;
      showStorageWarning();
      return { ...defaults };
    }
  }

  const result = { ...defaults };

  // Load transactions
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.transactions);
    if (raw !== null) {
      result.transactions = JSON.parse(raw);
      if (!Array.isArray(result.transactions)) {
        result.transactions = [];
        showStorageWarning();
      }
    }
  } catch (err) {
    result.transactions = [];
    showStorageWarning();
  }

  // Load spending limit
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.limit);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      result.spendingLimit = typeof parsed === 'number' && isFinite(parsed) ? parsed : null;
      if (result.spendingLimit === null) showStorageWarning();
    }
  } catch (err) {
    result.spendingLimit = null;
    showStorageWarning();
  }

  // Load theme
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.theme);
    if (raw === 'dark' || raw === 'light') {
      result.theme = raw;
    } else if (raw !== null) {
      result.theme = 'light';
    }
  } catch (err) {
    result.theme = 'light';
  }

  return result;
}

function saveTransactions(arr) {
  if (!storageAvailable) return;
  try {
    localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(arr));
  } catch (err) {
    showStorageWarning();
  }
}

function saveLimit(value) {
  if (!storageAvailable) return;
  try {
    if (value === null) {
      localStorage.removeItem(STORAGE_KEYS.limit);
    } else {
      localStorage.setItem(STORAGE_KEYS.limit, JSON.stringify(value));
    }
  } catch (err) {
    showStorageWarning();
  }
}

function saveTheme(value) {
  if (!storageAvailable) return;
  try {
    localStorage.setItem(STORAGE_KEYS.theme, value);
  } catch (err) {
    showStorageWarning();
  }
}

// === VALIDATION ===

function validateTransaction({ name, amount, category }) {
  const errors = {};

  const trimmedName = typeof name === 'string' ? name.trim() : '';
  if (trimmedName.length === 0) {
    errors.name = 'Item name is required.';
  } else if (trimmedName.length > MAX_NAME_LENGTH) {
    errors.name = `Item name must be ${MAX_NAME_LENGTH} characters or fewer.`;
  }

  const parsedAmount = parseFloat(amount);
  if (amount === '' || amount === null || amount === undefined) {
    errors.amount = 'Amount is required.';
  } else if (!isFinite(parsedAmount) || isNaN(parsedAmount)) {
    errors.amount = 'Amount must be a valid number.';
  } else if (parsedAmount <= 0) {
    errors.amount = 'Amount must be greater than zero.';
  }

  if (!CATEGORIES.includes(category)) {
    errors.category = 'Please select a valid category.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

function validateLimit(rawValue) {
  if (rawValue === '' || rawValue === null || rawValue === undefined) {
    return { valid: true, value: null, error: null };
  }

  const parsed = parseFloat(rawValue);

  if (!isFinite(parsed) || isNaN(parsed)) {
    return { valid: false, value: null, error: 'Spending limit must be a valid number.' };
  }
  if (parsed < 0.01) {
    return { valid: false, value: null, error: 'Spending limit must be at least 0.01.' };
  }
  if (parsed > MAX_LIMIT) {
    return { valid: false, value: null, error: `Spending limit cannot exceed ${MAX_LIMIT.toLocaleString()}.` };
  }

  return { valid: true, value: parsed, error: null };
}

// === SORT ===

function getSortedTransactions(transactions, sortOrder) {
  const copy = [...transactions];

  switch (sortOrder) {
    case SORT_OPTIONS.AMOUNT_ASC:
      return copy.sort((a, b) => a.amount - b.amount || b.timestamp - a.timestamp);
    case SORT_OPTIONS.AMOUNT_DESC:
      return copy.sort((a, b) => b.amount - a.amount || b.timestamp - a.timestamp);
    case SORT_OPTIONS.CATEGORY_AZ:
      return copy.sort((a, b) => a.category.localeCompare(b.category));
    default:
      return copy.sort((a, b) => b.timestamp - a.timestamp);
  }
}

// === UTILITIES ===

function calcTotal(transactions) {
  return transactions.reduce((sum, t) => sum + t.amount, 0);
}

/**
 * Escapes a string for safe insertion into HTML content/attributes.
 */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Returns the CSS class suffix for a category badge.
 */
function categoryClass(cat) {
  return CATEGORY_CLASS[cat] || 'cat-default';
}

// === CHART ===

function getCategoryTotals(transactions) {
  const totals = { Food: 0, Transport: 0, Fun: 0 };
  for (const t of transactions) {
    if (Object.prototype.hasOwnProperty.call(totals, t.category)) {
      totals[t.category] += t.amount;
    }
  }
  return totals;
}

function buildChartData(categoryTotals) {
  const active = CATEGORIES.filter((c) => categoryTotals[c] > 0);
  return {
    labels: active,
    datasets: [{
      data: active.map((c) => categoryTotals[c]),
      backgroundColor: active.map((c) => CHART_COLORS[c]),
    }],
  };
}

function initChart(ctx, categoryTotals) {
  if (!window.Chart) {
    console.warn('Chart.js is not available. Pie chart will not be rendered.');
    return null;
  }
  return new Chart(ctx, {
    type: 'pie',
    data: buildChartData(categoryTotals),
    options: {
      responsive: true,
      plugins: { legend: { position: 'bottom' } },
    },
  });
}

function updateChart(chart, categoryTotals) {
  if (chart === null) return;
  chart.data = buildChartData(categoryTotals);
  chart.update();
}

// === RENDER ===

/**
 * Renders the transaction list with search filtering applied on top of sort order.
 * Does NOT mutate state.transactions.
 */
function renderTransactionList(transactions, sortOrder) {
  const list     = document.getElementById('transaction-list');
  const emptyMsg = document.getElementById('list-empty-msg');
  const noResult = document.getElementById('no-results-msg');

  // Always hide both messages first, then decide which to show
  emptyMsg.style.display = 'none';
  noResult.style.display = 'none';

  if (transactions.length === 0) {
    emptyMsg.style.display = 'block';
    list.innerHTML = '';
    return;
  }

  // Filter by search query (display only — does not mutate state)
  const query = searchQuery.trim().toLowerCase();
  const filtered = query
    ? transactions.filter((t) => t.name.toLowerCase().includes(query))
    : transactions;

  if (filtered.length === 0) {
    noResult.style.display = 'block';
    list.innerHTML = '';
    return;
  }

  const sorted = getSortedTransactions(filtered, sortOrder);

  list.innerHTML = sorted.map((t) => {
    const catClass = categoryClass(t.category);
    return `<li data-category="${escapeHtml(t.category)}">
  <div class="transaction-info">
    <span class="transaction-name">${escapeHtml(t.name)}</span>
    <div class="transaction-meta">
      <span class="category-badge ${catClass}">${escapeHtml(t.category)}</span>
      <span>$${t.amount.toFixed(2)}</span>
    </div>
  </div>
  <div class="item-actions">
    <button class="edit-btn"   data-id="${escapeHtml(t.id)}" aria-label="Edit ${escapeHtml(t.name)}">Edit</button>
    <button class="delete-btn" data-id="${escapeHtml(t.id)}" aria-label="Delete ${escapeHtml(t.name)}">Delete</button>
  </div>
</li>`;
  }).join('');

  // Animate only the first item when a new one was just added
  // (called from handleFormSubmit with animateFirst flag)
  if (renderTransactionList._animateFirst) {
    renderTransactionList._animateFirst = false;
    const firstItem = list.querySelector('li');
    if (firstItem) {
      firstItem.classList.add('item-enter');
      firstItem.addEventListener('animationend', () => firstItem.classList.remove('item-enter'), { once: true });
    }
  }
}
renderTransactionList._animateFirst = false;

function renderBalance(transactions) {
  const total = calcTotal(transactions);
  document.getElementById('total-balance').textContent = `$${total.toFixed(2)}`;
}

function renderWarning(transactions, spendingLimit) {
  const balanceEl = document.getElementById('total-balance');
  if (spendingLimit !== null && calcTotal(transactions) > spendingLimit) {
    balanceEl.classList.add('balance--warning');
  } else {
    balanceEl.classList.remove('balance--warning');
  }
}

function renderTheme(theme) {
  if (theme === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
  const btn = document.getElementById('theme-toggle');
  btn.textContent = theme === 'dark' ? '☀️' : '🌙';
}

function renderChart(transactions) {
  const canvas   = document.getElementById('pie-chart');
  const emptyMsg = document.getElementById('chart-empty-msg');
  const categoryTotals = getCategoryTotals(transactions);

  if (transactions.length === 0) {
    canvas.style.display = 'none';
    emptyMsg.style.display = 'block';
    if (chartInstance) updateChart(chartInstance, categoryTotals);
    return;
  }

  canvas.style.display = 'block';
  emptyMsg.style.display = 'none';

  if (chartInstance) {
    updateChart(chartInstance, categoryTotals);
  } else {
    const ctx = canvas.getContext('2d');
    chartInstance = initChart(ctx, categoryTotals);
  }
}

/**
 * Renders the monthly summary list derived from state.transactions.
 */
function renderMonthlySummary(transactions) {
  const list = document.getElementById('monthly-summary-list');
  if (!list) return;

  if (transactions.length === 0) {
    list.innerHTML = '<li style="color:var(--text-muted);text-align:center;padding:0.5rem 0;">No transactions yet</li>';
    return;
  }

  // Group totals by "YYYY-MM" key
  const map = {};
  for (const t of transactions) {
    const d = new Date(t.timestamp);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    map[key] = (map[key] || 0) + t.amount;
  }

  // Sort descending (most recent month first)
  const keys = Object.keys(map).sort((a, b) => b.localeCompare(a));

  list.innerHTML = keys.map((key) => {
    const [year, month] = key.split('-');
    const label = new Date(Number(year), Number(month) - 1, 1)
      .toLocaleDateString(undefined, { year: 'numeric', month: 'long' });
    return `<li>
  <span class="monthly-label">${escapeHtml(label)}</span>
  <span class="monthly-amount">$${map[key].toFixed(2)}</span>
</li>`;
  }).join('');
}

function showStorageWarning() {
  if (storageWarningShown) return;
  const banner = document.getElementById('storage-warning');
  if (!banner) return;
  banner.textContent = '⚠️ Storage unavailable. Your data will not be saved between sessions.';
  banner.style.display = 'block';
  storageWarningShown = true;
}

// === EDIT MODE HELPERS ===

/**
 * Enters edit mode: pre-fills the form and updates button states.
 */
function enterEditMode(transaction) {
  editingId = transaction.id;

  document.getElementById('name-input').value     = transaction.name;
  document.getElementById('amount-input').value   = transaction.amount;
  document.getElementById('category-select').value = transaction.category;

  document.getElementById('submit-btn').textContent       = 'Update Transaction';
  document.getElementById('cancel-edit-btn').style.display = 'inline-flex';

  // Scroll to form
  document.getElementById('form-section').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/**
 * Exits edit mode: resets the form and button states.
 */
function exitEditMode() {
  editingId = null;

  document.getElementById('transaction-form').reset();
  document.getElementById('name-error').textContent     = '';
  document.getElementById('amount-error').textContent   = '';
  document.getElementById('category-error').textContent = '';

  document.getElementById('submit-btn').textContent       = 'Add Transaction';
  document.getElementById('cancel-edit-btn').style.display = 'none';
}

// === RENDER ALL (convenience) ===

function renderAll() {
  renderTransactionList(state.transactions, state.sortOrder);
  renderBalance(state.transactions);
  renderWarning(state.transactions, state.spendingLimit);
  renderChart(state.transactions);
  renderMonthlySummary(state.transactions);
}

// === EVENT HANDLERS ===

function handleFormSubmit(event) {
  event.preventDefault();

  document.getElementById('name-error').textContent     = '';
  document.getElementById('amount-error').textContent   = '';
  document.getElementById('category-error').textContent = '';

  const name     = document.getElementById('name-input').value;
  const amount   = document.getElementById('amount-input').value;
  const category = document.getElementById('category-select').value;

  const { valid, errors } = validateTransaction({ name, amount, category });

  if (!valid) {
    if (errors.name)     document.getElementById('name-error').textContent     = errors.name;
    if (errors.amount)   document.getElementById('amount-error').textContent   = errors.amount;
    if (errors.category) document.getElementById('category-error').textContent = errors.category;
    return;
  }

  if (editingId !== null) {
    // ---- UPDATE existing transaction (feature #6) ----
    const idx = state.transactions.findIndex((t) => t.id === editingId);
    if (idx !== -1) {
      state.transactions[idx] = {
        ...state.transactions[idx],   // preserve id & timestamp
        name: name.trim(),
        amount: parseFloat(amount),
        category,
      };
    }
    saveTransactions(state.transactions);
    exitEditMode();
    renderAll();
  } else {
    // ---- ADD new transaction ----
    const transaction = {
      id: (typeof crypto !== 'undefined' && crypto.randomUUID)
        ? crypto.randomUUID()
        : Date.now().toString(),
      name: name.trim(),
      amount: parseFloat(amount),
      category,
      timestamp: Date.now(),
    };

    state.transactions.unshift(transaction);
    saveTransactions(state.transactions);

    // Signal renderTransactionList to animate the first item
    renderTransactionList._animateFirst = true;
    renderAll();

    event.target.reset();
  }
}

function handleListClick(event) {
  // ---- Delete (improvement #1 exit animation) ----
  const deleteBtn = event.target.closest('.delete-btn');
  if (deleteBtn) {
    const id = deleteBtn.dataset.id;
    const li = deleteBtn.closest('li');

    if (li) {
      // Play exit animation, then remove from state
      li.classList.add('item-exit');
      li.addEventListener('animationend', () => {
        state.transactions = state.transactions.filter((t) => t.id !== id);
        saveTransactions(state.transactions);

        // If we were editing this item, cancel edit mode
        if (editingId === id) exitEditMode();

        renderAll();
      }, { once: true });

      // Fallback in case animation events don't fire (e.g. reduced-motion)
      setTimeout(() => {
        if (state.transactions.some((t) => t.id === id)) {
          state.transactions = state.transactions.filter((t) => t.id !== id);
          saveTransactions(state.transactions);
          if (editingId === id) exitEditMode();
          renderAll();
        }
      }, 400);
    } else {
      // No li found — delete immediately
      state.transactions = state.transactions.filter((t) => t.id !== id);
      saveTransactions(state.transactions);
      if (editingId === id) exitEditMode();
      renderAll();
    }
    return;
  }

  // ---- Edit (feature #6) ----
  const editBtn = event.target.closest('.edit-btn');
  if (editBtn) {
    const id = editBtn.dataset.id;
    const transaction = state.transactions.find((t) => t.id === id);
    if (transaction) enterEditMode(transaction);
    return;
  }
}

function handleSortChange(event) {
  state.sortOrder = event.target.value;
  renderTransactionList(state.transactions, state.sortOrder);
}

function handleSearchInput(event) {
  searchQuery = event.target.value;
  renderTransactionList(state.transactions, state.sortOrder);
}

function handleSaveLimitClick() {
  const limitInput = document.getElementById('limit-input');
  const limitError = document.getElementById('limit-error');

  const result = validateLimit(limitInput.value);

  if (!result.valid) {
    limitError.textContent = result.error;
    return;
  }

  limitError.textContent = '';
  state.spendingLimit = result.value;
  saveLimit(result.value);
  renderBalance(state.transactions);
  renderWarning(state.transactions, state.spendingLimit);
}

function handleThemeToggle() {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  saveTheme(state.theme);
  renderTheme(state.theme);
}

function handleCancelEdit() {
  exitEditMode();
}

function handleMonthlyToggle() {
  monthlySummaryOpen = !monthlySummaryOpen;
  const content = document.getElementById('monthly-summary-content');
  const btn     = document.getElementById('monthly-toggle-btn');
  if (monthlySummaryOpen) {
    content.style.display = 'block';
    btn.textContent = 'Hide Monthly Summary';
    renderMonthlySummary(state.transactions);
  } else {
    content.style.display = 'none';
    btn.textContent = 'Show Monthly Summary';
  }
}

// === SKELETON ===

/**
 * Hides the skeleton overlay and reveals the real app content.
 */
function hideSkeleton() {
  const skeleton = document.getElementById('skeleton-overlay');
  const app      = document.getElementById('app-content');
  if (skeleton) skeleton.style.display = 'none';
  if (app)      app.style.display      = 'grid';
}

// === INIT ===

function init() {
  try {
    const loaded = loadState();
    state.transactions  = loaded.transactions;
    state.spendingLimit = loaded.spendingLimit;
    state.theme         = loaded.theme;

    // Apply theme immediately (skeleton also respects dark class via CSS vars)
    renderTheme(state.theme);

    // Wait at least 400 ms before showing real content (skeleton requirement)
    setTimeout(() => {
      hideSkeleton();

      renderTransactionList(state.transactions, state.sortOrder);
      renderBalance(state.transactions);
      renderWarning(state.transactions, state.spendingLimit);
      renderChart(state.transactions);
      renderMonthlySummary(state.transactions);

      if (state.spendingLimit !== null) {
        document.getElementById('limit-input').value = state.spendingLimit;
      }

      // Wire event listeners (done inside setTimeout so DOM is fully ready)
      document.getElementById('transaction-form')
        .addEventListener('submit', handleFormSubmit);
      document.getElementById('transaction-list')
        .addEventListener('click', handleListClick);
      document.getElementById('sort-control')
        .addEventListener('change', handleSortChange);
      document.getElementById('search-input')
        .addEventListener('input', handleSearchInput);
      document.getElementById('save-limit-btn')
        .addEventListener('click', handleSaveLimitClick);
      document.getElementById('theme-toggle')
        .addEventListener('click', handleThemeToggle);
      document.getElementById('cancel-edit-btn')
        .addEventListener('click', handleCancelEdit);
      document.getElementById('monthly-toggle-btn')
        .addEventListener('click', handleMonthlyToggle);

    }, 400);

  } catch (err) {
    console.error('App init failed:', err);
    hideSkeleton(); // always reveal content even on error
  }
}

document.addEventListener('DOMContentLoaded', init);
