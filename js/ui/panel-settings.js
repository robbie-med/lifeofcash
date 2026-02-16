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
      <div class="mt-3">
        <button class="btn btn-primary" id="save-settings-btn">Save Settings</button>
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
        <strong>Life of Cash</strong> v1.0.0<br>
        Personal cash flow modeler for medical professionals and military service members.<br>
        All calculations run locally in your browser. No data is sent to any server.<br>
      </p>
    </div>
  `;

  // Wire save settings
  content.querySelector('#save-settings-btn')?.addEventListener('click', () => {
    const startDate = content.querySelector('[name="startDate"]').value;
    const months = Number(content.querySelector('[name="months"]').value) || 120;
    const inflationRate = (Number(content.querySelector('[name="inflationRate"]').value) || 3) / 100;
    const filingStatus = content.querySelector('[name="filingStatus"]').value;

    updateSettings({ startDate, months, inflationRate, filingStatus });
    saveToStorage();
  });

  // Wire theme buttons
  content.querySelector('#theme-light')?.addEventListener('click', () => setTheme('light'));
  content.querySelector('#theme-dark')?.addEventListener('click', () => setTheme('dark'));

  // Wire data management
  content.querySelector('#export-btn')?.addEventListener('click', exportToFile);
  content.querySelector('#import-btn')?.addEventListener('click', async () => {
    try {
      await importFromFile();
      // Re-render everything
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
  // Re-render settings panel to update button states
  renderSettings();
}

export function applyTheme() {
  const state = getState();
  const theme = state?.settings?.theme || 'dark';
  document.documentElement.setAttribute('data-theme', theme);
}
