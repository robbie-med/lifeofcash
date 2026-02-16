// Central state store - single source of truth for the entire app
// Uses a simple pub/sub pattern for change notifications

let _state = null;
const _listeners = new Set();

export function getDefaultState() {
  const now = new Date();
  const startDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  return {
    version: '2.0.0',
    settings: {
      startDate,
      months: 120,
      inflationRate: 0.03,
      filingStatus: 'single',
      theme: 'dark',
      // Phase 2 additions
      householdSize: 1,
      stateTaxRate: 0,          // flat effective state tax rate (0-0.133)
      militaryLegalResidence: '',// state abbreviation for SCRA
      fiTargetAnnualSpending: 0,// annual spending in retirement for FI calc
      expectedInvestmentReturn: 0.07, // default 7% for investment accounts
    },
    careerPhases: [],
    incomeStreams: [],
    expenses: [],
    accounts: [
      {
        id: generateId(),
        name: 'Checking',
        type: 'checking',
        balance: 0,
        interestRate: 0,
        monthlyContribution: 0,
        isDefault: true,
      },
    ],
    debts: [],
    debtStrategy: {
      method: 'avalanche',
      extraMonthly: 0,
    },
    scenarios: [],
    events: [],
  };
}

export function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function getState() {
  return _state;
}

export function setState(newState) {
  _state = newState;
  notifyListeners();
}

export function updateState(updater) {
  if (typeof updater === 'function') {
    _state = updater(_state);
  } else {
    _state = { ..._state, ...updater };
  }
  notifyListeners();
}

export function updateSettings(updates) {
  _state = {
    ..._state,
    settings: { ..._state.settings, ...updates },
  };
  notifyListeners();
}

// Collection helpers (income, expenses, accounts, debts, events, careerPhases)
export function addItem(collection, item) {
  _state = {
    ..._state,
    [collection]: [..._state[collection], { id: generateId(), ...item }],
  };
  notifyListeners();
}

export function updateItem(collection, id, updates) {
  _state = {
    ..._state,
    [collection]: _state[collection].map(item =>
      item.id === id ? { ...item, ...updates } : item
    ),
  };
  notifyListeners();
}

export function removeItem(collection, id) {
  _state = {
    ..._state,
    [collection]: _state[collection].filter(item => item.id !== id),
  };
  notifyListeners();
}

export function getItem(collection, id) {
  return _state[collection].find(item => item.id === id);
}

// Pub/sub for reactivity
export function subscribe(listener) {
  _listeners.add(listener);
  return () => _listeners.delete(listener);
}

function notifyListeners() {
  for (const listener of _listeners) {
    try {
      listener(_state);
    } catch (e) {
      console.error('State listener error:', e);
    }
  }
}
