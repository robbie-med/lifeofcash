// Core simulation engine - month-by-month financial projection
import { calcMonthlyTax } from './tax.js';
import { calcMonthlyInterest } from './interest.js';
import { processDebtPayments } from './debt.js';
import { calcIDRPayment, isPSLFQualifying, calcStandardPayment, PSLF_QUALIFYING_PAYMENTS } from './loans.js';
import { enforceContributionLimit, isInvestmentAccount, calcSavingsRate } from './retirement.js';

/**
 * Run a complete simulation from state.
 * Returns an array of monthly snapshots.
 */
export function simulate(state) {
  const { settings, incomeStreams, expenses, accounts, debts, debtStrategy, events, careerPhases } = state;
  const startDate = parseMonth(settings.startDate);
  const months = settings.months || 120;
  const inflationRate = settings.inflationRate || 0.03;
  const filingStatus = settings.filingStatus || 'single';
  const householdSize = settings.householdSize || 1;
  const stateTaxRate = settings.stateTaxRate || 0;
  const expectedInvestmentReturn = settings.expectedInvestmentReturn || 0.07;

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

  // Year-to-date contribution tracking (resets each Jan)
  const ytdContributions = {};
  for (const acct of accounts) {
    ytdContributions[acct.id] = 0;
  }

  const timeline = [];

  for (let i = 0; i < months; i++) {
    const currentDate = addMonths(startDate, i);
    const monthKey = formatMonth(currentDate);
    const yearIndex = Math.floor(i / 12);

    // Reset YTD contributions in January
    if (currentDate.getMonth() === 0 || i === 0) {
      for (const acct of accounts) {
        ytdContributions[acct.id] = 0;
      }
    }

    // Determine active career phase for this month
    const activePhase = findActivePhase(careerPhases, currentDate);

    // 1. Calculate income — check linkedPhaseId for career-linked streams
    let totalGrossIncome = 0;
    let totalTaxableIncome = 0;
    let totalTaxFreeIncome = 0;
    let totalW2Income = 0;
    let total1099Income = 0;
    const incomeBreakdown = [];

    for (const stream of incomeStreams) {
      // If stream is linked to a career phase, only active during that phase
      if (stream.linkedPhaseId) {
        const linkedPhase = careerPhases.find(p => p.id === stream.linkedPhaseId);
        if (linkedPhase && !isPhaseActiveInMonth(linkedPhase, currentDate)) continue;
      } else {
        if (!isActiveInMonth(stream, currentDate)) continue;
      }

      let amount = getMonthlyAmount(stream);
      // Apply annual raise
      if (stream.annualRaise && yearIndex > 0) {
        const yearsActive = getYearsActive(stream, currentDate);
        amount *= Math.pow(1 + stream.annualRaise / 100, yearsActive);
      }

      totalGrossIncome += amount;
      if (stream.isTaxable !== false) {
        totalTaxableIncome += amount;
        if (stream.is1099) {
          total1099Income += amount;
        } else {
          totalW2Income += amount;
        }
      } else {
        totalTaxFreeIncome += amount;
      }
      incomeBreakdown.push({ name: stream.name, amount, taxable: stream.isTaxable !== false, is1099: !!stream.is1099 });
    }

    // 2. Calculate taxes (annualized) — now with SE tax and state tax
    const annualTaxable = totalTaxableIncome * 12;
    const annualW2 = totalW2Income * 12;
    const annual1099 = total1099Income * 12;
    const taxes = calcMonthlyTax(annualTaxable, annualW2, filingStatus, annual1099, stateTaxRate);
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

    // 5. Process debt payments — with IDR integration for student loans
    const annualAGI = annualTaxable - (taxes.seDeduction * 12);
    const activeDebts = debts
      .filter(d => debtBalances[d.id] > 0)
      .map(d => {
        const balance = debtBalances[d.id];

        // Check for refinance: if past refinance date, use new rate/term
        let interestRate = d.interestRate;
        if (d.refinanceDate && monthKey >= d.refinanceDate && d.refinanceRate > 0) {
          interestRate = d.refinanceRate;
        }

        // For student loans on IDR plans, calculate payment from AGI
        let minimumPayment = d.minimumPayment;
        if (d.type === 'student_loan' && d.repaymentPlan && d.repaymentPlan.startsWith('idr_')) {
          minimumPayment = calcIDRPayment(annualAGI, d.repaymentPlan, householdSize);
        } else if (d.type === 'student_loan' && d.repaymentPlan === 'standard') {
          minimumPayment = calcStandardPayment(balance, interestRate);
        } else if (d.type === 'student_loan' && d.repaymentPlan === 'pslf') {
          // PSLF uses an IDR plan underneath — default to SAVE
          minimumPayment = calcIDRPayment(annualAGI, 'idr_save', householdSize);
        }

        return { ...d, balance, interestRate, minimumPayment };
      });

    const debtResult = processDebtPayments(
      activeDebts,
      debtStrategy.method,
      debtStrategy.extraMonthly
    );

    // Update debt balances and track PSLF
    for (const debt of debts) {
      if (debtResult.newBalances.has(debt.id)) {
        debtBalances[debt.id] = Math.max(0, debtResult.newBalances.get(debt.id));
      }
      // Track PSLF qualifying payments
      if (debt.type === 'student_loan' &&
          (debt.repaymentPlan === 'pslf' || (debt.repaymentPlan && isPSLFQualifying(debt.repaymentPlan, debt.employerType))) &&
          debtBalances[debt.id] > 0 &&
          debtResult.payments.has(debt.id) && debtResult.payments.get(debt.id) > 0) {
        debtPSLFCounts[debt.id] = (debtPSLFCounts[debt.id] || 0) + 1;
        // Forgiveness at 120 qualifying payments
        if (debtPSLFCounts[debt.id] >= PSLF_QUALIFYING_PAYMENTS) {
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

    // Process monthly contributions and interest with contribution limits
    let totalInterestEarned = 0;
    let totalInvestmentGrowth = 0;
    let totalRetirementContributions = 0;
    for (const acct of accounts) {
      // Monthly contributions (from default account) with limit enforcement
      if (acct.monthlyContribution > 0 && !acct.isDefault && defaultAccount) {
        const allowed = enforceContributionLimit(acct.type, acct.monthlyContribution, ytdContributions[acct.id] || 0);
        const transfer = Math.min(allowed, Math.max(0, accountBalances[defaultAccount.id]));
        accountBalances[defaultAccount.id] -= transfer;
        accountBalances[acct.id] = (accountBalances[acct.id] || 0) + transfer;
        ytdContributions[acct.id] = (ytdContributions[acct.id] || 0) + transfer;

        if (isInvestmentAccount(acct.type)) {
          totalRetirementContributions += transfer;
        }

        // Employer match (deposited into same account, doesn't count toward employee limit)
        if (acct.employerMatch > 0 && acct.employerMatchLimit > 0) {
          const grossMonthlySalary = totalW2Income; // approximate
          const maxMatchable = grossMonthlySalary * (acct.employerMatchLimit / 100);
          const matchContrib = Math.min(transfer, maxMatchable) * acct.employerMatch;
          accountBalances[acct.id] += matchContrib;
        }
      }

      // Interest/Growth
      const rate = isInvestmentAccount(acct.type)
        ? (acct.interestRate || expectedInvestmentReturn)
        : (acct.interestRate || 0);
      if (rate > 0) {
        const growth = calcMonthlyInterest(Math.max(0, accountBalances[acct.id] || 0), rate);
        accountBalances[acct.id] += growth;
        if (isInvestmentAccount(acct.type)) {
          totalInvestmentGrowth += growth;
        } else {
          totalInterestEarned += growth;
        }
      }
    }

    // 8. Calculate totals
    let totalAccountBalance = 0;
    let totalInvestableAssets = 0;
    const accountSnapshot = {};
    for (const acct of accounts) {
      const bal = accountBalances[acct.id] || 0;
      accountSnapshot[acct.id] = bal;
      totalAccountBalance += bal;
      if (isInvestmentAccount(acct.type)) {
        totalInvestableAssets += Math.max(0, bal);
      }
    }

    let totalDebt = 0;
    const debtSnapshot = {};
    for (const debt of debts) {
      const bal = debtBalances[debt.id] || 0;
      debtSnapshot[debt.id] = bal;
      totalDebt += bal;
    }

    const netWorth = totalAccountBalance - totalDebt;

    // 9. Savings rate: (grossIncome - taxes - expenses) / grossIncome
    const savingsRate = calcSavingsRate(totalGrossIncome, taxes.totalMonthly, totalExpenses);

    // 10. Record snapshot
    timeline.push({
      month: monthKey,
      monthIndex: i,
      grossIncome: totalGrossIncome,
      taxableIncome: totalTaxableIncome,
      taxFreeIncome: totalTaxFreeIncome,
      w2Income: totalW2Income,
      income1099: total1099Income,
      taxes: taxes.totalMonthly,
      federalTax: taxes.federalIncomeTax,
      ficaTax: taxes.fica,
      seTax: taxes.seTax,
      stateTax: taxes.stateTax,
      effectiveTaxRate: taxes.effectiveRate,
      netIncome,
      totalExpenses,
      eventTotal,
      debtPayments: debtResult.totalPaid,
      netCashFlow,
      interestEarned: totalInterestEarned,
      investmentGrowth: totalInvestmentGrowth,
      accounts: { ...accountSnapshot },
      totalAccountBalance,
      totalInvestableAssets,
      debts: { ...debtSnapshot },
      pslfCounts: { ...debtPSLFCounts },
      totalDebt,
      netWorth,
      savingsRate,
      incomeBreakdown,
      expenseBreakdown,
      activePhase: activePhase?.label || null,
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
      avgSavingsRate: 0,
      endingInvestableAssets: 0,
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
  const totalInterestEarned = timeline.reduce((sum, s) => sum + (s.interestEarned || 0) + (s.investmentGrowth || 0), 0);

  // Average savings rate (excluding months with zero income)
  const monthsWithIncome = timeline.filter(s => s.grossIncome > 0);
  const avgSavingsRate = monthsWithIncome.length > 0
    ? monthsWithIncome.reduce((sum, s) => sum + s.savingsRate, 0) / monthsWithIncome.length
    : 0;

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
    avgSavingsRate,
    endingInvestableAssets: last.totalInvestableAssets || 0,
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

function isPhaseActiveInMonth(phase, currentDate) {
  return isActiveInMonth(phase, currentDate);
}

function findActivePhase(phases, currentDate) {
  if (!phases || phases.length === 0) return null;
  // Return the last phase whose start date is <= currentDate
  let active = null;
  for (const phase of phases) {
    if (isPhaseActiveInMonth(phase, currentDate)) {
      active = phase;
    }
  }
  return active;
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
