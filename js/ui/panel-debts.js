// Debts panel - credit cards, loans, payoff strategies
import { getState, addItem, updateItem, removeItem, updateState } from '../state.js';
import { showModal, closeModal, confirm } from './modal.js';
import { formGroup, numberInput, textInput, selectInput, monthInput, getFormValues,
         formatCurrency, formatPercent, DEBT_TYPE_OPTIONS, esc } from './forms.js';

const DEBT_ICONS = {
  credit_card: '\u{1F4B3}',
  student_loan: '\u{1F393}',
  auto_loan: '\u{1F697}',
  personal_loan: '\u{1F4B5}',
  mortgage: '\u{1F3E0}',
  custom: '\u{1F4CB}',
};

const STRATEGY_OPTIONS = [
  { value: 'avalanche', label: 'Avalanche (highest interest first)' },
  { value: 'snowball', label: 'Snowball (smallest balance first)' },
];

export function renderDebts() {
  const state = getState();
  const container = document.getElementById('panel-debts');
  if (!container) return;

  const debts = state.debts || [];
  const strategy = state.debtStrategy || { method: 'avalanche', extraMonthly: 0 };

  const totalDebt = debts.reduce((sum, d) => sum + (d.balance || 0), 0);
  const weightedAPR = totalDebt > 0
    ? debts.reduce((sum, d) => sum + (d.balance || 0) * (d.interestRate || 0), 0) / totalDebt
    : 0;

  const content = container.querySelector('.debts-content');
  content.innerHTML = `
    <div class="flex justify-between items-center mb-4">
      <div>
        <span class="text-sm text-muted">Total debt:</span>
        <strong class="kpi-negative" style="font-size:18px; margin-left:8px;">${formatCurrency(totalDebt)}</strong>
        ${totalDebt > 0 ? `<span class="text-xs text-muted" style="margin-left:6px;">avg ${(weightedAPR * 100).toFixed(1)}% APR</span>` : ''}
      </div>
      <button class="btn btn-primary" id="add-debt-btn">+ Add Debt</button>
    </div>

    ${debts.length > 0 ? `
      <div class="card mb-4" style="padding: 14px;">
        <div class="form-row">
          <div>
            ${formGroup('Payoff Strategy', selectInput('strategy', STRATEGY_OPTIONS, strategy.method))}
          </div>
          <div>
            ${formGroup('Extra Monthly Payment ($)', numberInput('extraMonthly', strategy.extraMonthly, '0', 'step="50"'),
              'Amount above minimums to put toward debt')}
          </div>
        </div>
      </div>

      <div class="item-list">
        ${debts.map(d => renderDebtCard(d)).join('')}
      </div>
    ` : `
      <div class="empty-state">
        <div class="empty-icon">&#x1F4B3;</div>
        <p>No debts tracked. Add credit cards, student loans, or other debts to model payoff.</p>
        <button class="btn btn-primary" id="add-debt-empty">+ Add Debt</button>
      </div>
    `}
  `;

  // Wire strategy controls
  const strategySelect = content.querySelector('[name="strategy"]');
  const extraInput = content.querySelector('[name="extraMonthly"]');

  if (strategySelect) {
    strategySelect.addEventListener('change', () => {
      updateState(s => ({
        ...s,
        debtStrategy: { ...s.debtStrategy, method: strategySelect.value },
      }));
    });
  }
  if (extraInput) {
    extraInput.addEventListener('change', () => {
      updateState(s => ({
        ...s,
        debtStrategy: { ...s.debtStrategy, extraMonthly: Number(extraInput.value) || 0 },
      }));
    });
  }

  // Wire buttons
  content.querySelector('#add-debt-btn')?.addEventListener('click', () => showDebtModal());
  content.querySelector('#add-debt-empty')?.addEventListener('click', () => showDebtModal());

  content.querySelectorAll('[data-edit-debt]').forEach(btn => {
    btn.addEventListener('click', () => showDebtModal(btn.dataset.editDebt));
  });
  content.querySelectorAll('[data-delete-debt]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const ok = await confirm('Delete Debt', 'Remove this debt?');
      if (ok) removeItem('debts', btn.dataset.deleteDebt);
    });
  });
}

function renderDebtCard(debt) {
  const icon = DEBT_ICONS[debt.type] || DEBT_ICONS.custom;
  const typeLabel = DEBT_TYPE_OPTIONS.find(o => o.value === debt.type)?.label || debt.type;
  const monthlyInterest = (debt.balance || 0) * (debt.interestRate || 0) / 12;

  return `
    <div class="item-card">
      <div class="item-icon" style="background: var(--danger-light); color: var(--danger);">${icon}</div>
      <div class="item-body">
        <div class="item-name">${esc(debt.name)}</div>
        <div class="item-detail">
          ${typeLabel}
          &middot; ${(debt.interestRate * 100).toFixed(1)}% APR
          ${debt.minimumPayment ? ` &middot; ${formatCurrency(debt.minimumPayment)} min/mo` : ''}
          ${debt.repaymentPlan && debt.repaymentPlan !== 'standard' ? ` &middot; <span class="badge badge-info">${debt.repaymentPlan.toUpperCase()}</span>` : ''}
          ${debt.repaymentPlan === 'pslf' ? ` &middot; <span class="badge badge-success">${debt.pslfPayments || 0}/120 PSLF</span>` : ''}
          ${debt.employerType ? ` &middot; ${debt.employerType}` : ''}
        </div>
      </div>
      <div style="text-align: right;">
        <div class="item-amount kpi-negative">${formatCurrency(debt.balance)}</div>
        <div class="text-xs text-muted">${formatCurrency(monthlyInterest)}/mo interest</div>
      </div>
      <div class="item-actions">
        <button class="btn btn-ghost btn-sm" data-edit-debt="${debt.id}">Edit</button>
        <button class="btn btn-ghost btn-sm" data-delete-debt="${debt.id}">&#x2715;</button>
      </div>
    </div>
  `;
}

function showDebtModal(editId = null) {
  const state = getState();
  const existing = editId ? state.debts.find(d => d.id === editId) : null;
  const isEdit = !!existing;

  const defaults = existing || {
    name: '',
    type: 'credit_card',
    balance: '',
    interestRate: '',
    minimumPayment: '',
    repaymentPlan: '',
    employerType: '',
    startDate: state.settings.startDate,
    refinanceDate: '',
    refinanceRate: '',
    refinanceTerm: '',
  };

  const repaymentOptions = [
    { value: '', label: 'N/A' },
    { value: 'standard', label: 'Standard (10-yr fixed)' },
    { value: 'idr_save', label: 'SAVE Plan' },
    { value: 'idr_paye', label: 'PAYE' },
    { value: 'idr_ibr', label: 'IBR' },
    { value: 'idr_icr', label: 'ICR' },
    { value: 'pslf', label: 'PSLF Track (IDR + qualifying employer)' },
  ];

  const employerTypeOptions = [
    { value: '', label: 'N/A' },
    { value: 'government', label: 'Government' },
    { value: 'nonprofit', label: 'Nonprofit / 501(c)(3)' },
    { value: 'military', label: 'Military' },
    { value: 'va', label: 'VA / Federal' },
    { value: 'public_hospital', label: 'Public Hospital' },
    { value: 'private', label: 'Private (not qualifying)' },
  ];

  const body = `
    ${formGroup('Debt Name', textInput('name', defaults.name, 'e.g., Chase Sapphire'))}
    <div class="form-row">
      ${formGroup('Type', selectInput('type', DEBT_TYPE_OPTIONS, defaults.type))}
      ${formGroup('Current Balance ($)', numberInput('balance', defaults.balance, '0', 'step="100"'))}
    </div>
    <div class="form-row">
      ${formGroup('Interest Rate (% APR)', numberInput('interestRate', defaults.interestRate ? (defaults.interestRate * 100).toFixed(2) : '', '0', 'step="0.01"'))}
      ${formGroup('Min. Monthly Payment ($)', numberInput('minimumPayment', defaults.minimumPayment, '0', 'step="10"'),
        'Leave 0 for auto-calculated (IDR plans calculate from income)')}
    </div>
    <div class="form-row">
      ${formGroup('Repayment Plan', selectInput('repaymentPlan', repaymentOptions, defaults.repaymentPlan),
        'For student loans — IDR plans auto-calculate payment from income')}
      ${formGroup('Employer Type (for PSLF)', selectInput('employerType', employerTypeOptions, defaults.employerType),
        'Required for PSLF qualifying payment tracking')}
    </div>
    <div class="form-row">
      ${formGroup('Start Date', monthInput('startDate', defaults.startDate))}
      ${formGroup('PSLF Payments Made', numberInput('pslfPayments', defaults.pslfPayments || existing?.pslfPayments || 0, '0', 'step="1" min="0" max="120"'),
        'Number of qualifying payments already made (0-120)')}
    </div>
    <div style="border-top: 1px solid var(--border); margin-top: 12px; padding-top: 12px;">
      <div class="text-sm text-muted mb-3" style="font-weight: 600;">Refinance Options</div>
      <div class="form-row">
        ${formGroup('Refinance Date', monthInput('refinanceDate', defaults.refinanceDate),
          'When to refinance (leave blank to skip)')}
        ${formGroup('New Rate (% APR)', numberInput('refinanceRate', defaults.refinanceRate ? (defaults.refinanceRate * 100).toFixed(2) : '', '0', 'step="0.01"'))}
      </div>
    </div>
  `;

  showModal({
    title: isEdit ? 'Edit Debt' : 'Add Debt',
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
            type: values.type,
            balance: values.balance || 0,
            interestRate: values.interestRate ? values.interestRate / 100 : 0,
            minimumPayment: values.minimumPayment || 0,
            repaymentPlan: values.repaymentPlan || '',
            employerType: values.employerType || '',
            pslfPayments: values.pslfPayments || 0,
            startDate: values.startDate || '',
            refinanceDate: values.refinanceDate || '',
            refinanceRate: values.refinanceRate ? values.refinanceRate / 100 : 0,
          };
          if (isEdit) {
            updateItem('debts', editId, data);
          } else {
            addItem('debts', data);
          }
          closeModal();
        },
      },
    ],
  });
}
