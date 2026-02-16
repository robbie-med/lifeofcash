// Debt payment modeling with snowball/avalanche strategies

/**
 * Calculate minimum payment for a credit card.
 * Typically max(balance * minPercent, floor, balance + interest if balance < floor)
 */
export function calcCreditCardMinPayment(balance, interestRate, minPercent = 0.02, floor = 25) {
  if (balance <= 0) return 0;
  const pctPayment = balance * minPercent;
  const monthlyInterest = balance * (interestRate / 12);
  // Must cover at least interest + $1 principal, or floor, or pct
  return Math.min(balance + monthlyInterest, Math.max(pctPayment, floor, monthlyInterest + 1));
}

/**
 * Calculate minimum payment for a loan (fixed payment amortization).
 * If minimumPayment is specified, use it. Otherwise calculate from amortization.
 */
export function calcLoanMinPayment(balance, interestRate, minimumPayment, termMonths = 120) {
  if (balance <= 0) return 0;
  if (minimumPayment > 0) return Math.min(minimumPayment, balance + balance * interestRate / 12);

  // Standard amortization formula
  const r = interestRate / 12;
  if (r === 0) return balance / termMonths;
  return balance * (r * Math.pow(1 + r, termMonths)) / (Math.pow(1 + r, termMonths) - 1);
}

/**
 * Accrue one month of interest on a debt.
 */
export function accrueDebtInterest(balance, annualRate) {
  return balance * (annualRate / 12);
}

/**
 * Sort debts by payoff strategy.
 * Returns debt IDs in priority order for extra payments.
 */
export function sortDebtsByStrategy(debts, strategy = 'avalanche') {
  const active = debts.filter(d => d.balance > 0);

  switch (strategy) {
    case 'avalanche':
      // Highest interest rate first
      return active.sort((a, b) => b.interestRate - a.interestRate).map(d => d.id);
    case 'snowball':
      // Smallest balance first
      return active.sort((a, b) => a.balance - b.balance).map(d => d.id);
    case 'custom':
      // Preserve existing order
      return active.map(d => d.id);
    default:
      return active.sort((a, b) => b.interestRate - a.interestRate).map(d => d.id);
  }
}

/**
 * Process all debt payments for a single month.
 *
 * @param {Array} debts - Array of debt objects with { id, balance, interestRate, minimumPayment, type }
 * @param {string} strategy - 'avalanche' | 'snowball' | 'custom'
 * @param {number} extraPayment - Extra monthly amount beyond minimums
 * @returns {{ payments: Map<id, amount>, interestCharged: Map<id, amount>, newBalances: Map<id, amount>, totalPaid: number }}
 */
export function processDebtPayments(debts, strategy, extraPayment = 0) {
  const payments = new Map();
  const interestCharged = new Map();
  const newBalances = new Map();
  let totalPaid = 0;
  let remainingExtra = extraPayment;

  // First: accrue interest and calculate minimums
  const debtState = debts.map(d => {
    const interest = accrueDebtInterest(d.balance, d.interestRate);
    const balanceWithInterest = d.balance + interest;

    let minPay;
    if (d.type === 'credit_card') {
      minPay = calcCreditCardMinPayment(d.balance, d.interestRate);
    } else {
      minPay = calcLoanMinPayment(d.balance, d.interestRate, d.minimumPayment);
    }
    minPay = Math.min(minPay, balanceWithInterest);

    return { ...d, interest, balanceWithInterest, minPay };
  });

  // Pay minimums on all debts
  for (const d of debtState) {
    if (d.balanceWithInterest <= 0) {
      payments.set(d.id, 0);
      interestCharged.set(d.id, 0);
      newBalances.set(d.id, 0);
      continue;
    }

    payments.set(d.id, d.minPay);
    interestCharged.set(d.id, d.interest);
    newBalances.set(d.id, d.balanceWithInterest - d.minPay);
    totalPaid += d.minPay;
  }

  // Allocate extra payment according to strategy
  if (remainingExtra > 0) {
    const priorityOrder = sortDebtsByStrategy(
      debtState.filter(d => d.balanceWithInterest > 0),
      strategy
    );

    for (const debtId of priorityOrder) {
      if (remainingExtra <= 0) break;
      const currentBalance = newBalances.get(debtId) || 0;
      if (currentBalance <= 0) continue;

      const extraApplied = Math.min(remainingExtra, currentBalance);
      newBalances.set(debtId, currentBalance - extraApplied);
      payments.set(debtId, (payments.get(debtId) || 0) + extraApplied);
      totalPaid += extraApplied;
      remainingExtra -= extraApplied;
    }
  }

  return { payments, interestCharged, newBalances, totalPaid };
}
