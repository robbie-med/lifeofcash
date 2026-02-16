// Core simulation engine - month-by-month financial projection
import { calcMonthlyTax } from './tax.js';
import { calcMonthlyInterest } from './interest.js';
import { processDebtPayments } from './debt.js';

/**
 * Run a complete simulation from state.
 * Returns an array of monthly snapshots.
 */
export function simulate(state) {
  const { settings, incomeStreams, expenses, accounts, debts, debtStrategy, events } = state;
  const startDate = parseMonth(settings.startDate);
  const months = settings.months || 120;
  const inflationRate = settings.inflationRate || 0.03;
  const filingStatus = settings.filingStatus || 'single';

  // Deep copy mutable state
  const accountBalances = {};
  for (const acct of accounts) {
    accountBalances[acct.id] = acct.balance || 0;
  }
  const debtBalances = {};
  const debtPSLFCounts = {};
  for (const debt of debts) {
    debtBalances[debt.id] = debt.balance || 0;
    debtPSLFCounts[debt.id] = debt.pslfPayments || 0;
  }

  const timeline = [];

  for (let i = 0; i < months; i++) {
    const currentDate = addMonths(startDate, i);
    const monthKey = formatMonth(currentDate);
    const yearIndex = Math.floor(i / 12);

    // 1. Calculate income
    let totalGrossIncome = 0;
    let totalTaxableIncome = 0;
    let totalTaxFreeIncome = 0;
    const incomeBreakdown = [];

    for (const stream of incomeStreams) {
      if (!isActiveInMonth(stream, currentDate)) continue;

      let amount = getMonthlyAmount(stream);
      // Apply annual raise
      if (stream.annualRaise && yearIndex > 0) {
        const yearsActive = getYearsActive(stream, currentDate);
        amount *= Math.pow(1 + stream.annualRaise / 100, yearsActive);
      }

      totalGrossIncome += amount;
      if (stream.isTaxable !== false) {
        totalTaxableIncome += amount;
      } else {
        totalTaxFreeIncome += amount;
      }
      incomeBreakdown.push({ name: stream.name, amount, taxable: stream.isTaxable !== false });
    }

    // 2. Calculate taxes (annualized)
    const annualTaxable = totalTaxableIncome * 12;
    const taxes = calcMonthlyTax(annualTaxable, annualTaxable, filingStatus);
    const netIncome = totalGrossIncome - taxes.totalMonthly;

    // 3. Calculate expenses
    let totalExpenses = 0;
    const expenseBreakdown = [];

    for (const exp of expenses) {
      if (!isActiveInMonth(exp, currentDate)) continue;

      let amount = getExpenseAmount(exp, currentDate);
      // Apply inflation
      if (exp.inflationAdjusted) {
        const customRate = exp.customInflationRate ?? inflationRate;
        const yearsActive = getYearsActive(exp, currentDate);
        amount *= Math.pow(1 + customRate, yearsActive);
      }

      totalExpenses += amount;
      expenseBreakdown.push({ name: exp.name, category: exp.category, amount });
    }

    // 4. One-time events
    let eventTotal = 0;
    const activeEvents = [];
    for (const evt of events) {
      if (evt.date === monthKey) {
        eventTotal += evt.amount;
        activeEvents.push(evt);
      }
    }

    // 5. Process debt payments
    const activeDebts = debts
      .filter(d => debtBalances[d.id] > 0)
      .map(d => ({
        ...d,
        balance: debtBalances[d.id],
      }));

    const debtResult = processDebtPayments(
      activeDebts,
      debtStrategy.method,
      debtStrategy.extraMonthly
    );

    // Update debt balances
    for (const debt of debts) {
      if (debtResult.newBalances.has(debt.id)) {
        debtBalances[debt.id] = Math.max(0, debtResult.newBalances.get(debt.id));
      }
      // Track PSLF payments
      if (debt.repaymentPlan === 'pslf' && debtBalances[debt.id] > 0) {
        debtPSLFCounts[debt.id] = (debtPSLFCounts[debt.id] || 0) + 1;
        // Forgiveness at 120 payments
        if (debtPSLFCounts[debt.id] >= 120) {
          debtBalances[debt.id] = 0;
        }
      }
    }

    // 6. Net cash flow
    const netCashFlow = netIncome - totalExpenses - debtResult.totalPaid + eventTotal;

    // 7. Update accounts
    // Deposit cash flow to default account
    const defaultAccount = accounts.find(a => a.isDefault) || accounts[0];
    if (defaultAccount) {
      accountBalances[defaultAccount.id] = (accountBalances[defaultAccount.id] || 0) + netCashFlow;
    }

    // Process monthly contributions and interest
    let totalInterestEarned = 0;
    for (const acct of accounts) {
      // Monthly contributions (from default account)
      if (acct.monthlyContribution > 0 && !acct.isDefault && defaultAccount) {
        const transfer = Math.min(acct.monthlyContribution, Math.max(0, accountBalances[defaultAccount.id]));
        accountBalances[defaultAccount.id] -= transfer;
        accountBalances[acct.id] = (accountBalances[acct.id] || 0) + transfer;
      }
      // Interest
      if (acct.interestRate > 0) {
        const interest = calcMonthlyInterest(Math.max(0, accountBalances[acct.id] || 0), acct.interestRate);
        accountBalances[acct.id] += interest;
        totalInterestEarned += interest;
      }
    }

    // 8. Calculate totals
    let totalAccountBalance = 0;
    const accountSnapshot = {};
    for (const acct of accounts) {
      const bal = accountBalances[acct.id] || 0;
      accountSnapshot[acct.id] = bal;
      totalAccountBalance += bal;
    }

    let totalDebt = 0;
    const debtSnapshot = {};
    for (const debt of debts) {
      const bal = debtBalances[debt.id] || 0;
      debtSnapshot[debt.id] = bal;
      totalDebt += bal;
    }

    const netWorth = totalAccountBalance - totalDebt;

    // 9. Record snapshot
    timeline.push({
      month: monthKey,
      monthIndex: i,
      grossIncome: totalGrossIncome,
      taxableIncome: totalTaxableIncome,
      taxFreeIncome: totalTaxFreeIncome,
      taxes: taxes.totalMonthly,
      effectiveTaxRate: taxes.effectiveRate,
      netIncome,
      totalExpenses,
      eventTotal,
      debtPayments: debtResult.totalPaid,
      netCashFlow,
      interestEarned: totalInterestEarned,
      accounts: { ...accountSnapshot },
      totalAccountBalance,
      debts: { ...debtSnapshot },
      totalDebt,
      netWorth,
      incomeBreakdown,
      expenseBreakdown,
    });
  }

  return timeline;
}

/**
 * Compute summary KPIs from a simulation timeline.
 */
export function computeKPIs(timeline, state) {
  if (timeline.length === 0) {
    return {
      currentNetWorth: 0,
      endingNetWorth: 0,
      lowestBalance: 0,
      avgMonthlyCashFlow: 0,
      totalDebt: 0,
      monthsToDebtFree: null,
      debtFreeDate: null,
      totalInterestPaid: 0,
      totalInterestEarned: 0,
    };
  }

  const first = timeline[0];
  const last = timeline[timeline.length - 1];

  // Find lowest account balance
  let lowestBalance = Infinity;
  for (const snap of timeline) {
    if (snap.totalAccountBalance < lowestBalance) {
      lowestBalance = snap.totalAccountBalance;
    }
  }

  // Average monthly cash flow
  const totalCashFlow = timeline.reduce((sum, s) => sum + s.netCashFlow, 0);
  const avgMonthlyCashFlow = totalCashFlow / timeline.length;

  // Debt-free date
  let monthsToDebtFree = null;
  let debtFreeDate = null;
  if (first.totalDebt > 0) {
    for (let i = 0; i < timeline.length; i++) {
      if (timeline[i].totalDebt <= 0) {
        monthsToDebtFree = i;
        debtFreeDate = timeline[i].month;
        break;
      }
    }
  }

  // Total interest paid on debts
  const totalInterestPaid = timeline.reduce((sum, s) => sum + (s.debtPayments || 0), 0)
    - (first.totalDebt - last.totalDebt);

  // Total interest earned on accounts
  const totalInterestEarned = timeline.reduce((sum, s) => sum + (s.interestEarned || 0), 0);

  return {
    currentNetWorth: first.netWorth,
    endingNetWorth: last.netWorth,
    lowestBalance,
    avgMonthlyCashFlow,
    totalDebt: first.totalDebt,
    endingDebt: last.totalDebt,
    monthsToDebtFree,
    debtFreeDate,
    totalInterestPaid: Math.max(0, totalInterestPaid),
    totalInterestEarned,
  };
}

// --- Helpers ---

function parseMonth(str) {
  // "2026-03" -> Date(2026, 2, 1)
  if (!str) return new Date();
  const [y, m] = str.split('-').map(Number);
  return new Date(y, m - 1, 1);
}

function addMonths(date, months) {
  const d = new Date(date.getTime());
  d.setMonth(d.getMonth() + months);
  return d;
}

function formatMonth(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function isActiveInMonth(item, currentDate) {
  if (item.startDate) {
    const start = parseMonth(item.startDate);
    if (currentDate < start) return false;
  }
  if (item.endDate) {
    const end = parseMonth(item.endDate);
    if (currentDate > end) return false;
  }
  return true;
}

function getMonthlyAmount(stream) {
  const amount = stream.amount || 0;
  switch (stream.frequency) {
    case 'monthly': return amount;
    case 'annual': return amount / 12;
    case 'quarterly': return amount / 3;
    case 'biweekly': return amount * 26 / 12;
    default: return amount;
  }
}

function getExpenseAmount(expense, currentDate) {
  const amount = expense.amount || 0;
  switch (expense.frequency) {
    case 'monthly': return amount;
    case 'annual': {
      // Apply in the month matching startDate's month, or January
      const startMonth = expense.startDate ? parseMonth(expense.startDate).getMonth() : 0;
      return currentDate.getMonth() === startMonth ? amount : 0;
    }
    case 'quarterly': {
      const startMonth = expense.startDate ? parseMonth(expense.startDate).getMonth() : 0;
      const diff = (currentDate.getMonth() - startMonth + 12) % 12;
      return diff % 3 === 0 ? amount : 0;
    }
    case 'once': {
      const target = expense.startDate ? formatMonth(parseMonth(expense.startDate)) : null;
      return target === formatMonth(currentDate) ? amount : 0;
    }
    default: return amount;
  }
}

function getYearsActive(item, currentDate) {
  if (!item.startDate) return 0;
  const start = parseMonth(item.startDate);
  const diffMs = currentDate.getTime() - start.getTime();
  return Math.max(0, diffMs / (365.25 * 24 * 60 * 60 * 1000));
}
