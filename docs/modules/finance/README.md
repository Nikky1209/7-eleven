# Finance module (Montebon Group)

Open: `modules/finance/index.html` · Login `finance` / `fin123`

## What it does

| Tab | Features |
|---|---|
| Profit & loss | Today / last 7 days / this month / custom. Net sales → cost of goods sold → gross profit → franchise share → labor (HR), employer contributions, wastage (Manufacturing), e-wallet and card fees, bills → net income. Day-by-day table |
| Shift cash count | Count by denomination; expected = cash float + that shift's cash sales; over / short flagged past the tolerance |
| Expenses | Record bills and one-off spending; monthly bills are spread over the month in the P&L |
| Supplier payables | Every Procurement delivery is a bill; mark paid |
| Payroll cost | Labor cost per week from HR attendance vs. sales, and HR's saved payroll runs |
| Settings | Cash float, tolerance, franchise share %, employer contribution %, payment fees %, expense categories |

## Files

| File | What to edit it for |
|---|---|
| `modules/finance/index.html`, `finance.js`, `finance.css` | The page |
| `modules/finance/pnl.js` | P&L and cash math (no page code; BI reuses it) |
| `modules/finance/pnl.test.js` | `node modules/finance/pnl.test.js` |
| `data/finance.seed.js` | Settings, sample bills, cash counts, supplier payments |

## Assumptions to confirm (marked "check")

Franchise share of gross profit (20%), employer contributions (12% of gross pay), GCash / Maya 2% and card 2.5% fees. VAT is shown but not separated.

## Ideas to extend

Separate VAT (output vs. input), cash deposit tracking, budget vs. actual per month.
