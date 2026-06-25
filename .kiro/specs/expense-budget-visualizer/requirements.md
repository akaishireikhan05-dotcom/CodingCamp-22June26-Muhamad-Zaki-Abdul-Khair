# Requirements Document

## Introduction

The Expense & Budget Visualizer is a client-side web application that allows users to track personal expenses, manage a spending budget, and visualize spending distribution across categories. All data is persisted in the browser's Local Storage, requiring no backend server. The app is built with plain HTML, CSS, and vanilla JavaScript, and renders a live pie chart via Chart.js (CDN). It includes optional enhancements: transaction sorting, a user-defined spending limit with visual warnings, and a dark/light mode toggle.

---

## Glossary

- **App**: The Expense & Budget Visualizer single-page web application.
- **Transaction**: A single expense record consisting of an item name, an amount, and a category.
- **Category**: One of three predefined expense types: Food, Transport, or Fun.
- **Transaction_List**: The scrollable UI component that displays all saved transactions.
- **Total_Balance**: The aggregate sum of all transaction amounts, displayed prominently at the top of the page.
- **Pie_Chart**: A Chart.js-rendered pie chart showing the spending distribution by Category.
- **Spending_Limit**: A user-defined numeric threshold above which the Total_Balance is considered exceeded.
- **Local_Storage**: The browser's Web Storage API used to persist transaction data, spending limit, and theme preference across sessions.
- **Sort_Control**: A dropdown UI control that allows the user to reorder the Transaction_List by amount or category.
- **Theme_Toggle**: A button that switches the App between dark mode and light mode.
- **Validator**: The client-side logic that checks form field completeness before a transaction is saved.
- **Form**: The input form containing Item Name, Amount, Category, and the Add Transaction button.

---

## Requirements

### Requirement 1: Transaction Input Form

**User Story:** As a user, I want to fill in a form with an item name, amount, and category and submit it, so that I can record a new expense transaction.

#### Acceptance Criteria

1. THE Form SHALL contain a text input for Item Name, a number input for Amount, a dropdown for Category with exactly three options (Food, Transport, Fun), and an "Add Transaction" button — all rendered in a single visible form section.
2. WHEN the user clicks "Add Transaction" and Item Name is non-empty, Amount is a positive number greater than zero, and Category has a selected value, THE App SHALL create a new Transaction object with a unique ID, the entered Item Name, Amount, and Category, add it to Local_Storage, and append it to the Transaction_List.
3. WHEN the user clicks "Add Transaction" and one or more of Item Name, Amount, or Category is empty or unselected, THE Validator SHALL display an inline error message adjacent to each invalid field identifying which field is missing or invalid, and SHALL NOT create or persist any Transaction.
4. WHEN a Transaction is successfully added, THE Form SHALL reset the Item Name input to empty, the Amount input to empty, and the Category dropdown to its default unselected state.
5. THE Amount input SHALL accept only numeric values; the Validator SHALL reject any value less than or equal to zero and any non-numeric input.
6. IF the user submits a non-positive or non-numeric Amount, THEN THE Validator SHALL display an error message adjacent to the Amount field and SHALL NOT create or persist a Transaction.
7. THE Item Name input SHALL accept between 1 and 100 characters; THE Validator SHALL reject an Item Name that is empty or exceeds 100 characters.

---

### Requirement 2: Transaction List Display

**User Story:** As a user, I want to see all my transactions in a scrollable list, so that I can review my recorded expenses at a glance.

#### Acceptance Criteria

1. THE Transaction_List SHALL display all persisted Transactions in reverse-chronological order (most recently added first) by default, each showing Item Name, Amount formatted to exactly two decimal places with the local currency symbol, and Category.
2. THE Transaction_List SHALL be scrollable when the number of Transactions exceeds the visible area, using CSS overflow-y scroll on a container with a fixed maximum height.
3. WHEN a new Transaction is added, THE Transaction_List SHALL update within 100 milliseconds to include the new entry without requiring a page reload.
4. WHEN Local_Storage contains existing Transactions on page initialisation, THE App SHALL load and display all of them in the Transaction_List before any user interaction is possible.
5. WHEN no Transactions exist, THE Transaction_List SHALL display an empty-state message (e.g., "No transactions yet") in place of any list items.

---

### Requirement 3: Delete Transaction

**User Story:** As a user, I want to delete individual transactions, so that I can remove incorrect or unwanted entries.

#### Acceptance Criteria

1. THE Transaction_List SHALL render a clearly labelled "Delete" button alongside each Transaction entry, positioned consistently (e.g., right-aligned) for all items.
2. WHEN the user clicks the "Delete" button for a Transaction, THE App SHALL remove that Transaction from Local_Storage by its unique ID and remove its corresponding row from the Transaction_List within 100 milliseconds.
3. WHEN a Transaction is deleted, THE Total_Balance SHALL recalculate and update within 100 milliseconds to reflect the removal of that Transaction's Amount.
4. WHEN a Transaction is deleted, THE Pie_Chart SHALL recalculate and re-render within 100 milliseconds to reflect the updated spending distribution without requiring a page reload.
5. WHEN the last Transaction is deleted, THE Transaction_List SHALL display the empty-state message defined in Requirement 2, Criterion 5, and THE Pie_Chart SHALL display its empty-state as defined in Requirement 5, Criterion 5.

---

### Requirement 4: Total Balance Display

**User Story:** As a user, I want to see my total spending balance at the top of the page, so that I always know how much I have spent in total.

#### Acceptance Criteria

1. THE App SHALL display the Total_Balance at the top of the page in a font size larger than any other text element on the page.
2. THE Total_Balance SHALL equal the arithmetic sum of the Amount values of all Transactions currently in the list, displayed as a numeric value with exactly two decimal places.
3. WHEN a Transaction is added or deleted, THE Total_Balance SHALL update within 1 second without requiring a page reload.
4. WHEN no Transactions exist, THE Total_Balance SHALL display a value of 0.00.

---

### Requirement 5: Pie Chart Visualisation

**User Story:** As a user, I want to see a pie chart of my spending by category, so that I can understand where my money is going.

#### Acceptance Criteria

1. THE Pie_Chart SHALL render as a pie or doughnut chart and display one segment per Category that has at least one Transaction, using a distinct colour per Category (Food, Transport, Fun) consistent across renders.
2. THE Pie_Chart SHALL represent each segment's arc size proportionally to the total Amount spent in that Category divided by the grand total of all Transaction amounts, accurate to at least two significant figures.
3. WHEN a Transaction is added or deleted, THE Pie_Chart SHALL update within 1 second to reflect the current spending distribution without requiring a page reload.
4. IF no Transactions exist for a given Category, THEN THE Pie_Chart SHALL not render a segment for that Category.
5. IF no Transactions exist at all, THEN THE Pie_Chart container SHALL display a non-empty text message (e.g., "No data to display") and SHALL NOT render an empty chart canvas.

---

### Requirement 6: Transaction Sorting

**User Story:** As a user, I want to sort my transactions by amount or by category, so that I can find and analyse entries more easily.

#### Acceptance Criteria

1. THE App SHALL render a Sort_Control dropdown visible above the Transaction_List, pre-selected to "Default (Date Added)" on initial render, with exactly four options: "Default (Date Added)", "Amount: Low to High", "Amount: High to Low", and "Category (A–Z)".
2. WHEN the user selects a sort option, THE Transaction_List SHALL re-render within 200 milliseconds with Transactions ordered according to the selected option.
3. THE sort operation SHALL be applied to the in-memory copy of Transactions used for display and SHALL NOT alter the order or content of Transactions stored in Local_Storage.
4. WHEN a new Transaction is added while a non-default sort option is active, THE Transaction_List SHALL re-render within 200 milliseconds in the currently selected sort order.
5. WHEN two or more Transactions have equal Amount values and "Amount: Low to High" or "Amount: High to Low" is selected, THE Transaction_List SHALL order those tied Transactions by date added, most recent first.

---

### Requirement 7: Spending Limit and Warning

**User Story:** As a user, I want to set a spending limit and receive a visual warning when I exceed it, so that I can stay within my budget.

#### Acceptance Criteria

1. THE App SHALL provide a numeric input field that allows the user to define a Spending_Limit in the range 0.01 to 999,999,999.99 inclusive.
2. WHEN the user saves a Spending_Limit, THE App SHALL persist it to Local_Storage and restore it on subsequent page loads.
3. WHILE the Total_Balance is strictly greater than the Spending_Limit and a Spending_Limit is set, THE App SHALL apply a red visual warning style (e.g., red text or red border) to the Total_Balance display.
4. WHILE the Total_Balance is less than or equal to the Spending_Limit, THE App SHALL display the Total_Balance in its default (non-warning) style.
5. WHEN a Transaction is added or deleted and the Spending_Limit is set, THE App SHALL re-evaluate the warning condition and update the visual style accordingly within 1 second.
6. IF the user clears or resets the Spending_Limit to an empty or zero value, THEN THE App SHALL remove the warning style and treat no limit as active.
7. IF the user submits a Spending_Limit value that is negative, zero, non-numeric, or outside the valid range, THEN THE Validator SHALL display an error message adjacent to the Spending_Limit input and SHALL NOT persist the invalid value.

---

### Requirement 8: Dark / Light Mode Toggle

**User Story:** As a user, I want to switch between dark mode and light mode, so that I can use the app comfortably in different lighting environments.

#### Acceptance Criteria

1. THE App SHALL render a Theme_Toggle button fixed to the top-right corner of the viewport, visible and reachable at all scroll positions.
2. WHEN the user clicks the Theme_Toggle, THE App SHALL switch the active colour theme between dark mode and light mode, toggling a CSS class on the root element.
3. WHEN the user sets a theme preference, THE App SHALL persist the value "dark" or "light" to Local_Storage under a consistent key immediately.
4. WHEN the App initialises, THE App SHALL read the saved theme preference from Local_Storage and apply the corresponding CSS class to the root element before the first paint to prevent a flash of the default theme; IF no preference is saved, THE App SHALL default to light mode.
5. WHILE dark mode is active, THE App SHALL apply background and foreground colours that meet WCAG AA contrast ratio (minimum 4.5:1) for all App-rendered text elements.
6. WHILE light mode is active, THE App SHALL apply background and foreground colours that meet WCAG AA contrast ratio (minimum 4.5:1) for all App-rendered text elements.
7. IF Local_Storage is unavailable when reading or writing the theme preference, THE App SHALL default to light mode and continue operating without displaying an error specific to theme persistence.

---

### Requirement 9: Data Persistence

**User Story:** As a user, I want my data to be saved automatically, so that my transactions and settings are still available when I reopen the app.

#### Acceptance Criteria

1. THE App SHALL persist all Transactions to Local_Storage within the same synchronous operation as each add or delete action, before returning control to the event loop.
2. THE App SHALL persist the Spending_Limit to Local_Storage within the same synchronous operation as each set or clear action.
3. THE App SHALL persist the theme preference to Local_Storage within the same synchronous operation as each Theme_Toggle interaction.
4. WHEN the App initialises, THE App SHALL restore Transactions, Spending_Limit, and theme preference from Local_Storage before rendering any UI state; IF a key is absent or its value is unparseable, THE App SHALL substitute the corresponding default value (empty array for Transactions, no limit for Spending_Limit, light mode for theme) without aborting initialisation.
5. IF Local_Storage is unavailable (e.g., SecurityError), THEN THE App SHALL display a non-blocking warning banner visible to the user without requiring dismissal, leave all other UI elements interactive, and continue operating with in-memory data only for the current session.
6. IF a Local_Storage value for Transactions or Spending_Limit is present but corrupt or unparseable (e.g., invalid JSON), THEN THE App SHALL discard that value, substitute the default, and display the non-blocking warning banner defined in Criterion 5.

---

### Requirement 10: Responsive and Accessible Design

**User Story:** As a user, I want the app to work well on both desktop and mobile devices, so that I can track expenses on any device.

#### Acceptance Criteria

1. THE App SHALL use a single CSS file (css/style.css) with at least one media query breakpoint at a maximum viewport width of 600px to adapt layout for small screens.
2. WHILE the viewport width is at or below 600px, THE App SHALL render the Form, Total_Balance display, Sort_Control, Transaction_List, and Pie_Chart in a single-column vertical stack with no horizontal overflow.
3. THE App SHALL complete its initial render (excluding Chart.js CDN fetch time) within 3 seconds on a broadband connection of at least 10 Mbps.
4. THE App SHALL use semantic HTML5 elements (e.g., `<main>`, `<section>`, `<form>`, `<button>`) and include ARIA labels or roles on interactive controls that lack visible text labels.
5. THE App's entry point SHALL be a single index.html file at the project root, with exactly one `<link>` to css/style.css and exactly one `<script>` to js/script.js; no other CSS or JS files SHALL be linked locally.
6. ALL interactive elements (buttons, inputs, dropdowns) SHALL have a visible focus indicator (e.g., outline) to support keyboard navigation.
