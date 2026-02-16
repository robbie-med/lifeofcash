// App entry point - initialization and wiring
import { getState, setState, subscribe, getDefaultState } from './state.js';
import { loadFromStorage, debouncedSave } from './storage.js';
import { initRouter, registerRoute, navigate } from './ui/router.js';
import { renderDashboard } from './ui/panel-dashboard.js';
import { renderIncome } from './ui/panel-income.js';
import { renderExpenses } from './ui/panel-expenses.js';
import { renderAccounts } from './ui/panel-accounts.js';
import { renderDebts } from './ui/panel-debts.js';
import { renderCareer } from './ui/panel-career.js';
import { renderHousehold } from './ui/panel-household.js';
import { renderEvents } from './ui/panel-events.js';
import { renderScenarios } from './ui/panel-scenarios.js';
import { renderSettings, applyTheme } from './ui/panel-settings.js';

function init() {
  // Load state from localStorage or use defaults
  const saved = loadFromStorage();
  setState(saved || getDefaultState());

  // Apply theme
  applyTheme();

  // Auto-save and re-render on state changes
  subscribe(() => {
    debouncedSave();
    // Re-render current panel
    const hash = window.location.hash.slice(1) || 'dashboard';
    const renderer = panelRenderers[hash];
    if (renderer) renderer();
  });

  // Register panel renderers
  for (const [hash, render] of Object.entries(panelRenderers)) {
    registerRoute(hash, render);
  }

  // Initialize router
  initRouter();

  // Mobile sidebar toggle
  const toggle = document.querySelector('.sidebar-toggle');
  const sidebar = document.querySelector('.sidebar');
  const overlay = document.querySelector('.sidebar-overlay');

  if (toggle && sidebar) {
    toggle.addEventListener('click', () => {
      sidebar.classList.toggle('open');
      overlay?.classList.toggle('visible');
    });
  }
  if (overlay) {
    overlay.addEventListener('click', () => {
      sidebar?.classList.remove('open');
      overlay.classList.remove('visible');
    });
  }

  // Navigate to dashboard if no hash
  if (!window.location.hash) {
    navigate('dashboard');
  }
}

const panelRenderers = {
  dashboard: renderDashboard,
  career: renderCareer,
  income: renderIncome,
  expenses: renderExpenses,
  accounts: renderAccounts,
  debts: renderDebts,
  household: renderHousehold,
  events: renderEvents,
  scenarios: renderScenarios,
  settings: renderSettings,
};

// Boot the app when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
