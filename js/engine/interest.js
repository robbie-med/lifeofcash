// Compound interest calculations for accounts

/**
 * Calculate monthly interest earned on a balance at a given APY.
 * Uses monthly compounding: monthly_rate = (1 + APY)^(1/12) - 1
 */
export function calcMonthlyInterest(balance, annualRate) {
  if (annualRate <= 0 || balance <= 0) return 0;
  const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;
  return balance * monthlyRate;
}

/**
 * Project future value of an account with monthly contributions.
 * FV = PV * (1 + r)^n + PMT * [((1 + r)^n - 1) / r]
 */
export function futureValue(presentValue, monthlyContribution, annualRate, months) {
  const r = Math.pow(1 + annualRate, 1 / 12) - 1;
  if (r === 0) return presentValue + monthlyContribution * months;
  const compounded = presentValue * Math.pow(1 + r, months);
  const annuity = monthlyContribution * ((Math.pow(1 + r, months) - 1) / r);
  return compounded + annuity;
}
