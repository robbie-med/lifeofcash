// Reusable form field generators

/**
 * Create a form group with label and input.
 */
export function formGroup(label, inputHtml, helpText = '') {
  return `
    <div class="form-group">
      <label class="form-label">${label}</label>
      ${inputHtml}
      ${helpText ? `<div class="form-help">${helpText}</div>` : ''}
    </div>
  `;
}

export function textInput(name, value = '', placeholder = '', attrs = '') {
  return `<input type="text" name="${name}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${attrs}>`;
}

export function numberInput(name, value = '', placeholder = '', attrs = '') {
  const val = value === 0 ? '0' : (value || '');
  return `<input type="number" name="${name}" value="${esc(String(val))}" placeholder="${esc(placeholder)}" ${attrs}>`;
}

export function monthInput(name, value = '') {
  return `<input type="month" name="${name}" value="${esc(value)}">`;
}

export function selectInput(name, options, selectedValue = '') {
  const opts = options.map(opt => {
    const val = typeof opt === 'object' ? opt.value : opt;
    const label = typeof opt === 'object' ? opt.label : opt;
    const selected = String(val) === String(selectedValue) ? 'selected' : '';
    return `<option value="${esc(val)}" ${selected}>${esc(label)}</option>`;
  }).join('');
  return `<select name="${name}">${opts}</select>`;
}

export function toggleInput(name, checked = false, label = '') {
  return `
    <div class="toggle-wrap">
      <label class="toggle">
        <input type="checkbox" name="${name}" ${checked ? 'checked' : ''}>
        <span class="toggle-slider"></span>
      </label>
      ${label ? `<span class="toggle-label">${label}</span>` : ''}
    </div>
  `;
}

export function textareaInput(name, value = '', placeholder = '', rows = 3) {
  return `<textarea name="${name}" placeholder="${esc(placeholder)}" rows="${rows}">${esc(value)}</textarea>`;
}

/**
 * Get all form values from a container element.
 */
export function getFormValues(container) {
  const values = {};
  const inputs = container.querySelectorAll('input, select, textarea');
  for (const input of inputs) {
    if (!input.name) continue;
    if (input.type === 'checkbox') {
      values[input.name] = input.checked;
    } else if (input.type === 'number') {
      values[input.name] = input.value === '' ? null : Number(input.value);
    } else {
      values[input.name] = input.value;
    }
  }
  return values;
}

/**
 * Format a number as currency.
 */
export function formatCurrency(n, decimals = 0) {
  if (n == null || isNaN(n)) return '$0';
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  return sign + '$' + abs.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/**
 * Format a number as percentage.
 */
export function formatPercent(n, decimals = 1) {
  if (n == null || isNaN(n)) return '0%';
  return (n * 100).toFixed(decimals) + '%';
}

/**
 * Format a month string "2026-03" to "Mar 2026".
 */
export function formatMonthLabel(monthStr) {
  if (!monthStr) return '';
  const [y, m] = monthStr.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[m - 1]} ${y}`;
}

/**
 * Escape HTML entities.
 */
export function esc(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Frequency options for dropdowns.
 */
export const FREQUENCY_OPTIONS = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'annual', label: 'Annual' },
  { value: 'once', label: 'One-time' },
];

/**
 * Income type options.
 */
export const INCOME_TYPE_OPTIONS = [
  { value: 'salary', label: 'Salary' },
  { value: 'moonlighting', label: 'Moonlighting' },
  { value: 'guard_drill', label: 'Guard Drill Pay' },
  { value: 'guard_annual_training', label: 'Guard Annual Training' },
  { value: 'bah', label: 'BAH (Housing Allowance)' },
  { value: 'bas', label: 'BAS (Subsistence)' },
  { value: 'mdssp_stipend', label: 'MDSSP Stipend' },
  { value: 'special_pay', label: 'Special/Incentive Pay' },
  { value: 'custom', label: 'Other' },
];

/**
 * Expense category options.
 */
export const EXPENSE_CATEGORY_OPTIONS = [
  { value: 'housing', label: 'Housing' },
  { value: 'food', label: 'Food & Groceries' },
  { value: 'transport', label: 'Transportation' },
  { value: 'utilities', label: 'Utilities' },
  { value: 'insurance', label: 'Insurance' },
  { value: 'pets', label: 'Pets' },
  { value: 'medical', label: 'Medical/Health' },
  { value: 'education', label: 'Education/Professional' },
  { value: 'entertainment', label: 'Entertainment' },
  { value: 'personal', label: 'Personal' },
  { value: 'custom', label: 'Other' },
];

/**
 * Account type options.
 */
export const ACCOUNT_TYPE_OPTIONS = [
  { value: 'checking', label: 'Checking' },
  { value: 'savings', label: 'Savings / HYSA' },
  { value: 'money_market', label: 'Money Market' },
  { value: 'brokerage', label: 'Brokerage' },
  { value: 'tsp_traditional', label: 'TSP (Traditional)' },
  { value: 'tsp_roth', label: 'TSP (Roth)' },
  { value: 'ira_traditional', label: 'IRA (Traditional)' },
  { value: 'ira_roth', label: 'IRA (Roth)' },
  { value: '401k', label: '401(k)' },
  { value: '403b', label: '403(b)' },
  { value: 'hsa', label: 'HSA' },
  { value: 'custom', label: 'Other' },
];

/**
 * Debt type options.
 */
export const DEBT_TYPE_OPTIONS = [
  { value: 'credit_card', label: 'Credit Card' },
  { value: 'student_loan', label: 'Student Loan' },
  { value: 'auto_loan', label: 'Auto Loan' },
  { value: 'personal_loan', label: 'Personal Loan' },
  { value: 'mortgage', label: 'Mortgage' },
  { value: 'custom', label: 'Other' },
];
