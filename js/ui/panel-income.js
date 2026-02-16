// Income streams panel
import { getState, addItem, updateItem, removeItem } from '../state.js';
import { showModal, closeModal, confirm } from './modal.js';
import { formGroup, numberInput, textInput, selectInput, monthInput, toggleInput, getFormValues,
         formatCurrency, INCOME_TYPE_OPTIONS, FREQUENCY_OPTIONS, esc } from './forms.js';
import { CATEGORY_ICONS } from '../data/career-presets.js';

const INCOME_ICONS = {
  salary: '\u{1F4B0}',
  moonlighting: '\u{1F319}',
  guard_drill: '\u{2B50}',
  guard_annual_training: '\u{1F396}',
  bah: '\u{1F3E0}',
  bas: '\u{1F372}',
  mdssp_stipend: '\u{1F3EB}',
  special_pay: '\u{1F4B8}',
  custom: '\u{1F4B5}',
};

export function renderIncome() {
  const state = getState();
  const container = document.getElementById('panel-income');
  if (!container) return;

  const streams = state.incomeStreams || [];

  // Group by taxable vs tax-free
  const taxable = streams.filter(s => s.isTaxable !== false);
  const taxFree = streams.filter(s => s.isTaxable === false);

  const totalMonthly = streams.reduce((sum, s) => sum + getMonthlyDisplayAmount(s), 0);

  container.querySelector('.income-content').innerHTML = `
    <div class="flex justify-between items-center mb-4">
      <div>
        <span class="text-sm text-muted">Total monthly income:</span>
        <strong class="kpi-positive" style="font-size:18px; margin-left:8px;">${formatCurrency(totalMonthly)}</strong>
        <span class="text-xs text-muted">/mo</span>
      </div>
      <button class="btn btn-primary" id="add-income-btn">+ Add Income</button>
    </div>

    ${taxable.length > 0 ? `
      <h4 class="text-sm text-muted mb-3" style="text-transform:uppercase; letter-spacing:0.05em;">Taxable Income</h4>
      <div class="item-list mb-4">
        ${taxable.map(s => renderIncomeCard(s)).join('')}
      </div>
    ` : ''}

    ${taxFree.length > 0 ? `
      <h4 class="text-sm text-muted mb-3" style="text-transform:uppercase; letter-spacing:0.05em;">Tax-Free Income</h4>
      <div class="item-list mb-4">
        ${taxFree.map(s => renderIncomeCard(s)).join('')}
      </div>
    ` : ''}

    ${streams.length === 0 ? `
      <div class="empty-state">
        <div class="empty-icon">&#x1F4B0;</div>
        <p>No income streams yet. Add your salary, military pay, or other income sources.</p>
        <button class="btn btn-primary" id="add-income-empty">+ Add Income</button>
      </div>
    ` : ''}
  `;

  // Wire add buttons
  container.querySelector('#add-income-btn')?.addEventListener('click', () => showIncomeModal());
  container.querySelector('#add-income-empty')?.addEventListener('click', () => showIncomeModal());

  // Wire edit/delete on cards
  container.querySelectorAll('[data-edit-income]').forEach(btn => {
    btn.addEventListener('click', () => showIncomeModal(btn.dataset.editIncome));
  });
  container.querySelectorAll('[data-delete-income]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const ok = await confirm('Delete Income', 'Remove this income stream?');
      if (ok) removeItem('incomeStreams', btn.dataset.deleteIncome);
    });
  });
}

function renderIncomeCard(stream) {
  const icon = INCOME_ICONS[stream.type] || INCOME_ICONS.custom;
  const amount = getMonthlyDisplayAmount(stream);
  const freqLabel = stream.frequency === 'monthly' ? '/mo' :
    stream.frequency === 'annual' ? '/yr' : `/${stream.frequency}`;
  const taxBadge = stream.isTaxable === false
    ? '<span class="badge badge-tax-free">TAX-FREE</span>'
    : '';
  const militaryBadge = ['guard_drill', 'guard_annual_training', 'bah', 'bas', 'mdssp_stipend', 'special_pay'].includes(stream.type)
    ? '<span class="badge badge-military">MILITARY</span>'
    : '';
  const seBadge = stream.is1099
    ? '<span class="badge badge-warning">1099</span>'
    : '';

  return `
    <div class="item-card">
      <div class="item-icon" style="background: var(--accent-light); color: var(--accent);">${icon}</div>
      <div class="item-body">
        <div class="item-name">${esc(stream.name)} ${taxBadge} ${militaryBadge} ${seBadge}</div>
        <div class="item-detail">
          ${formatCurrency(stream.amount)}${freqLabel}
          ${stream.annualRaise ? ` &middot; +${stream.annualRaise}%/yr` : ''}
          ${stream.startDate ? ` &middot; from ${stream.startDate}` : ''}
          ${stream.endDate ? ` to ${stream.endDate}` : ''}
        </div>
      </div>
      <div class="item-amount kpi-positive">${formatCurrency(amount)}<span class="text-xs text-muted">/mo</span></div>
      <div class="item-actions">
        <button class="btn btn-ghost btn-sm" data-edit-income="${stream.id}">Edit</button>
        <button class="btn btn-ghost btn-sm" data-delete-income="${stream.id}">&#x2715;</button>
      </div>
    </div>
  `;
}

function getMonthlyDisplayAmount(stream) {
  const amount = stream.amount || 0;
  switch (stream.frequency) {
    case 'annual': return amount / 12;
    case 'quarterly': return amount / 3;
    case 'biweekly': return amount * 26 / 12;
    default: return amount;
  }
}

function showIncomeModal(editId = null) {
  const state = getState();
  const existing = editId ? state.incomeStreams.find(s => s.id === editId) : null;
  const isEdit = !!existing;

  const defaults = existing || {
    name: '',
    type: 'salary',
    amount: '',
    frequency: 'monthly',
    isTaxable: true,
    is1099: false,
    annualRaise: '',
    startDate: state.settings.startDate,
    endDate: '',
    linkedPhaseId: '',
  };

  const phaseOptions = [
    { value: '', label: 'None (use date range)' },
    ...(state.careerPhases || []).map(p => ({ value: p.id, label: p.label })),
  ];

  const body = `
    ${formGroup('Name', textInput('name', defaults.name, 'e.g., Resident Salary'))}
    <div class="form-row">
      ${formGroup('Type', selectInput('type', INCOME_TYPE_OPTIONS, defaults.type))}
      ${formGroup('Frequency', selectInput('frequency', FREQUENCY_OPTIONS, defaults.frequency))}
    </div>
    <div class="form-row">
      ${formGroup('Amount ($)', numberInput('amount', defaults.amount, '0', 'step="50"'))}
      ${formGroup('Annual Raise (%)', numberInput('annualRaise', defaults.annualRaise, '0', 'step="0.5"'))}
    </div>
    <div class="form-row">
      ${formGroup('Start Date', monthInput('startDate', defaults.startDate))}
      ${formGroup('End Date (optional)', monthInput('endDate', defaults.endDate))}
    </div>
    ${formGroup('Link to Career Phase', selectInput('linkedPhaseId', phaseOptions, defaults.linkedPhaseId || ''),
      'If linked, income is active only during that career phase')}
    <div class="form-row">
      <div>
        ${formGroup('', toggleInput('isTaxable', defaults.isTaxable !== false, 'Taxable income'),
          'Uncheck for tax-free income (BAH, BAS, etc.)')}
      </div>
      <div>
        ${formGroup('', toggleInput('is1099', defaults.is1099 === true, '1099 / Self-employed'),
          'Check for moonlighting / independent contractor (adds SE tax)')}
      </div>
    </div>
  `;

  showModal({
    title: isEdit ? 'Edit Income Stream' : 'Add Income Stream',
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
            amount: values.amount || 0,
            frequency: values.frequency,
            isTaxable: values.isTaxable,
            is1099: values.is1099 || false,
            annualRaise: values.annualRaise || 0,
            startDate: values.startDate || '',
            endDate: values.endDate || '',
            linkedPhaseId: values.linkedPhaseId || null,
          };
          if (isEdit) {
            updateItem('incomeStreams', editId, data);
          } else {
            addItem('incomeStreams', data);
          }
          closeModal();
        },
      },
    ],
  });
}
