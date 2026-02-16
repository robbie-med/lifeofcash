// Expenses panel - category-based expense management
import { getState, addItem, updateItem, removeItem } from '../state.js';
import { showModal, closeModal, confirm } from './modal.js';
import { formGroup, numberInput, textInput, selectInput, monthInput, toggleInput, getFormValues,
         formatCurrency, EXPENSE_CATEGORY_OPTIONS, FREQUENCY_OPTIONS, esc } from './forms.js';
import { CATEGORY_ICONS, MEDICAL_EXPENSE_PRESETS } from '../data/career-presets.js';

export function renderExpenses() {
  const state = getState();
  const container = document.getElementById('panel-expenses');
  if (!container) return;

  const expenses = state.expenses || [];

  // Group by category
  const byCategory = {};
  for (const exp of expenses) {
    const cat = exp.category || 'custom';
    if (!byCategory[cat]) byCategory[cat] = [];
    byCategory[cat].push(exp);
  }

  const totalMonthly = expenses.reduce((sum, e) => sum + getMonthlyExpenseAmount(e), 0);

  const content = container.querySelector('.expenses-content');
  content.innerHTML = `
    <div class="flex justify-between items-center mb-4">
      <div>
        <span class="text-sm text-muted">Total monthly expenses:</span>
        <strong class="kpi-negative" style="font-size:18px; margin-left:8px;">${formatCurrency(totalMonthly)}</strong>
        <span class="text-xs text-muted">/mo</span>
      </div>
      <div class="flex gap-2">
        <button class="btn btn-secondary" id="add-medical-expenses-btn">+ Medical Presets</button>
        <button class="btn btn-primary" id="add-expense-btn">+ Add Expense</button>
      </div>
    </div>

    ${Object.keys(byCategory).length > 0 ? Object.entries(byCategory).map(([cat, exps]) => {
      const icon = CATEGORY_ICONS[cat] || CATEGORY_ICONS.custom;
      const catTotal = exps.reduce((s, e) => s + getMonthlyExpenseAmount(e), 0);
      const catLabel = EXPENSE_CATEGORY_OPTIONS.find(o => o.value === cat)?.label || cat;
      return `
        <div class="mb-4">
          <div class="flex justify-between items-center mb-3">
            <h4 class="text-sm" style="text-transform:uppercase; letter-spacing:0.05em; color: var(--text-muted);">
              ${icon} ${catLabel}
            </h4>
            <span class="text-sm font-mono" style="color: var(--danger);">${formatCurrency(catTotal)}/mo</span>
          </div>
          <div class="item-list">
            ${exps.map(e => renderExpenseCard(e)).join('')}
          </div>
        </div>
      `;
    }).join('') : `
      <div class="empty-state">
        <div class="empty-icon">&#x1F4CB;</div>
        <p>No expenses yet. Add your recurring expenses like rent, groceries, insurance, etc.</p>
        <button class="btn btn-primary" id="add-expense-empty">+ Add Expense</button>
      </div>
    `}
  `;

  // Wire buttons
  content.querySelector('#add-expense-btn')?.addEventListener('click', () => showExpenseModal());
  content.querySelector('#add-expense-empty')?.addEventListener('click', () => showExpenseModal());
  content.querySelector('#add-medical-expenses-btn')?.addEventListener('click', showMedicalPresetsModal);

  content.querySelectorAll('[data-edit-expense]').forEach(btn => {
    btn.addEventListener('click', () => showExpenseModal(btn.dataset.editExpense));
  });
  content.querySelectorAll('[data-delete-expense]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const ok = await confirm('Delete Expense', 'Remove this expense?');
      if (ok) removeItem('expenses', btn.dataset.deleteExpense);
    });
  });
}

function renderExpenseCard(expense) {
  const icon = CATEGORY_ICONS[expense.category] || CATEGORY_ICONS.custom;
  const monthly = getMonthlyExpenseAmount(expense);
  const freqLabel = expense.frequency === 'monthly' ? '/mo' :
    expense.frequency === 'annual' ? '/yr' :
    expense.frequency === 'once' ? 'one-time' : `/${expense.frequency}`;

  return `
    <div class="item-card">
      <div class="item-icon" style="background: var(--danger-light); color: var(--danger);">${icon}</div>
      <div class="item-body">
        <div class="item-name">${esc(expense.name)}</div>
        <div class="item-detail">
          ${formatCurrency(expense.amount)}${freqLabel}
          ${expense.inflationAdjusted ? ' &middot; inflation-adjusted' : ''}
          ${expense.startDate ? ` &middot; from ${expense.startDate}` : ''}
          ${expense.endDate ? ` to ${expense.endDate}` : ''}
        </div>
      </div>
      <div class="item-amount kpi-negative">${monthly > 0 ? formatCurrency(monthly) : formatCurrency(expense.amount)}${monthly > 0 ? '<span class="text-xs text-muted">/mo</span>' : ''}</div>
      <div class="item-actions">
        <button class="btn btn-ghost btn-sm" data-edit-expense="${expense.id}">Edit</button>
        <button class="btn btn-ghost btn-sm" data-delete-expense="${expense.id}">&#x2715;</button>
      </div>
    </div>
  `;
}

function getMonthlyExpenseAmount(expense) {
  const amount = expense.amount || 0;
  switch (expense.frequency) {
    case 'monthly': return amount;
    case 'annual': return amount / 12;
    case 'quarterly': return amount / 3;
    case 'once': return 0; // one-time doesn't count toward monthly
    default: return amount;
  }
}

function showExpenseModal(editId = null) {
  const state = getState();
  const existing = editId ? state.expenses.find(e => e.id === editId) : null;
  const isEdit = !!existing;

  const defaults = existing || {
    name: '',
    category: 'housing',
    amount: '',
    frequency: 'monthly',
    inflationAdjusted: true,
    startDate: state.settings.startDate,
    endDate: '',
  };

  const body = `
    ${formGroup('Name', textInput('name', defaults.name, 'e.g., Rent'))}
    <div class="form-row">
      ${formGroup('Category', selectInput('category', EXPENSE_CATEGORY_OPTIONS, defaults.category))}
      ${formGroup('Frequency', selectInput('frequency', FREQUENCY_OPTIONS, defaults.frequency))}
    </div>
    ${formGroup('Amount ($)', numberInput('amount', defaults.amount, '0', 'step="10"'))}
    <div class="form-row">
      ${formGroup('Start Date', monthInput('startDate', defaults.startDate))}
      ${formGroup('End Date (optional)', monthInput('endDate', defaults.endDate))}
    </div>
    ${formGroup('', toggleInput('inflationAdjusted', defaults.inflationAdjusted !== false, 'Adjust for inflation'),
      `Uses the global inflation rate (${(state.settings.inflationRate * 100).toFixed(1)}%)`)}
  `;

  showModal({
    title: isEdit ? 'Edit Expense' : 'Add Expense',
    body,
    buttons: [
      { label: 'Cancel', class: 'btn-secondary', action: 'cancel', onClick: () => closeModal() },
      {
        label: isEdit ? 'Save' : 'Add',
        class: 'btn-primary',
        action: 'save',
        onClick: (modal) => {
          const values = getFormValues(modal);
          if (!values.name?.trim()) {
            modal.querySelector('[name="name"]').focus();
            return;
          }
          const data = {
            name: values.name.trim(),
            category: values.category,
            amount: values.amount || 0,
            frequency: values.frequency,
            inflationAdjusted: values.inflationAdjusted,
            startDate: values.startDate || '',
            endDate: values.endDate || '',
          };
          if (isEdit) {
            updateItem('expenses', editId, data);
          } else {
            addItem('expenses', data);
          }
          closeModal();
        },
      },
    ],
  });
}

function showMedicalPresetsModal() {
  const state = getState();
  const existingNames = new Set(state.expenses.map(e => e.name));

  const body = `
    <p class="text-sm text-muted mb-3">Select medical career expenses to add. Already-added items are checked.</p>
    <div style="max-height: 400px; overflow-y: auto;">
      ${MEDICAL_EXPENSE_PRESETS.map((preset, i) => {
        const exists = existingNames.has(preset.name);
        return `
          <label class="item-card" style="cursor: pointer; ${exists ? 'opacity: 0.5;' : ''}">
            <input type="checkbox" name="preset-${i}" ${exists ? 'checked disabled' : ''} style="width: auto; margin-right: 8px;">
            <div class="item-body">
              <div class="item-name">${preset.name}</div>
              <div class="item-detail">${preset.note || ''} &middot; ${preset.frequency}</div>
            </div>
            <div class="item-amount" style="color: var(--danger);">${formatCurrency(preset.amount)}</div>
          </label>
        `;
      }).join('')}
    </div>
  `;

  showModal({
    title: 'Add Medical Career Expenses',
    body,
    buttons: [
      { label: 'Cancel', class: 'btn-secondary', action: 'cancel', onClick: () => closeModal() },
      {
        label: 'Add Selected',
        class: 'btn-primary',
        action: 'save',
        onClick: (modal) => {
          MEDICAL_EXPENSE_PRESETS.forEach((preset, i) => {
            const cb = modal.querySelector(`[name="preset-${i}"]`);
            if (cb && cb.checked && !cb.disabled) {
              addItem('expenses', {
                name: preset.name,
                category: preset.category,
                amount: preset.amount,
                frequency: preset.frequency,
                inflationAdjusted: false,
                startDate: '',
                endDate: '',
              });
            }
          });
          closeModal();
        },
      },
    ],
  });
}
