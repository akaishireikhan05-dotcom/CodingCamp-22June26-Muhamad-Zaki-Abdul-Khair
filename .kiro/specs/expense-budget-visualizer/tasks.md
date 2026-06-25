# Implementation Plan: Expense & Budget Visualizer

## Overview

Implement a client-side single-page application using exactly three files: `index.html`,
`css/style.css`, and `js/script.js`. Chart.js is loaded via CDN only. No build tools, no
package.json, no node_modules, no test framework. All tasks are pure coding tasks.

The implementation follows a unidirectional data flow: Event Handler → State Mutation →
localStorage Persistence → DOM Render. Tasks are ordered so each step is runnable in the
browser incrementally.

---

## Tasks

- [x] 1. Create project scaffold — three files with correct skeleton structure
  - [x] 1.1 Create `index.html` with full document skeleton
    - Add `<!DOCTYPE html>`, `<html lang="en">`, `<head>`, `<body>` boilerplate
    - In `<head>`: include `<meta charset>`, `<meta name="viewport">`, `<title>`, and `<link rel="stylesheet" href="css/style.css">`
    - Add the CDN script tag `<script src="https://cdn.jsdelivr.net/npm/chart.js"></script>` before `<script src="js/script.js"></script>`
    - Leave `<body>` empty (populated in task 2)
    - _Requirements: 10.5_
  - [x] 1.2 Create `css/style.css` as an empty file with a single comment header
    - File must exist and be linked correctly so the browser loads it without 404
    - _Requirements: 10.1, 10.5_
  - [x] 1.3 Create `js/script.js` as an empty file with a single comment header
    - File must exist and be linked correctly so the browser loads it without 404
    - _Requirements: 10.5_

- [x] 2. Build the full HTML structure inside `index.html`
  - [x] 2.1 Add the theme-toggle button and storage-warning banner
    - `<button id="theme-toggle" aria-label="Toggle theme">` fixed to top-right (styled later)
    - `<div id="storage-warning" role="alert" aria-live="polite">` hidden by default
    - _Requirements: 8.1, 9.5_
  - [x] 2.2 Add the `<main>` element with `<header>` containing balance and spending-limit controls
    - `<h1 id="total-balance">` for the large balance display
    - `<div id="spending-limit-section">` containing `<input id="limit-input" type="number">`, `<button id="save-limit-btn">`, `<span id="limit-error" role="alert">`
    - _Requirements: 4.1, 7.1_
  - [x] 2.3 Add the form section inside `<main>`
    - `<section id="form-section" aria-label="Add transaction">` wrapping `<form id="transaction-form">`
    - Inside form: `<input id="name-input" type="text" maxlength="100" aria-describedby="name-error">`, `<span id="name-error" role="alert">`
    - `<input id="amount-input" type="number" step="any" aria-describedby="amount-error">`, `<span id="amount-error" role="alert">`
    - `<select id="category-select" aria-describedby="category-error">` with four `<option>` elements (empty default, Food, Transport, Fun), `<span id="category-error" role="alert">`
    - `<button type="submit">Add Transaction</button>`
    - _Requirements: 1.1, 10.4_
  - [x] 2.4 Add the list section inside `<main>`
    - `<section id="list-section" aria-label="Transaction list">`
    - `<select id="sort-control" aria-label="Sort transactions">` with four options: default, amount-asc, amount-desc, category-az
    - `<div id="transaction-list-container">` containing `<ul id="transaction-list">`
    - _Requirements: 2.1, 2.2, 6.1, 10.4_
  - [x] 2.5 Add the chart section inside `<main>`
    - `<section id="chart-section" aria-label="Spending chart">`
    - `<div id="chart-container">` containing `<canvas id="pie-chart">` and `<p id="chart-empty-msg">No data to display</p>`
    - _Requirements: 5.5, 10.4_
  - [x] 2.6 Add the inline theme-flash-prevention script in `<head>` (before the CSS link)
    - Tiny `<script>` block that reads `localStorage.getItem('ebv_theme')` in a `try/catch` and adds class `dark` to `<html>` if the stored value is `'dark'`
    - Must execute synchronously before CSS parsing to prevent flash of default theme
    - _Requirements: 8.4_

- [x] 3. Implement CSS custom properties, reset, and theming in `css/style.css`
  - [x] 3.1 Add CSS custom properties for light mode on `:root` and dark mode on `html.dark`
    - Light: `--bg-primary: #ffffff`, `--bg-secondary: #f5f5f5`, `--text-primary: #1a1a1a`, `--text-muted: #555555`, `--accent: #4a90e2`, `--border: #dddddd`, `--danger: #e53e3e`, `--warning-text: #e53e3e`
    - Dark: `--bg-primary: #1a1a2e`, `--bg-secondary: #16213e`, `--text-primary: #e8e8e8`, `--text-muted: #a0a0b0`, `--accent: #6ab0ff`, `--border: #3a3a5c`, `--danger: #fc8181`, `--warning-text: #fc8181`
    - All colour references in the rest of the stylesheet must use these variables
    - _Requirements: 8.2, 8.5, 8.6_
  - [x] 3.2 Add base reset, body background/foreground, and `box-sizing: border-box`
    - Apply `background-color: var(--bg-primary)` and `color: var(--text-primary)` to `body`
    - _Requirements: 10.2_
  - [x] 3.3 Add desktop layout grid and component styles (form, header, list, chart, balance, limit, toggle)
    - `main` uses `display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem`
    - `#total-balance` font size must exceed any other text on the page (e.g., `font-size: 2.5rem`)
    - `#theme-toggle` positioned `fixed; top: 1rem; right: 1rem`
    - `#storage-warning` hidden by default (`display: none`); shown via JS by adding `display: block`
    - Style form inputs, select, and buttons using CSS variables
    - _Requirements: 4.1, 8.1, 9.5_
  - [x] 3.4 Add `.balance--warning` state modifier
    - `color: var(--warning-text); border: 2px solid var(--warning-text); padding: 0.25rem 0.5rem; border-radius: 4px`
    - _Requirements: 7.3, 7.4_
  - [x] 3.5 Add scrollable transaction list container styles
    - `#transaction-list-container { max-height: 320px; overflow-y: scroll; }`
    - _Requirements: 2.2_
  - [x] 3.6 Add responsive breakpoint at `max-width: 600px`
    - `main { grid-template-columns: 1fr }` (single-column stack)
    - `* { box-sizing: border-box; max-width: 100%; }` to prevent horizontal overflow
    - _Requirements: 10.1, 10.2_
  - [x] 3.7 Add focus indicators and reduced-motion media query
    - `:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px }` for buttons, inputs, selects
    - `@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }`
    - _Requirements: 10.6_

- [x] 4. Implement constants and state object in `js/script.js`
  - [x] 4.1 Define all constants at the top of `script.js`
    - `CATEGORIES = ['Food', 'Transport', 'Fun']`
    - `STORAGE_KEYS = { transactions: 'ebv_transactions', limit: 'ebv_spending_limit', theme: 'ebv_theme' }`
    - `SORT_OPTIONS = { DEFAULT: 'default', AMOUNT_ASC: 'amount-asc', AMOUNT_DESC: 'amount-desc', CATEGORY_AZ: 'category-az' }`
    - Validation limits: `MAX_NAME_LENGTH = 100`, `MAX_LIMIT = 999_999_999.99`
    - Chart category colours: `CHART_COLORS = { Food: '#FF6384', Transport: '#36A2EB', Fun: '#FFCE56' }`
    - _Requirements: 1.7, 5.1, 6.1, 7.1_
  - [x] 4.2 Define the `state` object with correct initial values
    - `state = { transactions: [], spendingLimit: null, theme: 'light', sortOrder: 'default' }`
    - _Requirements: 6.1, 8.4, 9.4_

- [x] 5. Implement the storage module in `js/script.js`
  - [x] 5.1 Implement `loadState()`
    - Reads `ebv_transactions`, `ebv_spending_limit`, `ebv_theme` from `localStorage` inside a `try/catch`
    - On `SecurityError`: sets module-level `storageAvailable = false`, returns defaults `{ transactions: [], spendingLimit: null, theme: 'light' }`
    - On corrupt JSON (`JSON.parse` throws): substitutes the default for that specific key, continues loading remaining keys
    - Calls `showStorageWarning()` on any error
    - Returns `{ transactions: Transaction[], spendingLimit: number | null, theme: 'dark' | 'light' }`
    - _Requirements: 9.4, 9.5, 9.6_
  - [x] 5.2 Implement `saveTransactions(arr)`, `saveLimit(value)`, `saveTheme(value)`
    - Each wraps `localStorage.setItem(key, JSON.stringify(value))` in `try/catch`
    - On failure: calls `showStorageWarning()` once (guard with `storageAvailable` flag)
    - `saveLimit(null)` removes the key with `localStorage.removeItem`
    - _Requirements: 9.1, 9.2, 9.3, 9.5_

- [x] 6. Implement the validation module in `js/script.js`
  - [x] 6.1 Implement `validateTransaction({ name, amount, category })`
    - Returns `{ valid: boolean, errors: { name?, amount?, category? } }`
    - Name: must be non-empty string, 1–100 characters
    - Amount: must parse to a finite number greater than zero
    - Category: must be one of `['Food', 'Transport', 'Fun']`
    - _Requirements: 1.3, 1.5, 1.6, 1.7_
  - [x] 6.2 Implement `validateLimit(rawValue)`
    - Returns `{ valid: boolean, value: number | null, error: string | null }`
    - Accepts values in range 0.01 to 999,999,999.99 inclusive
    - Empty/falsy input → `{ valid: true, value: null, error: null }` (clears the limit)
    - Negative, zero, non-numeric, or out-of-range → `{ valid: false, value: null, error: '…' }`
    - _Requirements: 7.1, 7.6, 7.7_

- [x] 7. Implement the sort module in `js/script.js`
  - [x] 7.1 Implement `getSortedTransactions(transactions, sortOrder)`
    - Creates a shallow copy with `[...transactions]` — never mutates the original array
    - `'default'` → sort by `timestamp` descending (newest first)
    - `'amount-asc'` → sort by `amount` ascending; tie-break by `timestamp` descending
    - `'amount-desc'` → sort by `amount` descending; tie-break by `timestamp` descending
    - `'category-az'` → sort by `category` using `localeCompare`
    - Returns the sorted copy
    - _Requirements: 6.2, 6.3, 6.5_

- [x] 8. Implement the chart module in `js/script.js`
  - [x] 8.1 Implement `getCategoryTotals(transactions)` and `buildChartData(categoryTotals)`
    - `getCategoryTotals` reduces transactions into `{ Food: n, Transport: n, Fun: n }` (zero-initialised for all categories)
    - `buildChartData` filters to categories with `total > 0`, returns Chart.js-compatible `{ labels, datasets }` with fixed colours from `CHART_COLORS`
    - _Requirements: 5.1, 5.2, 5.4_
  - [x] 8.2 Implement `initChart(ctx, categoryTotals)`
    - Checks `window.Chart` — if absent, logs a console warning and returns `null`
    - Creates and returns a `new Chart(ctx, { type: 'pie', data: buildChartData(categoryTotals), options: { responsive: true, plugins: { legend: { position: 'bottom' } } } })`
    - _Requirements: 5.1, 5.2_
  - [x] 8.3 Implement `updateChart(chart, categoryTotals)`
    - Guards against `chart === null` (CDN unavailable case)
    - Sets `chart.data = buildChartData(categoryTotals)` then calls `chart.update()`
    - _Requirements: 5.3_

- [x] 9. Implement the render module in `js/script.js`
  - [x] 9.1 Implement `renderTransactionList(transactions, sortOrder)`
    - Calls `getSortedTransactions(transactions, sortOrder)` to get display order
    - If sorted array is empty: sets `#transaction-list` innerHTML to `<p>No transactions yet</p>`
    - Otherwise: builds `<li>` elements each showing name, amount (`.toFixed(2)`), category, and a `<button class="delete-btn" data-id="…">Delete</button>` right-aligned
    - Replaces `#transaction-list` contents in one `innerHTML` assignment
    - _Requirements: 2.1, 2.3, 2.5, 3.1_
  - [x] 9.2 Implement `renderBalance(transactions)`
    - Computes `transactions.reduce((sum, t) => sum + t.amount, 0).toFixed(2)`
    - Sets `#total-balance` text content to the formatted value (e.g., `$12.50` or `0.00`)
    - _Requirements: 4.2, 4.3, 4.4_
  - [x] 9.3 Implement `renderWarning(transactions, spendingLimit)`
    - If `spendingLimit` is set and `calcTotal(transactions) > spendingLimit`: adds CSS class `balance--warning` to `#total-balance`
    - Otherwise: removes `balance--warning`
    - _Requirements: 7.3, 7.4, 7.5_
  - [x] 9.4 Implement `renderTheme(theme)`
    - If `theme === 'dark'`: adds class `dark` to `document.documentElement`
    - Otherwise: removes class `dark`
    - _Requirements: 8.2_
  - [x] 9.5 Implement `renderChart(transactions)`
    - Computes `getCategoryTotals(transactions)`
    - If `transactions.length === 0`: hides `<canvas id="pie-chart">` (`display: none`), shows `#chart-empty-msg` (`display: block`)
    - If chart instance exists: calls `updateChart(chartInstance, categoryTotals)`; else calls `initChart` and stores the returned instance
    - If `transactions.length > 0`: shows `<canvas>`, hides `#chart-empty-msg`
    - _Requirements: 5.3, 5.5_
  - [x] 9.6 Implement `showStorageWarning()`
    - Sets `#storage-warning` to `display: block` and populates a descriptive message
    - Uses a module-level flag so the banner is shown at most once per session
    - _Requirements: 9.5, 9.6_

- [x] 10. Checkpoint — verify the static page renders correctly in the browser
  - Open `index.html` directly in a browser (file:// or a local server)
  - Confirm: balance shows `0.00`, empty-state message visible in list, chart empty-state message visible, theme-toggle button visible in top-right corner
  - Ensure all tests pass, ask the user if questions arise.

- [x] 11. Implement event handlers and wire `init()` in `js/script.js`
  - [x] 11.1 Implement the form submit handler
    - Clears all error spans at start of each submission attempt
    - Calls `validateTransaction({ name, amount, category })`
    - On failure: populates each relevant `<span role="alert">` with the error message and returns
    - On success: creates `{ id: crypto.randomUUID() || Date.now().toString(), name, amount: parseFloat(amount), category, timestamp: Date.now() }`, calls `state.transactions.unshift(transaction)`, `saveTransactions(state.transactions)`, then all four render functions, then resets the form
    - _Requirements: 1.2, 1.3, 1.4, 9.1_
  - [x] 11.2 Implement the delete handler (event delegation on `#transaction-list`)
    - Attaches a single `click` listener to `#transaction-list`; checks `event.target.closest('.delete-btn')`
    - Reads `data-id` from the button, filters `state.transactions`, calls `saveTransactions`, then all four render functions
    - _Requirements: 3.2, 3.3, 3.4, 3.5, 9.1_
  - [x] 11.3 Implement the sort-control change handler
    - On `#sort-control` `change`: sets `state.sortOrder = event.target.value`; calls `renderTransactionList(state.transactions, state.sortOrder)` only (no storage write — sortOrder is not persisted)
    - _Requirements: 6.2, 6.3, 6.4_
  - [x] 11.4 Implement the save-limit handler
    - On `#save-limit-btn` `click`: calls `validateLimit(limitInput.value)`
    - On failure: populates `#limit-error` with error message and returns
    - On success: sets `state.spendingLimit = result.value`, clears `#limit-error`, calls `saveLimit(result.value)`, `renderBalance(state.transactions)`, `renderWarning(state.transactions, state.spendingLimit)`
    - _Requirements: 7.1, 7.2, 7.5, 7.6, 7.7, 9.2_
  - [x] 11.5 Implement the theme-toggle handler
    - On `#theme-toggle` `click`: toggles `state.theme` between `'dark'` and `'light'`, calls `saveTheme(state.theme)`, `renderTheme(state.theme)`
    - _Requirements: 8.2, 8.3, 9.3_
  - [x] 11.6 Implement `init()` and attach `DOMContentLoaded` listener
    - Inside `init()`: call `loadState()`, assign results to `state`, then call `renderTheme`, `renderTransactionList`, `renderBalance`, `renderWarning`, `renderChart` in order
    - If `state.spendingLimit` is set, populate `#limit-input` value with it
    - Wire all event listeners (form submit, list click, sort change, save-limit click, theme-toggle click) after render
    - Wrap entire `init()` in `try/catch`; log errors to console without crashing the page
    - Register `init` with `document.addEventListener('DOMContentLoaded', init)`
    - _Requirements: 2.4, 8.4, 9.4_

- [x] 12. Final checkpoint — full end-to-end verification in the browser
  - Verify add transaction: form validates, list updates, balance updates, chart updates, localStorage written
  - Verify delete: item removed from list, balance recalculates, chart updates
  - Verify sorting: all four sort options reorder the list correctly; localStorage order unchanged
  - Verify spending limit: warning style applies when exceeded, clears when not
  - Verify theme toggle: dark/light switches, persists across page reload
  - Verify localStorage persistence: reload page and confirm all data restored
  - Verify responsive layout: resize viewport to ≤ 600px and confirm single-column stack
  - Ensure all tests pass, ask the user if questions arise.

---

## Notes

- The project consists of exactly three files: `index.html`, `css/style.css`, `js/script.js`
- No npm, no package.json, no node_modules, no build tools, no test framework
- Chart.js is loaded exclusively via `https://cdn.jsdelivr.net/npm/chart.js` CDN tag in `index.html`
- Tasks 1–4 build the static skeleton; tasks 5–9 fill in all JS logic sections; tasks 11 wire handlers
- Checkpoints (tasks 10 and 12) are manual browser-open verification steps, not automated tests
- All four render functions must always be called together after any state mutation (add, delete, limit change) to keep the UI consistent

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "3.1"] },
    { "id": 2, "tasks": ["3.2", "4.1", "4.2"] },
    { "id": 3, "tasks": ["3.3", "3.4", "3.5", "3.6", "3.7", "5.1", "5.2"] },
    { "id": 4, "tasks": ["6.1", "6.2", "7.1"] },
    { "id": 5, "tasks": ["8.1"] },
    { "id": 6, "tasks": ["8.2", "8.3"] },
    { "id": 7, "tasks": ["9.1", "9.2", "9.3", "9.4", "9.6"] },
    { "id": 8, "tasks": ["9.5"] },
    { "id": 9, "tasks": ["11.1", "11.2", "11.3", "11.4", "11.5"] },
    { "id": 10, "tasks": ["11.6"] }
  ]
}
```
