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

// === STATE ===

let state = {
  transactions: [],
  spendingLimit: null,
  theme: 'light',
  sortOrder: 'default',
};

let storageAvailable = true;
let storageWarningShown = false;
let chartInstance = null;

// === STORAGE ===

/**
 * Loads persisted state from localStorage.
 * Returns { transactions, spendingLimit, theme } with safe defaults on any error.
 */
function loadState() {
  const defaults = { transactions: [], spendingLimit: null, theme: 'light' };

  // Check for SecurityError first by attempting a basic access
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
      if (result.spendingLimit === null && raw !== null) {
        showStorageWarning();
      }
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
      // Unrecognised value — fall back to default, no warning needed for theme
      result.theme = 'light';
    }
  } catch (err) {
    result.theme = 'light';
  }

  return result;
}

/**
 * Persists the transactions array to localStorage.
 */
function saveTransactions(arr) {
  if (!storageAvailable) return;
  try {
    localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(arr));
  } catch (err) {
    showStorageWarning();
  }
}

/**
 * Persists the spending limit to localStorage.
 * Passing null removes the key.
 */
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

/**
 * Persists the theme string to localStorage (stored as raw string, not JSON).
 */
function saveTheme(value) {
  if (!storageAvailable) return;
  try {
    localStorage.setItem(STORAGE_KEYS.theme, value);
  } catch (err) {
    showStorageWarning();
  }
}

// === VALIDATION ===

/**
 * Validates a transaction input object.
 * @param {{ name: string, amount: string|number, category: string }} fields
 * @returns {{ valid: boolean, errors: { name?: string, amount?: string, category?: string } }}
 */
function validateTransaction({ name, amount, category }) {
  const errors = {};

  // Validate name
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  if (trimmedName.length === 0) {
    errors.name = 'Item name is required.';
  } else if (trimmedName.length > MAX_NAME_LENGTH) {
    errors.name = `Item name must be ${MAX_NAME_LENGTH} characters or fewer.`;
  }

  // Validate amount
  const parsedAmount = parseFloat(amount);
  if (amount === '' || amount === null || amount === undefined) {
    errors.amount = 'Amount is required.';
  } else if (!isFinite(parsedAmount) || isNaN(parsedAmount)) {
    errors.amount = 'Amount must be a valid number.';
  } else if (parsedAmount <= 0) {
    errors.amount = 'Amount must be greater than zero.';
  }

  // Validate category
  if (!CATEGORIES.includes(category)) {
    errors.category = 'Please select a valid category.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Validates a raw spending limit value from a form input.
 * @param {string|number} rawValue
 * @returns {{ valid: boolean, value: number|null, error: string|null }}
 */
function validateLimit(rawValue) {
  // Empty / falsy → clear the limit (valid)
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

/**
 * Returns a sorted copy of transactions without mutating the original array.
 * @param {Object[]} transactions
 * @param {string} sortOrder
 * @returns {Object[]}
 */
function getSortedTransactions(transactions, sortOrder) {
  const copy = [...transactions];

  switch (sortOrder) {
    case SORT_OPTIONS.AMOUNT_ASC:
      return copy.sort((a, b) => a.amount - b.amount || b.timestamp - a.timestamp);

    case SORT_OPTIONS.AMOUNT_DESC:
      return copy.sort((a, b) => b.amount - a.amount || b.timestamp - a.timestamp);

    case SORT_OPTIONS.CATEGORY_AZ:
      return copy.sort((a, b) => a.category.localeCompare(b.category));

    default: // 'default' → newest first
      return copy.sort((a, b) => b.timestamp - a.timestamp);
  }
}

// === UTILITIES ===

/**
 * Computes the total of all transaction amounts.
 * @param {Object[]} transactions
 * @returns {number}
 */
function calcTotal(transactions) {
  return transactions.reduce((sum, t) => sum + t.amount, 0);
}

// === CHART ===

/**
 * Reduces transactions to per-category totals (zero-initialised).
 * @param {Object[]} transactions
 * @returns {{ Food: number, Transport: number, Fun: number }}
 */
function getCategoryTotals(transactions) {
  const totals = { Food: 0, Transport: 0, Fun: 0 };
  for (const t of transactions) {
    if (totals.hasOwnProperty(t.category)) {
      totals[t.category] += t.amount;
    }
  }
  return totals;
}

/**
 * Builds a Chart.js-compatible data object from category totals.
 * Only includes categories with total > 0.
 * @param {{ Food: number, Transport: number, Fun: number }} categoryTotals
 * @returns {{ labels: string[], datasets: Object[] }}
 */
function buildChartData(categoryTotals) {
  const active = CATEGORIES.filter((c) => categoryTotals[c] > 0);
  return {
    labels: active,
    datasets: [
      {
        data: active.map((c) => categoryTotals[c]),
        backgroundColor: active.map((c) => CHART_COLORS[c]),
      },
    ],
  };
}

/**
 * Creates and returns a new Chart.js pie chart instance.
 * Returns null if Chart.js is not available.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ Food: number, Transport: number, Fun: number }} categoryTotals
 * @returns {Chart|null}
 */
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
      plugins: {
        legend: { position: 'bottom' },
      },
    },
  });
}

/**
 * Updates an existing Chart.js instance with new category totals.
 * @param {Chart|null} chart
 * @param {{ Food: number, Transport: number, Fun: number }} categoryTotals
 */
function updateChart(chart, categoryTotals) {
  if (chart === null) return;
  chart.data = buildChartData(categoryTotals);
  chart.update();
}

// === RENDER ===

/**
 * Renders the transaction list, applying the current sort order.
 * @param {Object[]} transactions
 * @param {string} sortOrder
 */
function renderTransactionList(transactions, sortOrder) {
  const list = document.getElementById('transaction-list');
  const emptyMsg = document.getElementById('list-empty-msg');

  if (transactions.length === 0) {
    emptyMsg.style.display = 'block';
    list.innerHTML = '';
    return;
  }

  emptyMsg.style.display = 'none';

  const sorted = getSortedTransactions(transactions, sortOrder);
  const html = sorted
    .map(
      (t) => `<li>
  <div class="transaction-info">
    <span class="transaction-name">${escapeHtml(t.name)}</span>
    <span class="transaction-meta">${escapeHtml(t.category)} · $${t.amount.toFixed(2)}</span>
  </div>
  <button class="delete-btn" data-id="${escapeHtml(t.id)}" aria-label="Delete ${escapeHtml(t.name)}">Delete</button>
</li>`
    )
    .join('');

  list.innerHTML = html;
}

/**
 * Renders the total balance display.
 * @param {Object[]} transactions
 */
function renderBalance(transactions) {
  const total = calcTotal(transactions);
  document.getElementById('total-balance').textContent = `$${total.toFixed(2)}`;
}

/**
 * Applies or removes the spending-limit warning style on the balance element.
 * @param {Object[]} transactions
 * @param {number|null} spendingLimit
 */
function renderWarning(transactions, spendingLimit) {
  const balanceEl = document.getElementById('total-balance');
  if (spendingLimit !== null && calcTotal(transactions) > spendingLimit) {
    balanceEl.classList.add('balance--warning');
  } else {
    balanceEl.classList.remove('balance--warning');
  }
}

/**
 * Applies the active theme class to the document root and updates the toggle button label.
 * @param {'dark'|'light'} theme
 */
function renderTheme(theme) {
  if (theme === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }

  const btn = document.getElementById('theme-toggle');
  // ☀️ shown in dark mode (click to switch to light), 🌙 shown in light mode (click to switch to dark)
  btn.textContent = theme === 'dark' ? '☀️' : '🌙';
}

/**
 * Renders the pie chart section, showing either the canvas or an empty-state message.
 * @param {Object[]} transactions
 */
function renderChart(transactions) {
  const canvas = document.getElementById('pie-chart');
  const emptyMsg = document.getElementById('chart-empty-msg');
  const categoryTotals = getCategoryTotals(transactions);

  if (transactions.length === 0) {
    canvas.style.display = 'none';
    emptyMsg.style.display = 'block';
    if (chartInstance) {
      updateChart(chartInstance, categoryTotals);
    }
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
 * Shows the storage-unavailable warning banner (at most once per session).
 */
function showStorageWarning() {
  if (storageWarningShown) return;
  const banner = document.getElementById('storage-warning');
  if (!banner) return;
  banner.textContent = '⚠️ Storage unavailable. Your data will not be saved between sessions.';
  banner.style.display = 'block';
  storageWarningShown = true;
}

// === HELPERS ===

/**
 * Escapes a string for safe insertion into HTML content/attributes.
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// === EVENT HANDLERS ===

/**
 * Handles the transaction form submission.
 * @param {Event} event
 */
function handleFormSubmit(event) {
  event.preventDefault();

  // Clear previous errors
  document.getElementById('name-error').textContent = '';
  document.getElementById('amount-error').textContent = '';
  document.getElementById('category-error').textContent = '';

  const name = document.getElementById('name-input').value;
  const amount = document.getElementById('amount-input').value;
  const category = document.getElementById('category-select').value;

  const { valid, errors } = validateTransaction({ name, amount, category });

  if (!valid) {
    if (errors.name) document.getElementById('name-error').textContent = errors.name;
    if (errors.amount) document.getElementById('amount-error').textContent = errors.amount;
    if (errors.category) document.getElementById('category-error').textContent = errors.category;
    return;
  }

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

  renderTransactionList(state.transactions, state.sortOrder);
  renderBalance(state.transactions);
  renderWarning(state.transactions, state.spendingLimit);
  renderChart(state.transactions);

  event.target.reset();
}

/**
 * Handles delete clicks via event delegation on the transaction list.
 * @param {Event} event
 */
function handleDeleteClick(event) {
  const btn = event.target.closest('.delete-btn');
  if (!btn) return;

  const id = btn.dataset.id;
  state.transactions = state.transactions.filter((t) => t.id !== id);
  saveTransactions(state.transactions);

  renderTransactionList(state.transactions, state.sortOrder);
  renderBalance(state.transactions);
  renderWarning(state.transactions, state.spendingLimit);
  renderChart(state.transactions);
}

/**
 * Handles sort-control dropdown changes.
 * @param {Event} event
 */
function handleSortChange(event) {
  state.sortOrder = event.target.value;
  renderTransactionList(state.transactions, state.sortOrder);
}

/**
 * Handles the save-limit button click.
 */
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

/**
 * Handles the theme toggle button click.
 */
function handleThemeToggle() {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  saveTheme(state.theme);
  renderTheme(state.theme);
}

// === INIT ===

/**
 * Bootstraps the application: loads persisted state, renders the UI, wires event listeners.
 */
function init() {
  try {
    const loaded = loadState();
    state.transactions = loaded.transactions;
    state.spendingLimit = loaded.spendingLimit;
    state.theme = loaded.theme;

    renderTheme(state.theme);
    renderTransactionList(state.transactions, state.sortOrder);
    renderBalance(state.transactions);
    renderWarning(state.transactions, state.spendingLimit);
    renderChart(state.transactions);

    if (state.spendingLimit !== null) {
      document.getElementById('limit-input').value = state.spendingLimit;
    }

    // Wire event listeners
    document.getElementById('transaction-form').addEventListener('submit', handleFormSubmit);
    document.getElementById('transaction-list').addEventListener('click', handleDeleteClick);
    document.getElementById('sort-control').addEventListener('change', handleSortChange);
    document.getElementById('save-limit-btn').addEventListener('click', handleSaveLimitClick);
    document.getElementById('theme-toggle').addEventListener('click', handleThemeToggle);
  } catch (err) {
    console.error('App init failed:', err);
  }
}

document.addEventListener('DOMContentLoaded', init);
