// Settings panel - simulation params, theme, data management
import { getState, updateSettings, setState, getDefaultState } from '../state.js';
import { saveToStorage, exportToFile, importFromFile, clearStorage } from '../storage.js';
import { confirm } from './modal.js';
import { formGroup, numberInput, monthInput, selectInput, esc } from './forms.js';
import { updateChartsTheme } from './charts.js';

const FILING_STATUS_OPTIONS = [
  { value: 'single', label: 'Single' },
  { value: 'married_joint', label: 'Married Filing Jointly' },
  { value: 'married_separate', label: 'Married Filing Separately' },
  { value: 'head_of_household', label: 'Head of Household' },
];

const HORIZON_OPTIONS = [
  { value: '12', label: '1 year' },
  { value: '24', label: '2 years' },
  { value: '60', label: '5 years' },
  { value: '120', label: '10 years' },
  { value: '180', label: '15 years' },
  { value: '240', label: '20 years' },
  { value: '360', label: '30 years' },
];

const STATE_OPTIONS = [
  { value: '', label: 'N/A' },
  { value: 'AL', label: 'Alabama' }, { value: 'AK', label: 'Alaska' },
  { value: 'AZ', label: 'Arizona' }, { value: 'AR', label: 'Arkansas' },
  { value: 'CA', label: 'California' }, { value: 'CO', label: 'Colorado' },
  { value: 'CT', label: 'Connecticut' }, { value: 'DE', label: 'Delaware' },
  { value: 'FL', label: 'Florida' }, { value: 'GA', label: 'Georgia' },
  { value: 'HI', label: 'Hawaii' }, { value: 'ID', label: 'Idaho' },
  { value: 'IL', label: 'Illinois' }, { value: 'IN', label: 'Indiana' },
  { value: 'IA', label: 'Iowa' }, { value: 'KS', label: 'Kansas' },
  { value: 'KY', label: 'Kentucky' }, { value: 'LA', label: 'Louisiana' },
  { value: 'ME', label: 'Maine' }, { value: 'MD', label: 'Maryland' },
  { value: 'MA', label: 'Massachusetts' }, { value: 'MI', label: 'Michigan' },
  { value: 'MN', label: 'Minnesota' }, { value: 'MS', label: 'Mississippi' },
  { value: 'MO', label: 'Missouri' }, { value: 'MT', label: 'Montana' },
  { value: 'NE', label: 'Nebraska' }, { value: 'NV', label: 'Nevada' },
  { value: 'NH', label: 'New Hampshire' }, { value: 'NJ', label: 'New Jersey' },
  { value: 'NM', label: 'New Mexico' }, { value: 'NY', label: 'New York' },
  { value: 'NC', label: 'North Carolina' }, { value: 'ND', label: 'North Dakota' },
  { value: 'OH', label: 'Ohio' }, { value: 'OK', label: 'Oklahoma' },
  { value: 'OR', label: 'Oregon' }, { value: 'PA', label: 'Pennsylvania' },
  { value: 'RI', label: 'Rhode Island' }, { value: 'SC', label: 'South Carolina' },
  { value: 'SD', label: 'South Dakota' }, { value: 'TN', label: 'Tennessee' },
  { value: 'TX', label: 'Texas' }, { value: 'UT', label: 'Utah' },
  { value: 'VT', label: 'Vermont' }, { value: 'VA', label: 'Virginia' },
  { value: 'WA', label: 'Washington' }, { value: 'WV', label: 'West Virginia' },
  { value: 'WI', label: 'Wisconsin' }, { value: 'WY', label: 'Wyoming' },
];

export function renderSettings() {
  const state = getState();
  const container = document.getElementById('panel-settings');
  if (!container) return;

  const settings = state.settings;

  const content = container.querySelector('.settings-content');
  content.innerHTML = `
    <div class="card mb-4">
      <div class="card-header">
        <h3>Simulation Parameters</h3>
      </div>
      <div class="form-row">
        ${formGroup('Start Date', monthInput('startDate', settings.startDate))}
        ${formGroup('Time Horizon', selectInput('months', HORIZON_OPTIONS, String(settings.months)))}
      </div>
      <div class="form-row">
        ${formGroup('Inflation Rate (%)', numberInput('inflationRate', (settings.inflationRate * 100).toFixed(1), '3.0', 'step="0.1"'))}
        ${formGroup('Filing Status', selectInput('filingStatus', FILING_STATUS_OPTIONS, settings.filingStatus))}
      </div>
      <div class="form-row">
        ${formGroup('Household Size', numberInput('householdSize', settings.householdSize || 1, '1', 'step="1" min="1" max="10"'),
          'Affects IDR student loan payments via Federal Poverty Level')}
        ${formGroup('Expected Investment Return (%)', numberInput('expectedInvestmentReturn', ((settings.expectedInvestmentReturn || 0.07) * 100).toFixed(1), '7.0', 'step="0.5"'),
          'Default return for investment accounts (brokerage, TSP, IRA, 401k)')}
      </div>
    </div>

    <div class="card mb-4">
      <div class="card-header">
        <h3>Tax Settings</h3>
      </div>
      <div class="form-row">
        ${formGroup('State Income Tax Rate (%)', numberInput('stateTaxRate', ((settings.stateTaxRate || 0) * 100).toFixed(1), '0', 'step="0.1" min="0" max="14"'),
          'Flat effective state tax rate (0% for TX/FL/WA/NV/WY/AK/SD/NH/TN)')}
        ${formGroup('Military Legal Residence', selectInput('militaryLegalResidence', STATE_OPTIONS, settings.militaryLegalResidence || ''),
          'SCRA: military members can maintain residence in a no-tax state')}
      </div>
    </div>

    <div class="card mb-4">
      <div class="card-header">
        <h3>Financial Independence</h3>
      </div>
      <div class="form-row">
        ${formGroup('Target Annual Spending in Retirement ($)', numberInput('fiTargetAnnualSpending', settings.fiTargetAnnualSpending || '', '0', 'step="1000"'),
          'Your FI number = 25x this amount (4% rule). E.g., $100k/yr = $2.5M FI target.')}
      </div>
    </div>

    <div class="card mb-4">
      <div class="card-header">
        <h3>Appearance</h3>
      </div>
      <div class="flex gap-3 items-center">
        <button class="btn ${settings.theme === 'light' ? 'btn-primary' : 'btn-secondary'}" id="theme-light">Light</button>
        <button class="btn ${settings.theme === 'dark' ? 'btn-primary' : 'btn-secondary'}" id="theme-dark">Dark</button>
      </div>
    </div>

    <div class="card mb-4">
      <div class="card-header">
        <h3>Data Management</h3>
      </div>
      <div class="flex gap-2" style="flex-wrap: wrap;">
        <button class="btn btn-secondary" id="export-btn">Export JSON</button>
        <button class="btn btn-secondary" id="import-btn">Import JSON</button>
        <button class="btn btn-danger" id="reset-btn">Reset All Data</button>
      </div>
      <p class="form-help mt-3">
        Your data is stored in your browser's localStorage. Export regularly to create backups.
      </p>
    </div>

    <div class="card">
      <div class="card-header">
        <h3>About</h3>
      </div>
      <p class="text-sm text-muted">
        <strong>Life of Cash</strong> v2.0.0<br>
        Personal cash flow modeler for medical professionals and military service members.<br>
        All calculations run locally in your browser. No data is sent to any server.<br>
        Phase 2: Enhanced financial engine with IDR student loans, SE tax, state tax, contribution limits, savings rate, and FI tracking.
      </p>
    </div>
  `;

  // Wire save settings — save on any change
  const saveSettings = () => {
    const startDate = content.querySelector('[name="startDate"]').value;
    const months = Number(content.querySelector('[name="months"]').value) || 120;
    const inflationRate = (Number(content.querySelector('[name="inflationRate"]').value) || 3) / 100;
    const filingStatus = content.querySelector('[name="filingStatus"]').value;
    const householdSize = Number(content.querySelector('[name="householdSize"]').value) || 1;
    const stateTaxRate = (Number(content.querySelector('[name="stateTaxRate"]').value) || 0) / 100;
    const militaryLegalResidence = content.querySelector('[name="militaryLegalResidence"]').value;
    const fiTargetAnnualSpending = Number(content.querySelector('[name="fiTargetAnnualSpending"]').value) || 0;
    const expectedInvestmentReturn = (Number(content.querySelector('[name="expectedInvestmentReturn"]').value) || 7) / 100;

    updateSettings({
      startDate, months, inflationRate, filingStatus,
      householdSize, stateTaxRate, militaryLegalResidence,
      fiTargetAnnualSpending, expectedInvestmentReturn,
    });
    saveToStorage();
  };

  // Attach change listeners to all inputs
  content.querySelectorAll('input, select').forEach(el => {
    if (el.closest('.card')?.querySelector('h3')?.textContent === 'Appearance') return;
    if (el.closest('.card')?.querySelector('h3')?.textContent === 'Data Management') return;
    el.addEventListener('change', saveSettings);
  });

  // Wire theme buttons
  content.querySelector('#theme-light')?.addEventListener('click', () => setTheme('light'));
  content.querySelector('#theme-dark')?.addEventListener('click', () => setTheme('dark'));

  // Wire data management
  content.querySelector('#export-btn')?.addEventListener('click', exportToFile);
  content.querySelector('#import-btn')?.addEventListener('click', async () => {
    try {
      await importFromFile();
      window.location.reload();
    } catch (e) {
      alert(e.message);
    }
  });
  content.querySelector('#reset-btn')?.addEventListener('click', async () => {
    const ok = await confirm('Reset All Data', 'This will delete all your financial data and reset to defaults. This cannot be undone. Are you sure?');
    if (ok) {
      clearStorage();
      setState(getDefaultState());
      window.location.reload();
    }
  });
}

export function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  updateSettings({ theme });
  saveToStorage();
  updateChartsTheme();
  renderSettings();
}

export function applyTheme() {
  const state = getState();
  const theme = state?.settings?.theme || 'dark';
  document.documentElement.setAttribute('data-theme', theme);
}
