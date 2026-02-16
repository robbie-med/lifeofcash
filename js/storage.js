// localStorage persistence and JSON file export/import
import { getState, setState, getDefaultState } from './state.js';

const STORAGE_KEY = 'lifeofcash_v1';

export function saveToStorage() {
  try {
    const state = getState();
    if (state) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
  } catch (e) {
    console.error('Failed to save state:', e);
  }
}

export function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return migrateState(parsed);
    }
  } catch (e) {
    console.error('Failed to load state:', e);
  }
  return null;
}

export function clearStorage() {
  localStorage.removeItem(STORAGE_KEY);
}

// Ensure old versions get missing fields
function migrateState(state) {
  const defaults = getDefaultState();

  // Add any missing top-level arrays
  for (const key of ['careerPhases', 'incomeStreams', 'expenses', 'accounts', 'debts', 'scenarios', 'events']) {
    if (!Array.isArray(state[key])) {
      state[key] = defaults[key];
    }
  }

  // Add missing settings (new fields get defaults, existing values preserved)
  state.settings = { ...defaults.settings, ...state.settings };

  // Add missing debtStrategy
  if (!state.debtStrategy) {
    state.debtStrategy = defaults.debtStrategy;
  }

  // Migrate income streams: add is1099 flag if missing
  for (const stream of state.incomeStreams || []) {
    if (stream.is1099 === undefined) stream.is1099 = false;
    if (stream.linkedPhaseId === undefined) stream.linkedPhaseId = null;
  }

  // Migrate debts: add employerType, refinanceDate fields if missing
  for (const debt of state.debts || []) {
    if (debt.employerType === undefined) debt.employerType = '';
    if (debt.refinanceDate === undefined) debt.refinanceDate = '';
    if (debt.refinanceRate === undefined) debt.refinanceRate = 0;
    if (debt.refinanceTerm === undefined) debt.refinanceTerm = 0;
  }

  // Migrate accounts: add accountCategory if missing
  for (const acct of state.accounts || []) {
    if (acct.accountCategory === undefined) {
      const type = acct.type || '';
      if (['checking', 'savings', 'money_market'].includes(type)) {
        acct.accountCategory = 'guaranteed';
      } else {
        acct.accountCategory = 'investment';
      }
    }
    if (acct.employerMatch === undefined) acct.employerMatch = 0;
    if (acct.employerMatchLimit === undefined) acct.employerMatchLimit = 0;
  }

  return state;
}

// JSON file export
export function exportToFile() {
  const state = getState();
  const json = JSON.stringify(state, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `lifeofcash-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// JSON file import
export function importFromFile() {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';

    input.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) {
        reject(new Error('No file selected'));
        return;
      }
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const migrated = migrateState(parsed);
        setState(migrated);
        saveToStorage();
        resolve(migrated);
      } catch (err) {
        reject(new Error('Invalid JSON file'));
      }
    });

    input.click();
  });
}

// Auto-save on state changes (debounced)
let _saveTimer = null;

export function enableAutoSave() {
  const { subscribe } = window.__stateModule || {};
  // We'll call this from app.js with the subscribe function
}

export function debouncedSave() {
  clearTimeout(_saveTimer);
  _saveTimer = setTimeout(saveToStorage, 500);
}
