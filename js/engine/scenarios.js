// Scenario engine: clone state with overrides, run parallel simulations, compare
import { simulate, computeKPIs } from './simulator.js';

/**
 * Deep clone the state object for scenario modification.
 */
function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

/**
 * Apply overrides to a cloned state for scenario comparison.
 *
 * @param {object} state - base state (will be cloned)
 * @param {object} overrides - changes to apply
 * @returns {object} modified state clone
 */
export function applyOverrides(state, overrides = {}) {
  const clone = cloneState(state);

  // Settings overrides
  if (overrides.settings) {
    clone.settings = { ...clone.settings, ...overrides.settings };
  }

  // Debt overrides (e.g., change repayment plan, refinance)
  if (overrides.debts) {
    for (const debtOverride of overrides.debts) {
      const debt = clone.debts.find(d => d.id === debtOverride.id);
      if (debt) {
        Object.assign(debt, debtOverride);
      }
    }
  }

  // Income overrides
  if (overrides.incomeStreams) {
    for (const incomeOverride of overrides.incomeStreams) {
      if (incomeOverride._action === 'add') {
        clone.incomeStreams.push({ ...incomeOverride, id: incomeOverride.id || `scenario_${Date.now()}` });
      } else if (incomeOverride._action === 'remove') {
        clone.incomeStreams = clone.incomeStreams.filter(s => s.id !== incomeOverride.id);
      } else {
        const stream = clone.incomeStreams.find(s => s.id === incomeOverride.id);
        if (stream) Object.assign(stream, incomeOverride);
      }
    }
  }

  // Account overrides
  if (overrides.accounts) {
    for (const acctOverride of overrides.accounts) {
      if (acctOverride._action === 'add') {
        clone.accounts.push({ ...acctOverride, id: acctOverride.id || `scenario_${Date.now()}` });
      } else {
        const acct = clone.accounts.find(a => a.id === acctOverride.id);
        if (acct) Object.assign(acct, acctOverride);
      }
    }
  }

  // Expense overrides
  if (overrides.expenses) {
    for (const expOverride of overrides.expenses) {
      if (expOverride._action === 'add') {
        clone.expenses.push({ ...expOverride, id: expOverride.id || `scenario_${Date.now()}` });
      } else if (expOverride._action === 'remove') {
        clone.expenses = clone.expenses.filter(e => e.id !== expOverride.id);
      } else {
        const exp = clone.expenses.find(e => e.id === expOverride.id);
        if (exp) Object.assign(exp, expOverride);
      }
    }
  }

  // Debt strategy override
  if (overrides.debtStrategy) {
    clone.debtStrategy = { ...clone.debtStrategy, ...overrides.debtStrategy };
  }

  return clone;
}

/**
 * Run two scenarios and return comparison data.
 *
 * @param {object} baseState - the user's current state
 * @param {object} overrides - changes for the "what if" scenario
 * @param {string} baseLabel - label for base scenario
 * @param {string} altLabel - label for alternative scenario
 * @returns {{ base: { timeline, kpis, label }, alt: { timeline, kpis, label }, comparison }}
 */
export function compareScenarios(baseState, overrides, baseLabel = 'Current Plan', altLabel = 'Alternative') {
  const baseTimeline = simulate(baseState);
  const baseKPIs = computeKPIs(baseTimeline, baseState);

  const altState = applyOverrides(baseState, overrides);
  const altTimeline = simulate(altState);
  const altKPIs = computeKPIs(altTimeline, altState);

  // Calculate differences
  const comparison = {
    netWorthDiff: altKPIs.endingNetWorth - baseKPIs.endingNetWorth,
    totalDebtPaidDiff: (baseKPIs.totalInterestPaid || 0) - (altKPIs.totalInterestPaid || 0),
    debtFreeDateDiff: null,
    savingsRateDiff: (altKPIs.avgSavingsRate || 0) - (baseKPIs.avgSavingsRate || 0),
  };

  if (baseKPIs.monthsToDebtFree != null && altKPIs.monthsToDebtFree != null) {
    comparison.debtFreeDateDiff = baseKPIs.monthsToDebtFree - altKPIs.monthsToDebtFree;
  }

  return {
    base: { timeline: baseTimeline, kpis: baseKPIs, label: baseLabel },
    alt: { timeline: altTimeline, kpis: altKPIs, label: altLabel },
    comparison,
  };
}

/**
 * Pre-built scenario: PSLF vs Refinance.
 * Compares keeping loans on IDR/PSLF track vs refinancing to a lower rate.
 */
export function pslfVsRefinance(baseState, refinanceRate = 0.05, refinanceTerm = 10) {
  const studentLoans = baseState.debts.filter(d => d.type === 'student_loan');
  if (studentLoans.length === 0) return null;

  const overrides = {
    debts: studentLoans.map(d => ({
      id: d.id,
      repaymentPlan: '',
      employerType: '',
      pslfPayments: 0,
      interestRate: refinanceRate,
      minimumPayment: 0, // will be auto-calculated from amortization
      refinanceDate: '',
      refinanceRate: 0,
    })),
  };

  return compareScenarios(baseState, overrides, 'PSLF / IDR', `Refinance @ ${(refinanceRate * 100).toFixed(1)}%`);
}

/**
 * Pre-built scenario: moonlighting impact (after SE tax).
 * Adds a 1099 moonlighting income stream and shows the net impact.
 */
export function moonlightingImpact(baseState, monthlyMoonlighting = 5000, startDate = '', endDate = '') {
  const overrides = {
    incomeStreams: [{
      _action: 'add',
      id: 'scenario_moonlight',
      name: 'Moonlighting (Scenario)',
      type: 'moonlighting',
      amount: monthlyMoonlighting,
      frequency: 'monthly',
      isTaxable: true,
      is1099: true,
      annualRaise: 0,
      startDate: startDate || baseState.settings.startDate,
      endDate: endDate || '',
      linkedPhaseId: null,
    }],
  };

  return compareScenarios(baseState, overrides, 'No Moonlighting', `Moonlighting $${monthlyMoonlighting}/mo (1099)`);
}

/**
 * Pre-built scenario: snowball vs avalanche debt strategy comparison.
 */
export function snowballVsAvalanche(baseState) {
  const overrides = {
    debtStrategy: { method: baseState.debtStrategy.method === 'avalanche' ? 'snowball' : 'avalanche' },
  };
  const altLabel = overrides.debtStrategy.method === 'snowball' ? 'Snowball' : 'Avalanche';
  const baseLabel = baseState.debtStrategy.method === 'snowball' ? 'Snowball' : 'Avalanche';
  return compareScenarios(baseState, overrides, baseLabel, altLabel);
}
