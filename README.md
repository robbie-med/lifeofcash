# Life of Cash

A comprehensive personal cash flow modeler built for medical professionals and military service members. Runs entirely in the browser — no backend, no accounts, no data leaves your machine.

**Live:** [lifeofcash.robbiemed.org](https://lifeofcash.robbiemed.org)

## What It Does

Life of Cash projects your financial future month-by-month, modeling the unique financial landscape of physicians and military members:

- **Income modeling** with W-2/1099 classification, career phase linking, and annual raises
- **Student loan engine** with IDR plans (SAVE, PAYE, IBR, ICR), PSLF tracking (120 qualifying payments), and refinance modeling
- **Tax-aware simulation** — federal income tax, FICA, self-employment tax (15.3% on 1099 income), and state tax
- **Retirement accounts** with IRS contribution limits (TSP $23.5k, IRA $7k, HSA $4.3k) and employer matching
- **Debt payoff strategies** — avalanche vs snowball with side-by-side comparison
- **Career phase timeline** that auto-generates income streams from PGY salary tables and specialty presets
- **Financial Independence tracking** — FI number (25x expenses), progress percentage, projected FI date, Coast FI
- **Savings rate** — calculated and displayed as a first-class KPI with WCI-recommended targets
- **Scenario comparison engine** — PSLF vs refinance, moonlighting impact (after SE tax), rent vs buy, debt strategy comparison
- **Insurance needs assessment** — disability and life insurance calculators, SGLI/VGLI for military
- **Emergency fund tracker** — flags if liquid savings < 3 months of expenses
- **Household panel** — spouse income, filing strategy optimization for IDR, household size

## Who It's For

Built with these financial frameworks in mind:
- **White Coat Investor** — savings rate as the primary metric, 20%+ target
- **Physician on FIRE** — FI number tracking, Coast FI calculations
- **Military physician planning** — Guard/Reserve drill pay, BAH/BAS (tax-free), TSP with BRS matching, SCRA state tax benefits

## Tech Stack

- Vanilla JavaScript (ES modules, no build step)
- Chart.js 4.x for visualizations
- CSS custom properties for light/dark theming
- localStorage for persistence + JSON export/import
- Served as a static SPA via nginx + Let's Encrypt SSL

## Project Structure

```
css/
  variables.css          # Light/dark theme system
  layout.css             # App shell, sidebar, grid
  components.css         # Cards, forms, modals, badges
  responsive.css         # Tablet + mobile breakpoints

js/
  app.js                 # Entry point, routing, state wiring
  state.js               # Central store with pub/sub
  storage.js             # localStorage + JSON import/export

  engine/
    simulator.js         # Month-by-month projection engine
    tax.js               # Federal + FICA + SE tax + state tax
    debt.js              # Snowball/avalanche payment processing
    loans.js             # IDR plans, PSLF, standard repayment
    interest.js          # Compound interest calculations
    military.js          # Guard/AD pay, BAH, BAS, TSP match
    retirement.js        # Contribution limits, FI metrics, savings rate
    housing.js           # Mortgage amortization, rent vs buy
    insurance.js         # Disability/life needs, SGLI
    scenarios.js         # State cloning, parallel simulation, comparison

  ui/
    router.js            # Hash-based SPA router
    charts.js            # Chart.js wrapper with theming
    forms.js             # Reusable form generators
    modal.js             # Modal dialog system
    panel-dashboard.js   # KPIs, charts, annual summary
    panel-career.js      # Career timeline with presets
    panel-income.js      # Income streams (W-2/1099)
    panel-expenses.js    # Expenses by category
    panel-accounts.js    # Bank/investment accounts
    panel-debts.js       # Debts with IDR/PSLF support
    panel-household.js   # Spouse, insurance, emergency fund
    panel-events.js      # One-time financial events
    panel-scenarios.js   # Decision tools and comparisons
    panel-settings.js    # Simulation params, tax settings, FI target

  data/
    tax-brackets.js      # 2025 federal brackets, FICA, SE tax
    military-pay.js      # 2025 officer pay tables, BAH, BAS
    career-presets.js    # Career templates, salary defaults
```

## Running Locally

No build step required. Just serve the directory:

```bash
# Python
python3 -m http.server 8080

# Node
npx serve .

# Or just open index.html in a browser (ES modules need a server)
```

## Data Privacy

All data is stored in your browser's `localStorage`. Nothing is sent to any server. Use the JSON export feature to back up your data.

## License

MIT
