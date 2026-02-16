// Accounts panel - checking, savings, investments, TSP
import { getState, addItem, updateItem, removeItem } from '../state.js';
import { showModal, closeModal, confirm } from './modal.js';
import { formGroup, numberInput, textInput, selectInput, toggleInput, getFormValues,
         formatCurrency, formatPercent, ACCOUNT_TYPE_OPTIONS, esc } from './forms.js';
import { ACCOUNT_ICONS } from '../data/career-presets.js';

export function renderAccounts() {
  const state = getState();
  const container = document.getElementById('panel-accounts');
  if (!container) return;

  const accounts = state.accounts || [];
  const totalBalance = accounts.reduce((sum, a) => sum + (a.balance || 0), 0);

  const content = container.querySelector('.accounts-content');
  content.innerHTML = `
    <div class="flex justify-between items-center mb-4">
      <div>
        <span class="text-sm text-muted">Total account balance:</span>
        <strong class="kpi-positive" style="font-size:18px; margin-left:8px;">${formatCurrency(totalBalance)}</strong>
      </div>
      <button class="btn btn-primary" id="add-account-btn">+ Add Account</button>
    </div>

    ${accounts.length > 0 ? `
      <div class="item-list">
        ${accounts.map(a => renderAccountCard(a)).join('')}
      </div>
    ` : `
      <div class="empty-state">
        <div class="empty-icon">&#x1F3E6;</div>
        <p>Add your bank accounts, savings, and investment accounts.</p>
        <button class="btn btn-primary" id="add-account-empty">+ Add Account</button>
      </div>
    `}
  `;

  // Wire buttons
  content.querySelector('#add-account-btn')?.addEventListener('click', () => showAccountModal());
  content.querySelector('#add-account-empty')?.addEventListener('click', () => showAccountModal());

  content.querySelectorAll('[data-edit-account]').forEach(btn => {
    btn.addEventListener('click', () => showAccountModal(btn.dataset.editAccount));
  });
  content.querySelectorAll('[data-delete-account]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const ok = await confirm('Delete Account', 'Remove this account?');
      if (ok) removeItem('accounts', btn.dataset.deleteAccount);
    });
  });
}

function renderAccountCard(account) {
  const icon = ACCOUNT_ICONS[account.type] || ACCOUNT_ICONS.custom;
  const typeLabel = ACCOUNT_TYPE_OPTIONS.find(o => o.value === account.type)?.label || account.type;
  const isTSP = account.type?.startsWith('tsp_');
  const isRetirement = isTSP || account.type?.startsWith('ira_') || account.type === '401k';

  return `
    <div class="item-card">
      <div class="item-icon" style="background: ${isRetirement ? 'var(--military-light)' : 'var(--accent-light)'}; color: ${isRetirement ? 'var(--military)' : 'var(--accent)'};">${icon}</div>
      <div class="item-body">
        <div class="item-name">
          ${esc(account.name)}
          ${account.isDefault ? '<span class="badge badge-info">DEFAULT</span>' : ''}
          ${isTSP ? '<span class="badge badge-military">TSP</span>' : ''}
        </div>
        <div class="item-detail">
          ${typeLabel}
          ${account.interestRate ? ` &middot; ${(account.interestRate * 100).toFixed(2)}% APY` : ''}
          ${account.monthlyContribution ? ` &middot; +${formatCurrency(account.monthlyContribution)}/mo auto` : ''}
          ${account.employerMatch ? ` &middot; ${(account.employerMatch * 100).toFixed(0)}% match up to ${account.employerMatchLimit}%` : ''}
        </div>
      </div>
      <div class="item-amount" style="color: var(--text-primary);">${formatCurrency(account.balance)}</div>
      <div class="item-actions">
        <button class="btn btn-ghost btn-sm" data-edit-account="${account.id}">Edit</button>
        <button class="btn btn-ghost btn-sm" data-delete-account="${account.id}">&#x2715;</button>
      </div>
    </div>
  `;
}

function showAccountModal(editId = null) {
  const state = getState();
  const existing = editId ? state.accounts.find(a => a.id === editId) : null;
  const isEdit = !!existing;

  const defaults = existing || {
    name: '',
    type: 'checking',
    balance: '',
    interestRate: '',
    monthlyContribution: '',
    isDefault: state.accounts.length === 0,
    employerMatch: '',
    employerMatchLimit: '',
  };

  const body = `
    ${formGroup('Account Name', textInput('name', defaults.name, 'e.g., USAA Checking'))}
    <div class="form-row">
      ${formGroup('Account Type', selectInput('type', ACCOUNT_TYPE_OPTIONS, defaults.type))}
      ${formGroup('Current Balance ($)', numberInput('balance', defaults.balance, '0', 'step="100"'))}
    </div>
    <div class="form-row">
      ${formGroup('Interest/Return Rate (% APY)', numberInput('interestRate', defaults.interestRate ? (defaults.interestRate * 100).toFixed(2) : '', '0', 'step="0.01"'),
        'Leave blank for investment accounts to use global expected return')}
      ${formGroup('Monthly Auto-Contribution ($)', numberInput('monthlyContribution', defaults.monthlyContribution, '0', 'step="50"'),
        'Auto-transfer from default account (enforces annual limits for retirement accounts)')}
    </div>
    <div class="form-row">
      ${formGroup('Employer Match Rate', numberInput('employerMatch', defaults.employerMatch ? (defaults.employerMatch * 100).toFixed(0) : '', '0', 'step="10" min="0" max="200"'),
        'Employer match as % (e.g., 100 = dollar-for-dollar, 50 = 50 cents per dollar)')}
      ${formGroup('Match Up To (% of salary)', numberInput('employerMatchLimit', defaults.employerMatchLimit, '0', 'step="1" min="0" max="100"'),
        'Employer matches contributions up to this % of your gross salary')}
    </div>
    ${formGroup('', toggleInput('isDefault', defaults.isDefault, 'Default account (receives income deposits)'),
      'Income minus expenses goes into this account')}
  `;

  showModal({
    title: isEdit ? 'Edit Account' : 'Add Account',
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
            monthlyContribution: values.monthlyContribution || 0,
            isDefault: values.isDefault,
            employerMatch: values.employerMatch ? values.employerMatch / 100 : 0,
            employerMatchLimit: values.employerMatchLimit || 0,
          };

          // If setting as default, unset others
          if (data.isDefault) {
            for (const acct of state.accounts) {
              if (acct.id !== editId && acct.isDefault) {
                updateItem('accounts', acct.id, { isDefault: false });
              }
            }
          }

          if (isEdit) {
            updateItem('accounts', editId, data);
          } else {
            addItem('accounts', data);
          }
          closeModal();
        },
      },
    ],
  });
}
