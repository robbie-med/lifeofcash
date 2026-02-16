// Retirement account contribution limits and FI calculations
// 2025 IRS limits

export const CONTRIBUTION_LIMITS = {
  tsp: 23500,          // TSP/401k/403b annual elective deferral limit
  '401k': 23500,       // same as TSP
  ira: 7000,           // Traditional + Roth IRA combined limit
  hsa_individual: 4300, // HSA individual
  hsa_family: 8550,     // HSA family
  catch_up_50: 7500,    // additional catch-up for 50+
};

// Map account types to their limit group
const LIMIT_GROUPS = {
  tsp_traditional: 'tsp',
  tsp_roth: 'tsp',
  '401k': '401k',
  '403b': '401k',
  ira_traditional: 'ira',
  ira_roth: 'ira',
  hsa: 'hsa',
};

/**
 * Get the annual contribution limit for an account type.
 * @param {string} accountType
 * @returns {number} Annual limit, or Infinity if no limit (brokerage, checking, etc.)
 */
export function getAnnualLimit(accountType) {
  const group = LIMIT_GROUPS[accountType];
  if (!group) return Infinity;
  return CONTRIBUTION_LIMITS[group] || Infinity;
}

/**
 * Track year-to-date contributions and enforce limits.
 * Returns the allowed contribution for this month.
 *
 * @param {string} accountType
 * @param {number} desiredContribution - what the user wants to contribute this month
 * @param {number} ytdContributed - how much has already been contributed this calendar year
 * @returns {number} The actual contribution allowed
 */
export function enforceContributionLimit(accountType, desiredContribution, ytdContributed) {
  const limit = getAnnualLimit(accountType);
  if (limit === Infinity) return desiredContribution;
  const remaining = Math.max(0, limit - ytdContributed);
  return Math.min(desiredContribution, remaining);
}

/**
 * Calculate employer match contribution.
 * Common patterns:
 * - 100% match up to X% of salary
 * - 50% match up to X% of salary
 * - TSP BRS: 1% auto + dollar-for-dollar up to 3% + 50 cents on 3-5%
 *
 * @param {number} employeeMonthlySalary - gross monthly salary
 * @param {number} employeeContribution - employee's monthly contribution
 * @param {number} matchPercent - employer match rate as decimal (e.g., 1.0 = 100% match, 0.5 = 50% match)
 * @param {number} matchLimitPercent - max % of salary employer will match (e.g., 6 means 6%)
 * @returns {number} Monthly employer match
 */
export function calcEmployerMatch(employeeMonthlySalary, employeeContribution, matchPercent, matchLimitPercent) {
  if (!matchPercent || !matchLimitPercent) return 0;
  const maxMatchableSalary = employeeMonthlySalary * (matchLimitPercent / 100);
  const matchableContribution = Math.min(employeeContribution, maxMatchableSalary);
  return matchableContribution * matchPercent;
}

/**
 * Determine if an account type uses investment returns (variable) vs guaranteed interest.
 * @param {string} accountType
 * @returns {boolean}
 */
export function isInvestmentAccount(accountType) {
  return ['brokerage', 'tsp_traditional', 'tsp_roth', 'ira_traditional', 'ira_roth', '401k', '403b', 'hsa'].includes(accountType);
}

/**
 * Calculate FI (Financial Independence) metrics.
 *
 * @param {number} targetAnnualSpending - desired annual spending in retirement
 * @param {number} currentInvestableAssets - current total in investment accounts
 * @param {number} monthlyInvestmentContribution - monthly amount going into investments
 * @param {number} expectedReturn - annual expected return (e.g., 0.07)
 * @returns {{ fiNumber, fiPercent, projectedFIDate, coastFINumber, isCoastFI }}
 */
export function calcFIMetrics(targetAnnualSpending, currentInvestableAssets, monthlyInvestmentContribution, expectedReturn = 0.07) {
  if (!targetAnnualSpending || targetAnnualSpending <= 0) {
    return { fiNumber: 0, fiPercent: 0, projectedFIMonths: null, coastFINumber: 0, isCoastFI: false };
  }

  // FI number = 25x annual spending (4% rule)
  const fiNumber = targetAnnualSpending * 25;
  const fiPercent = fiNumber > 0 ? currentInvestableAssets / fiNumber : 0;

  // Project months to FI using future value formula
  let projectedFIMonths = null;
  if (monthlyInvestmentContribution > 0 && expectedReturn > 0) {
    const r = Math.pow(1 + expectedReturn, 1 / 12) - 1;
    const needed = fiNumber - currentInvestableAssets;
    if (needed <= 0) {
      projectedFIMonths = 0;
    } else if (r > 0) {
      // FV = PV*(1+r)^n + PMT*((1+r)^n - 1)/r = fiNumber
      // Solve iteratively
      let balance = currentInvestableAssets;
      for (let m = 1; m <= 600; m++) { // max 50 years
        balance = balance * (1 + r) + monthlyInvestmentContribution;
        if (balance >= fiNumber) {
          projectedFIMonths = m;
          break;
        }
      }
    }
  }

  // Coast FI: amount needed now that will grow to FI number by age 65
  // with no additional contributions. Assumes 30 years of growth.
  // coastFI = fiNumber / (1 + return)^30
  const yearsToCoast = 30;
  const coastFINumber = fiNumber / Math.pow(1 + expectedReturn, yearsToCoast);
  const isCoastFI = currentInvestableAssets >= coastFINumber;

  return { fiNumber, fiPercent, projectedFIMonths, coastFINumber, isCoastFI };
}

/**
 * Calculate savings rate for a given month.
 * savingsRate = (grossIncome - taxes - expenses) / grossIncome
 * This includes both debt principal payments and investment contributions as "saving".
 */
export function calcSavingsRate(grossIncome, taxes, totalExpenses) {
  if (grossIncome <= 0) return 0;
  const saved = grossIncome - taxes - totalExpenses;
  return saved / grossIncome;
}
