// Housing engine: mortgage amortization, physician mortgage, rent vs buy comparison

/**
 * Calculate monthly mortgage payment (PITI breakdown).
 *
 * @param {number} homePrice - Purchase price
 * @param {number} downPaymentPercent - Down payment as decimal (e.g., 0.20 = 20%)
 * @param {number} annualRate - Mortgage interest rate as decimal
 * @param {number} termYears - Loan term in years (15, 20, 30)
 * @param {number} annualPropertyTaxRate - Property tax rate (e.g., 0.012 = 1.2%)
 * @param {number} monthlyInsurance - Homeowner's insurance per month
 * @param {boolean} physicianMortgage - If true, no PMI regardless of down payment
 * @returns {{ principal, interest, tax, insurance, pmi, total, loanAmount }}
 */
export function calcMortgagePayment(
  homePrice,
  downPaymentPercent = 0.20,
  annualRate = 0.065,
  termYears = 30,
  annualPropertyTaxRate = 0.012,
  monthlyInsurance = 150,
  physicianMortgage = false
) {
  const downPayment = homePrice * downPaymentPercent;
  const loanAmount = homePrice - downPayment;
  const monthlyRate = annualRate / 12;
  const totalPayments = termYears * 12;

  // Principal + Interest (standard amortization)
  let monthlyPI;
  if (monthlyRate === 0) {
    monthlyPI = loanAmount / totalPayments;
  } else {
    monthlyPI = loanAmount * (monthlyRate * Math.pow(1 + monthlyRate, totalPayments))
      / (Math.pow(1 + monthlyRate, totalPayments) - 1);
  }

  // Property tax
  const monthlyTax = (homePrice * annualPropertyTaxRate) / 12;

  // PMI: typically 0.5-1% of loan annually, required if < 20% down
  let monthlyPMI = 0;
  if (!physicianMortgage && downPaymentPercent < 0.20) {
    monthlyPMI = (loanAmount * 0.007) / 12; // ~0.7% average PMI rate
  }

  return {
    principal: monthlyPI - (loanAmount * monthlyRate), // first month principal
    interest: loanAmount * monthlyRate, // first month interest
    tax: monthlyTax,
    insurance: monthlyInsurance,
    pmi: monthlyPMI,
    total: monthlyPI + monthlyTax + monthlyInsurance + monthlyPMI,
    loanAmount,
    downPayment,
    monthlyPI,
  };
}

/**
 * Generate full amortization schedule.
 *
 * @param {number} loanAmount
 * @param {number} annualRate
 * @param {number} termYears
 * @returns {Array<{ month, principal, interest, balance }>}
 */
export function amortizationSchedule(loanAmount, annualRate, termYears) {
  const monthlyRate = annualRate / 12;
  const totalPayments = termYears * 12;
  const schedule = [];

  let balance = loanAmount;
  let monthlyPayment;
  if (monthlyRate === 0) {
    monthlyPayment = loanAmount / totalPayments;
  } else {
    monthlyPayment = loanAmount * (monthlyRate * Math.pow(1 + monthlyRate, totalPayments))
      / (Math.pow(1 + monthlyRate, totalPayments) - 1);
  }

  for (let m = 1; m <= totalPayments && balance > 0; m++) {
    const interest = balance * monthlyRate;
    const principal = Math.min(monthlyPayment - interest, balance);
    balance = Math.max(0, balance - principal);
    schedule.push({ month: m, principal, interest, balance });
  }

  return schedule;
}

/**
 * Simple rent vs buy comparison over a time horizon.
 *
 * @param {object} params
 * @param {number} params.homePrice
 * @param {number} params.downPaymentPercent
 * @param {number} params.mortgageRate
 * @param {number} params.termYears
 * @param {number} params.propertyTaxRate
 * @param {number} params.monthlyInsurance
 * @param {number} params.maintenancePercent - annual maintenance as % of home value
 * @param {number} params.appreciationRate - annual home appreciation
 * @param {number} params.monthlyRent
 * @param {number} params.rentIncreaseRate - annual rent increase
 * @param {number} params.investmentReturn - return on invested savings
 * @param {number} params.years - comparison horizon
 * @param {boolean} params.physicianMortgage
 * @returns {{ buyTotalCost, rentTotalCost, buyEquity, rentInvestments, buyNetCost, rentNetCost, breakEvenYears }}
 */
export function rentVsBuy({
  homePrice = 400000,
  downPaymentPercent = 0.20,
  mortgageRate = 0.065,
  termYears = 30,
  propertyTaxRate = 0.012,
  monthlyInsurance = 150,
  maintenancePercent = 0.01,
  appreciationRate = 0.03,
  monthlyRent = 2000,
  rentIncreaseRate = 0.03,
  investmentReturn = 0.07,
  years = 5,
  physicianMortgage = false,
} = {}) {
  const months = years * 12;
  const mortgage = calcMortgagePayment(homePrice, downPaymentPercent, mortgageRate, termYears, propertyTaxRate, monthlyInsurance, physicianMortgage);
  const schedule = amortizationSchedule(mortgage.loanAmount, mortgageRate, termYears);

  let buyTotalCost = mortgage.downPayment; // closing costs not included for simplicity
  let rentTotalCost = 0;
  let rentInvestments = mortgage.downPayment; // renter invests the down payment
  const monthlyInvestReturn = Math.pow(1 + investmentReturn, 1 / 12) - 1;

  let currentRent = monthlyRent;
  let homeValue = homePrice;

  for (let m = 0; m < months; m++) {
    // Buy costs
    const scheduleMonth = schedule[m];
    if (scheduleMonth) {
      buyTotalCost += mortgage.monthlyPI + mortgage.tax + mortgage.insurance + mortgage.pmi;
    }
    // Maintenance
    buyTotalCost += (homeValue * maintenancePercent) / 12;

    // Rent costs
    if (m > 0 && m % 12 === 0) {
      currentRent *= (1 + rentIncreaseRate);
    }
    rentTotalCost += currentRent;

    // Renter invests the difference
    const buyCost = (scheduleMonth ? mortgage.monthlyPI + mortgage.tax + mortgage.insurance + mortgage.pmi : 0) + (homeValue * maintenancePercent) / 12;
    const savings = Math.max(0, buyCost - currentRent);
    rentInvestments = rentInvestments * (1 + monthlyInvestReturn) + savings;

    // Appreciation
    if (m > 0 && m % 12 === 0) {
      homeValue *= (1 + appreciationRate);
    }
  }

  // Equity at end
  const remainingBalance = schedule[months - 1]?.balance || 0;
  const buyEquity = homeValue - remainingBalance;

  const buyNetCost = buyTotalCost - buyEquity;
  const rentNetCost = rentTotalCost - rentInvestments;

  // Breakeven: find year where buying becomes cheaper
  let breakEvenYears = null;
  // Simplified: compare net costs year by year
  for (let y = 1; y <= years; y++) {
    const m = y * 12;
    const eqAtYear = homePrice * Math.pow(1 + appreciationRate, y) - (schedule[m - 1]?.balance || 0);
    if (eqAtYear > mortgage.downPayment) {
      breakEvenYears = y;
      break;
    }
  }

  return { buyTotalCost, rentTotalCost, buyEquity, rentInvestments, buyNetCost, rentNetCost, breakEvenYears };
}
