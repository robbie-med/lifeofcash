// Household panel - spouse income, filing strategy, household size, insurance needs
import { getState, updateSettings, addItem } from '../state.js';
import { showModal, closeModal } from './modal.js';
import { formGroup, numberInput, textInput, selectInput, toggleInput, getFormValues,
         formatCurrency, INCOME_TYPE_OPTIONS, FREQUENCY_OPTIONS, esc } from './forms.js';
import { saveToStorage } from '../storage.js';
import { calcInsuranceSummary } from '../engine/insurance.js';

export function renderHousehold() {
  const state = getState();
  const container = document.getElementById('panel-household');
  if (!container) return;

  const settings = state.settings;
  const debts = state.debts || [];
  const accounts = state.accounts || [];
  const incomeStreams = state.incomeStreams || [];

  // Calculate insurance needs
  const totalDebts = debts.reduce((sum, d) => sum + (d.balance || 0), 0);
  const totalAssets = accounts.reduce((sum, a) => sum + Math.max(0, a.balance || 0), 0);
  const annualIncome = incomeStreams.reduce((sum, s) => {
    const monthly = s.frequency === 'annual' ? (s.amount / 12) : (s.amount || 0);
    return sum + monthly;
  }, 0) * 12;

  const hasMilitary = state.careerPhases?.some(p => p.militaryComponent) || false;
  const insurance = calcInsuranceSummary({
    totalDebts,
    annualIncome,
    incomeReplacementYears: 10,
    existingAssets: totalAssets,
    existingLifeCoverage: 0,
    existingDisabilityBenefit: 0,
    hasSGLI: hasMilitary,
  });

  const content = container.querySelector('.household-content');
  content.innerHTML = `
    <div class="card mb-4">
      <div class="card-header">
        <h3>Household Settings</h3>
      </div>
      <div class="form-row">
        ${formGroup('Household Size', numberInput('householdSize', settings.householdSize || 1, '1', 'step="1" min="1" max="10"'),
          'Number of people in household (affects IDR loan payments via Federal Poverty Level)')}
        ${formGroup('Filing Status', selectInput('filingStatus', [
          { value: 'single', label: 'Single' },
          { value: 'married_joint', label: 'Married Filing Jointly' },
          { value: 'married_separate', label: 'Married Filing Separately' },
          { value: 'head_of_household', label: 'Head of Household' },
        ], settings.filingStatus),
          'MFS can lower IDR payments but raises tax bill')}
      </div>
      <div class="form-help mt-3">
        <strong>Filing strategy tip:</strong> For physicians on IDR student loan plans, filing Married Filing Separately
        excludes your spouse's income from IDR payment calculations, potentially lowering payments by hundreds per month.
        However, you lose joint filing tax benefits ($15k+ higher standard deduction) and some tax credits.
        Compare both options in the Scenarios panel.
      </div>
    </div>

    <div class="card mb-4">
      <div class="card-header">
        <h3>Spouse Income</h3>
        <button class="btn btn-primary btn-sm" id="add-spouse-income-btn">+ Add Spouse Income</button>
      </div>
      <p class="text-sm text-muted mb-3">
        Add your spouse's income as an income stream. It will be included in joint tax calculations
        and IDR payment calculations (if filing jointly).
      </p>
      ${renderSpouseIncomeList(incomeStreams)}
    </div>

    <div class="card mb-4">
      <div class="card-header">
        <h3>Insurance Needs Assessment</h3>
      </div>
      <div class="grid-2 gap-4">
        <div>
          <div class="text-sm text-muted" style="font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 8px;">Disability Insurance</div>
          <div class="kpi-card">
            <div class="kpi-label">Monthly Need (60% of income)</div>
            <div class="kpi-value kpi-neutral">${formatCurrency(insurance.disability.monthlyNeed)}</div>
            <div class="kpi-sub">
              ${insurance.disability.isAdequate
                ? '<span class="badge badge-success">Adequate</span>'
                : `<span class="badge badge-danger">Gap: ${formatCurrency(insurance.disability.monthlyGap)}/mo</span>`}
            </div>
          </div>
          <p class="form-help mt-2">
            Own-occupation disability insurance is the most important insurance for physicians (WCI).
            Residents should buy during training when premiums are lowest.
          </p>
        </div>
        <div>
          <div class="text-sm text-muted" style="font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 8px;">Life Insurance</div>
          <div class="kpi-card">
            <div class="kpi-label">Coverage Need</div>
            <div class="kpi-value kpi-neutral">${formatCurrency(insurance.life.totalNeed)}</div>
            <div class="kpi-sub">
              ${insurance.life.isAdequate
                ? '<span class="badge badge-success">Adequate</span>'
                : `<span class="badge badge-danger">Gap: ${formatCurrency(insurance.life.gap)}</span>`}
              ${insurance.sgli ? ` &middot; <span class="badge badge-military">SGLI: $500k @ $${insurance.sgli.monthlyCost}/mo</span>` : ''}
            </div>
          </div>
          <p class="form-help mt-2">
            Formula: Total debts (${formatCurrency(totalDebts)}) + 10yr income replacement (${formatCurrency(annualIncome * 10)})
            - existing assets (${formatCurrency(totalAssets)})${insurance.sgli ? ' - SGLI ($500k)' : ''}.
          </p>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h3>Emergency Fund</h3>
      </div>
      ${renderEmergencyFund(state)}
    </div>
  `;

  // Wire household settings save
  const saveHousehold = () => {
    const hs = Number(content.querySelector('[name="householdSize"]').value) || 1;
    const fs = content.querySelector('[name="filingStatus"]').value;
    updateSettings({ householdSize: hs, filingStatus: fs });
    saveToStorage();
  };
  content.querySelector('[name="householdSize"]')?.addEventListener('change', saveHousehold);
  content.querySelector('[name="filingStatus"]')?.addEventListener('change', saveHousehold);

  // Wire add spouse income
  content.querySelector('#add-spouse-income-btn')?.addEventListener('click', () => {
    showSpouseIncomeModal(state);
  });
}

function renderSpouseIncomeList(incomeStreams) {
  // Filter for spouse-tagged income streams
  const spouseStreams = incomeStreams.filter(s => s.name?.toLowerCase().includes('spouse'));
  if (spouseStreams.length === 0) {
    return `<p class="text-sm text-muted">No spouse income streams. Add via the button above or the Income panel.</p>`;
  }
  return `<div class="item-list">${spouseStreams.map(s => `
    <div class="item-card">
      <div class="item-body">
        <div class="item-name">${esc(s.name)}</div>
        <div class="item-detail">${formatCurrency(s.amount)}/${s.frequency}</div>
      </div>
    </div>
  `).join('')}</div>`;
}

function renderEmergencyFund(state) {
  const accounts = state.accounts || [];
  const expenses = state.expenses || [];

  // Liquid = checking + savings + money market
  const liquidBalance = accounts
    .filter(a => ['checking', 'savings', 'money_market'].includes(a.type))
    .reduce((sum, a) => sum + Math.max(0, a.balance || 0), 0);

  // Monthly expenses
  const monthlyExpenses = expenses.reduce((sum, e) => {
    if (e.frequency === 'monthly') return sum + (e.amount || 0);
    if (e.frequency === 'annual') return sum + (e.amount || 0) / 12;
    if (e.frequency === 'quarterly') return sum + (e.amount || 0) / 3;
    return sum + (e.amount || 0);
  }, 0);

  const monthsCovered = monthlyExpenses > 0 ? liquidBalance / monthlyExpenses : 0;
  const target3mo = monthlyExpenses * 3;
  const target6mo = monthlyExpenses * 6;

  let statusBadge, statusColor;
  if (monthsCovered >= 6) {
    statusBadge = '<span class="badge badge-success">Excellent (6+ months)</span>';
    statusColor = 'kpi-positive';
  } else if (monthsCovered >= 3) {
    statusBadge = '<span class="badge badge-warning">Adequate (3-6 months)</span>';
    statusColor = 'kpi-warning';
  } else {
    statusBadge = '<span class="badge badge-danger">Insufficient (&lt;3 months)</span>';
    statusColor = 'kpi-negative';
  }

  return `
    <div class="grid-2 gap-4">
      <div class="kpi-card">
        <div class="kpi-label">Liquid Savings</div>
        <div class="kpi-value ${statusColor}">${formatCurrency(liquidBalance)}</div>
        <div class="kpi-sub">${statusBadge}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Months of Expenses Covered</div>
        <div class="kpi-value ${statusColor}">${monthsCovered.toFixed(1)} mo</div>
        <div class="kpi-sub">Target: 3-6 months (${formatCurrency(target3mo)} - ${formatCurrency(target6mo)})</div>
      </div>
    </div>
    <p class="form-help mt-3">
      Liquid savings = checking + savings + money market accounts.
      Monthly expenses = ${formatCurrency(monthlyExpenses)}/mo.
      Standard advice: 3-6 months of expenses in easily accessible savings.
    </p>
  `;
}

function showSpouseIncomeModal(state) {
  const body = `
    ${formGroup('Name', textInput('name', 'Spouse Salary', 'e.g., Spouse - Teacher Salary'))}
    <div class="form-row">
      ${formGroup('Frequency', selectInput('frequency', FREQUENCY_OPTIONS, 'monthly'))}
      ${formGroup('Amount ($)', numberInput('amount', '', '0', 'step="100"'))}
    </div>
    <div class="form-row">
      ${formGroup('Start Date', `<input type="month" name="startDate" value="${state.settings.startDate}">`)}
      ${formGroup('End Date (optional)', '<input type="month" name="endDate" value="">')}
    </div>
    ${formGroup('', toggleInput('isTaxable', true, 'Taxable income'))}
  `;

  showModal({
    title: 'Add Spouse Income',
    body,
    buttons: [
      { label: 'Cancel', class: 'btn-secondary', action: 'cancel', onClick: () => closeModal() },
      {
        label: 'Add',
        class: 'btn-primary',
        action: 'save',
        onClick: (modal) => {
          const values = getFormValues(modal);
          if (!values.name?.trim()) {
            modal.querySelector('[name="name"]').focus();
            return;
          }
          addItem('incomeStreams', {
            name: values.name.trim(),
            type: 'salary',
            amount: values.amount || 0,
            frequency: values.frequency,
            isTaxable: values.isTaxable,
            is1099: false,
            annualRaise: 3,
            startDate: values.startDate || '',
            endDate: values.endDate || '',
            linkedPhaseId: null,
          });
          closeModal();
        },
      },
    ],
  });
}
