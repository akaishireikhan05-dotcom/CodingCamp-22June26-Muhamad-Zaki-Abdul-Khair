# Design Document: Expense & Budget Visualizer

## Overview

The Expense & Budget Visualizer is a client-side single-page application (SPA) built with plain HTML5,
CSS3, and vanilla JavaScript — no build tools, no backend, no framework. All state is held in memory
during a session and persisted to `localStorage`. Chart.js is loaded from a CDN to render pie charts.

The application covers six functional areas:

1. **Transaction management** — add, display, delete expense records
2. **Balance tracking** — running total with optional spending-limit warning
3. **Category visualisation** — live pie chart via Chart.js
4. **Sorting** — reorder the transaction list without mutating storage
5. **Theme** — dark / light mode toggle persisted across sessions
6. **Resilience** — graceful degradation when `localStorage` is unavailable or corrupt

The entry point is `index.html` at the project root; all styling lives in `css/style.css` and all logic
in `js/script.js`. No other local CSS or JS files are linked.

---

## Architecture

The app follows a **unidirectional data flow** pattern implemented without a framework:

```
User Action
    │
    ▼
Event Handler (js/script.js)
    │
    ├─► State Mutation  (in-memory `state` object)
    │
    ├─► Persistence     (localStorage write — synchronous)
    │
    └─► Render          (DOM update functions)
             │
             └─► Chart.js update  (chart.data / chart.update())
```

The entire application state is a single `state` object. All event handlers mutate `state`, persist to
`localStorage`, then call a render function. Render functions are **pure** with respect to the DOM —
they read `state` and write DOM, nothing else.

### Module Boundaries (within script.js)

| Section | Responsibility |
|---------|---------------|
| `constants` | Category names, localStorage keys, sort options, validation limits |
| `state` | Single mutable object: transactions, spendingLimit, theme, sortOrder |
| `storage` | `loadState()`, `saveTransactions()`, `saveLimit()`, `saveTheme()` |
| `validation` | `validateTransaction()`, `validateLimit()` |
| `sort` | `getSortedTransactions()` |
| `chart` | `initChart()`, `updateChart()` |
| `render` | `renderTransactionList()`, `renderBalance()`, `renderWarning()`, `renderTheme()` |
| `handlers` | Event listeners wired in `init()` |
| `init` | Bootstraps state from storage, applies theme, renders UI, loads chart |

---

## File / Folder Structure

```
project-root/
├── index.html          # Single entry point; links css/style.css and js/script.js
├── css/
│   └── style.css       # All styling: layout, theming, dark mode, responsive
└── js/
    └── script.js       # All logic: state, storage, validation, sort, chart, render
```

No build step, no `node_modules`, no `package.json`, no additional assets are required.
Chart.js is loaded via CDN inside `index.html`:

```html
<script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
```

This `<script>` tag appears **before** `<script src="js/script.js">` so Chart.js is available when the
app initialises.

---

## Components and Interfaces

### HTML Structure (index.html)

```
<body>
  <button id="theme-toggle" …>       ← fixed top-right, always visible
  <div id="storage-warning" …>       ← hidden by default; shown on localStorage failure
  <main>
    <header>
      <h1 id="total-balance">…</h1>  ← large balance display
      <div id="spending-limit-section">
        <input id="limit-input" …>
        <button id="save-limit-btn">…</button>
        <span id="limit-error">…</span>
      </div>
    </header>

    <section id="form-section" aria-label="Add transaction">
      <form id="transaction-form">
        <input id="name-input" type="text" …>
        <span id="name-error" role="alert">…</span>
        <input id="amount-input" type="number" …>
        <span id="amount-error" role="alert">…</span>
        <select id="category-select" …>
          <option value="">-- Select Category --</option>
          <option value="Food">Food</option>
          <option value="Transport">Transport</option>
          <option value="Fun">Fun</option>
        </select>
        <span id="category-error" role="alert">…</span>
        <button type="submit">Add Transaction</button>
      </form>
    </section>

    <section id="list-section" aria-label="Transaction list">
      <select id="sort-control" aria-label="Sort transactions">
        <option value="default">Default (Date Added)</option>
        <option value="amount-asc">Amount: Low to High</option>
        <option value="amount-desc">Amount: High to Low</option>
        <option value="category-az">Category (A–Z)</option>
      </select>
      <div id="transaction-list-container">  ← scrollable container (max-height + overflow-y:scroll)
        <ul id="transaction-list">…</ul>      ← or empty-state <p>
      </div>
    </section>

    <section id="chart-section" aria-label="Spending chart">
      <div id="chart-container">
        <canvas id="pie-chart" …></canvas>   ← hidden / shown based on data presence
        <p id="chart-empty-msg">…</p>        ← shown when no transactions
      </div>
    </section>
  </main>
</body>
```

### JavaScript Interface Summary

Each logical section of `script.js` exposes the following interface:

#### `storage`
```js
loadState()          // → { transactions, spendingLimit, theme }  (with defaults on error)
saveTransactions(arr)
saveLimit(value)     // value: number | null
saveTheme(value)     // value: 'dark' | 'light'
```

#### `validation`
```js
validateTransaction({ name, amount, category })
// → { valid: boolean, errors: { name?, amount?, category? } }

validateLimit(rawValue)
// → { valid: boolean, value: number | null, error: string | null }
```

#### `sort`
```js
getSortedTransactions(transactions, sortOrder)
// → Transaction[]  (new sorted array; original array not mutated)
```

#### `chart`
```js
initChart(ctx, categoryTotals)  // → Chart instance
updateChart(chart, categoryTotals)
getCategoryTotals(transactions) // → { Food: number, Transport: number, Fun: number }
```

#### `render`
```js
renderTransactionList(transactions, sortOrder)
renderBalance(transactions)
renderWarning(transactions, spendingLimit)
renderTheme(theme)
renderChart(transactions)
showStorageWarning()
```

---

## Data Models

### Transaction Object

```js
{
  id:        string,   // crypto.randomUUID() or Date.now().toString() fallback
  name:      string,   // 1–100 characters
  amount:    number,   // positive float, e.g. 12.50
  category:  'Food' | 'Transport' | 'Fun',
  timestamp: number    // Date.now() at time of creation — used for default ordering and tie-breaking
}
```

### Application State Object

```js
const state = {
  transactions:   Transaction[],   // all recorded transactions; source of truth
  spendingLimit:  number | null,   // null means no limit set
  theme:          'dark' | 'light',
  sortOrder:      'default' | 'amount-asc' | 'amount-desc' | 'category-az'
};
```

`sortOrder` is **not** persisted to localStorage — it resets to `'default'` on page load (Req 6.1).

### localStorage Schema

| Key | Value type | Example | Default if absent |
|-----|-----------|---------|-------------------|
| `ebv_transactions` | JSON string of `Transaction[]` | `"[{\"id\":\"abc\",...}]"` | `[]` |
| `ebv_spending_limit` | JSON string of `number` | `"500"` | `null` |
| `ebv_theme` | String | `"dark"` or `"light"` | `"light"` |

All keys are prefixed with `ebv_` to avoid collisions with other apps on the same origin.

### Category Totals (Derived)

```js
// Computed on every render; never stored
getCategoryTotals(transactions)
// → { Food: 0, Transport: 45.50, Fun: 120.00 }
// Categories with zero total are included (value 0) for chart segment filtering
```

---

## Key Algorithms and Logic Flows

### Add Transaction Flow

```
form 'submit' event
  │
  ├─ validateTransaction({ name, amount, category })
  │     ├─ FAIL → show inline errors, return (no state change)
  │     └─ PASS →
  │           create Transaction object { id, name, amount, category, timestamp }
  │           state.transactions.unshift(transaction)    ← prepend (newest first by default)
  │           saveTransactions(state.transactions)       ← synchronous localStorage write
  │           renderTransactionList(state.transactions, state.sortOrder)
  │           renderBalance(state.transactions)
  │           renderWarning(state.transactions, state.spendingLimit)
  │           renderChart(state.transactions)
  └─────────── resetForm()
```

### Delete Transaction Flow

```
click on #transaction-list (delegated event, dataset.id)
  │
  ├─ state.transactions = state.transactions.filter(t => t.id !== id)
  ├─ saveTransactions(state.transactions)                ← synchronous
  ├─ renderTransactionList(state.transactions, state.sortOrder)
  ├─ renderBalance(state.transactions)
  ├─ renderWarning(state.transactions, state.spendingLimit)
  └─ renderChart(state.transactions)
```

### Sorting Algorithm

```js
function getSortedTransactions(transactions, sortOrder) {
  const copy = [...transactions];  // never mutate original
  switch (sortOrder) {
    case 'amount-asc':
      return copy.sort((a, b) => a.amount - b.amount || b.timestamp - a.timestamp);
    case 'amount-desc':
      return copy.sort((a, b) => b.amount - a.amount || b.timestamp - a.timestamp);
    case 'category-az':
      return copy.sort((a, b) => a.category.localeCompare(b.category));
    default:  // 'default' → reverse-chronological (newest first)
      return copy.sort((a, b) => b.timestamp - a.timestamp);
  }
}
```

Tie-breaking for amount sorts uses `timestamp` (most recent first) per Req 6.5.

### Balance Calculation

```js
function calcTotal(transactions) {
  return transactions.reduce((sum, t) => sum + t.amount, 0);
}
// Display: total.toFixed(2)
```

### Spending Limit Warning Logic

```js
function shouldWarn(transactions, spendingLimit) {
  if (spendingLimit === null || spendingLimit <= 0) return false;
  return calcTotal(transactions) > spendingLimit;
}
// If true: add CSS class 'balance--warning' to #total-balance element
// If false: remove it
```

### Initialisation Flow

```
DOMContentLoaded
  │
  ├─ Apply theme class to <html> BEFORE first paint (inline <script> in <head>)
  │     reads ebv_theme from localStorage (try/catch); applies 'dark' class if saved
  │
  ├─ loadState()  → { transactions, spendingLimit, theme }
  │     handles missing keys, corrupt JSON, and SecurityError
  │
  ├─ state ← loaded values
  ├─ renderTheme(state.theme)
  ├─ renderTransactionList(state.transactions, state.sortOrder)
  ├─ renderBalance(state.transactions)
  ├─ renderWarning(state.transactions, state.spendingLimit)
  ├─ renderChart(state.transactions)
  ├─ if spendingLimit set → populate limit-input display
  └─ wire all event listeners
```

**Flash of default theme prevention**: A tiny inline `<script>` in `<head>` (before CSS) reads the
theme key from localStorage and adds the `dark` class to `<html>` synchronously. This prevents a
visible flash on dark-mode page loads (Req 8.4).

---

## Chart.js Integration

### Loading Strategy

Chart.js is loaded from the jsdelivr CDN before `js/script.js`:

```html
<script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
<script src="js/script.js"></script>
```

`script.js` checks for `window.Chart` at init time; if absent (CDN offline), the chart section
displays a graceful fallback message and the rest of the app continues operating.

### Chart Initialisation

```js
function initChart(ctx, categoryTotals) {
  return new Chart(ctx, {
    type: 'pie',
    data: buildChartData(categoryTotals),
    options: {
      responsive: true,
      plugins: {
        legend: { position: 'bottom' },
        tooltip: { callbacks: { label: /* format amount + % */ } }
      }
    }
  });
}
```

### Category Colours (fixed, not derived)

| Category | Colour |
|----------|--------|
| Food | `#FF6384` (red-pink) |
| Transport | `#36A2EB` (blue) |
| Fun | `#FFCE56` (yellow) |

Colours are constant across renders and both themes (Req 5.1).

### Chart Data Builder

```js
function buildChartData(categoryTotals) {
  const CATEGORIES = ['Food', 'Transport', 'Fun'];
  const COLORS     = ['#FF6384', '#36A2EB', '#FFCE56'];
  const active = CATEGORIES.filter(c => categoryTotals[c] > 0);
  return {
    labels:   active,
    datasets: [{
      data:            active.map(c => categoryTotals[c]),
      backgroundColor: active.map(c => COLORS[CATEGORIES.indexOf(c)])
    }]
  };
}
```

Only categories with `total > 0` are included (Req 5.4).

### Update Strategy

Rather than destroying and re-creating the chart on every change, the existing instance is mutated:

```js
function updateChart(chart, categoryTotals) {
  const newData = buildChartData(categoryTotals);
  chart.data = newData;
  chart.update();
}
```

### Empty State Handling

When `transactions.length === 0`:
- `<canvas id="pie-chart">` receives `display: none`
- `<p id="chart-empty-msg">` receives `display: block`
- The Chart instance is **not** destroyed (to avoid re-init cost); its data is simply set to empty

---

## CSS Architecture

### File: css/style.css

The stylesheet is divided into sections:

```
1. CSS Custom Properties (design tokens)
2. Reset / base styles
3. Layout (main grid / flex)
4. Component styles (form, list, chart, balance, limit, toggle)
5. State modifiers (.balance--warning, .dark)
6. Responsive breakpoint (@media max-width: 600px)
7. Accessibility (:focus styles, sr-only, reduced-motion)
```

### Theming via CSS Custom Properties

All colours, backgrounds, and border colours are expressed as CSS custom properties so toggling the
`.dark` class on `<html>` is sufficient to switch the entire theme:

```css
:root {
  --bg-primary:   #ffffff;
  --bg-secondary: #f5f5f5;
  --text-primary: #1a1a1a;
  --text-muted:   #555555;
  --accent:       #4a90e2;
  --border:       #dddddd;
  --danger:       #e53e3e;
  --warning-text: #e53e3e;
}

html.dark {
  --bg-primary:   #1a1a2e;
  --bg-secondary: #16213e;
  --text-primary: #e8e8e8;
  --text-muted:   #a0a0b0;
  --accent:       #6ab0ff;
  --border:       #3a3a5c;
  --danger:       #fc8181;
  --warning-text: #fc8181;
}
```

WCAG AA contrast is achieved by targeting ≥ 4.5:1 between `--text-primary` and `--bg-primary` in
both themes (Req 8.5, 8.6).

### Balance Warning State

```css
.balance--warning {
  color: var(--warning-text);
  border: 2px solid var(--warning-text);
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
}
```

### Responsive Layout

```css
/* Desktop: two-column grid (form + list | chart) */
main {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.5rem;
}

@media (max-width: 600px) {
  main {
    grid-template-columns: 1fr;  /* single column stack */
  }
  /* ensure no element causes horizontal overflow */
  * { box-sizing: border-box; max-width: 100%; }
}
```

### Transaction List Scroll

```css
#transaction-list-container {
  max-height: 320px;
  overflow-y: scroll;
}
```

### Focus Indicators

```css
:focus-visible {
  outline: 3px solid var(--accent);
  outline-offset: 2px;
}
button:focus-visible,
input:focus-visible,
select:focus-visible {
  outline: 3px solid var(--accent);
}
```

### Reduced Motion

```css
@media (prefers-reduced-motion: reduce) {
  * { transition: none !important; animation: none !important; }
}
```

---

## Error Handling

### localStorage Unavailability

When `localStorage` throws a `SecurityError` (e.g. in private browsing with storage blocked, or inside a sandboxed iframe):

- The `storage` module wraps all `localStorage` calls in `try/catch`
- On first write failure, `showStorageWarning()` is called once to display a non-dismissible banner
- A module-level flag (`storageAvailable`) is set to `false` to suppress subsequent warning renders
- The app continues operating entirely in-memory for the current session
- No further errors are thrown or surfaced to the console beyond the banner

### Corrupt localStorage Data

When `JSON.parse` throws on a stored value:

- The `loadState` function catches the parse error
- The affected key is treated as absent and its default value is substituted
- `showStorageWarning()` is called to inform the user
- Initialisation continues — no key failure should abort the full load

### Chart.js CDN Unavailability

When `window.Chart` is undefined at init time:

- `initChart` detects the absence and does not attempt chart construction
- The `#chart-container` renders only the empty-state message
- A console warning is logged for developer visibility
- All other app functionality (add, delete, balance, sorting, theme) operates normally

### Form Validation Errors

When `validateTransaction` or `validateLimit` returns `valid: false`:

- Error messages are inserted into pre-existing `<span role="alert">` elements adjacent to each invalid field
- The `aria-describedby` attribute on each input references its error span so screen readers announce errors
- Error spans are cleared (set to empty string) at the start of each submission attempt before re-validation
- No state mutation or localStorage write occurs when validation fails

### Theme Init Flash Prevention

When the page first loads, a small inline `<script>` in `<head>` synchronously reads `ebv_theme` from localStorage and adds the `dark` CSS class to `<html>` if the saved value is `'dark'`. This runs before the CSS file is parsed, preventing a flash of light-mode styles on dark-mode loads. The script is wrapped in `try/catch`; if localStorage is inaccessible the class is simply not added and light mode applies.
