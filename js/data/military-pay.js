// 2025 Military Pay Tables (Officer)
// Source: Defense Finance and Accounting Service (DFAS)
// Values are monthly base pay in USD
// Key: rank -> { yearsOfService: monthlyPay }

export const OFFICER_BASE_PAY = {
  'O-1': {
    0: 3826.20, 2: 3982.50, 3: 4814.10, 6: 4814.10, 8: 4814.10,
    10: 4814.10, 12: 4814.10, 14: 4814.10,
  },
  'O-1E': {
    0: 4814.10, 2: 5139.00, 3: 5314.80, 6: 5550.90, 8: 5754.00,
    10: 5754.00, 12: 5754.00, 14: 5754.00,
  },
  'O-2': {
    0: 4407.30, 2: 5018.70, 3: 5780.70, 6: 5980.50, 8: 6278.40,
    10: 6278.40, 12: 6278.40, 14: 6278.40,
  },
  'O-2E': {
    0: 5550.90, 2: 5754.00, 3: 5980.50, 6: 6184.50, 8: 6454.50,
    10: 6695.70, 12: 6695.70, 14: 6695.70,
  },
  'O-3': {
    0: 5103.60, 2: 5784.60, 3: 6247.50, 4: 6812.40, 6: 7143.60,
    8: 7503.30, 10: 7894.50, 12: 8130.60, 14: 8130.60,
    16: 8130.60, 18: 8130.60,
  },
  'O-3E': {
    0: 5784.60, 2: 6247.50, 3: 6578.40, 4: 6812.40, 6: 7090.20,
    8: 7503.30, 10: 7894.50, 12: 8130.60, 14: 8340.60,
    16: 8340.60, 18: 8340.60,
  },
  'O-4': {
    0: 5820.60, 2: 6734.40, 3: 7183.80, 4: 7284.90, 6: 7504.20,
    8: 7943.40, 10: 8402.40, 12: 8841.90, 14: 9141.00,
    16: 9351.30, 18: 9489.00, 20: 9489.00,
  },
  'O-5': {
    0: 6743.40, 2: 7596.60, 3: 8123.10, 4: 8217.60, 6: 8546.10,
    8: 8946.60, 10: 9283.20, 12: 9633.00, 14: 10032.90,
    16: 10440.90, 18: 10728.30, 20: 10969.20, 22: 10969.20,
  },
  'O-6': {
    0: 8083.20, 2: 8880.60, 3: 9459.00, 4: 9459.00, 6: 9498.00,
    8: 9672.30, 10: 9672.30, 12: 10218.30, 14: 10692.00,
    16: 11229.90, 18: 11763.00, 20: 12131.40, 22: 12459.90,
    24: 12773.70, 26: 12773.70,
  },
};

// BAS (Basic Allowance for Subsistence) - 2025 rate for officers
export const BAS_OFFICER = 325.82;

// BAH varies by location - user enters their own rate
// Default annual increase percentage for projection
export const BAH_DEFAULT_ANNUAL_INCREASE = 0.035;

// Special/Incentive Pays relevant to medical officers
export const MEDICAL_SPECIAL_PAY = {
  // Variable Special Pay (VSP) - for medical officers
  variableSpecialPay: {
    description: 'Medical Officer Variable Special Pay',
    annual: 12000, // $12,000/year during residency
  },
  // Board Certification Pay
  boardCertPay: {
    description: 'Board Certification Pay',
    annual: 6000, // $6,000/year
  },
  // Incentive Special Pay (ISP) - varies widely by specialty
  incentiveSpecialPay: {
    description: 'Incentive Special Pay (varies by specialty)',
    annualRange: { min: 20000, max: 75000 },
  },
  // Multi-Year Special Pay (MSP) - retention bonuses
  multiYearSpecialPay: {
    description: 'Multi-Year Retention Bonus',
    note: 'Varies by specialty and contract length',
  },
};

// BRS (Blended Retirement System) TSP matching
export const TSP_BRS_MATCH = {
  automatic: 0.01, // 1% automatic contribution
  matchRate: 1.0,  // dollar-for-dollar up to...
  matchMax: 0.05,  // 5% of base pay
  // Total max employer contribution: 5% (1% auto + 4% match on 5% contribution)
};

export const TSP_ANNUAL_LIMIT_2025 = 23500;

// National Guard drill pay multiplier
// Guard members get paid for 4 drill periods per drill weekend (1 weekend = 4 periods)
// Monthly pay = (daily base pay / 30) * 4 * number_of_drill_weekends_that_month
// Simplified: drill weekend pay = base_pay * 4 / 30 per drill period
// Standard: 48 drill periods per year (12 weekends x 4 periods)
export const GUARD_DRILL_PERIODS_PER_YEAR = 48;

// Annual Training: 15 days active duty pay
export const GUARD_AT_DAYS = 15;

/**
 * Look up base pay for a given rank and years of service.
 * Uses the closest matching YOS bracket (floor).
 */
export function getBasePay(rank, yearsOfService) {
  const table = OFFICER_BASE_PAY[rank];
  if (!table) return 0;

  const years = Object.keys(table).map(Number).sort((a, b) => a - b);
  let pay = table[years[0]];

  for (const y of years) {
    if (yearsOfService >= y) {
      pay = table[y];
    } else {
      break;
    }
  }

  return pay;
}

/**
 * Calculate monthly Guard drill pay.
 * Guard members receive base pay * (drillPeriods / 30) for each drill period.
 * Standard: 4 periods per weekend, 1 weekend per month = 4 periods/month.
 */
export function getGuardDrillMonthlyPay(rank, yearsOfService) {
  const monthlyBasePay = getBasePay(rank, yearsOfService);
  const dailyPay = monthlyBasePay / 30;
  const periodsPerMonth = GUARD_DRILL_PERIODS_PER_YEAR / 12; // 4
  return dailyPay * periodsPerMonth;
}

/**
 * Calculate annual training pay (15 days of active duty pay).
 * Returned as monthly amount (spread over 12 months for modeling).
 */
export function getGuardATMonthlyPay(rank, yearsOfService) {
  const monthlyBasePay = getBasePay(rank, yearsOfService);
  const dailyPay = monthlyBasePay / 30;
  const annualATPay = dailyPay * GUARD_AT_DAYS;
  return annualATPay / 12;
}
