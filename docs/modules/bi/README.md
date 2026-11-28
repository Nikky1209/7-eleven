# Business Intelligence module (Galing-galing Group)

Open: `modules/bi/index.html` · Login `bi` / `bi123`

## What it does

| Tab | Features |
|---|---|
| Dashboard | KPI tiles (net sales, gross margin, net income, labor %, wastage %, payment failure %, basket, items to reorder) with targets; net sales per day with event days highlighted; labor cost % per day; top products; payment mix with failure rates; wastage by item |
| Operations | Average sales per hour next to average crew on duty per hour (from the HR roster) with the busiest hours per crew member; stock alerts; cash over / short by shift |
| Weather & outages | Log rain, typhoon, outage, holiday, payday; see each event day's sales vs. a normal day |
| Targets | Daily sales, max labor %, max wastage %, max payment failure % |

Periods: Today, last 7 full days, last 14 full days.

## Files

| File | What to edit it for |
|---|---|
| `modules/bi/index.html`, `bi.js`, `bi.css` | The dashboard |
| `modules/bi/charts.js` | Small SVG bar and stacked-bar charts (no library) |
| `data/bi.seed.js` | Sample events (match the rain day and outage in the sales sample) and targets |

BI reuses other modules' rules: `modules/hr/payroll.js`, `modules/sales/pos.js`, `modules/finance/pnl.js`, `assets/js/inventory.js`.

## Data it writes

`bi.events`, `bi.targets`. Everything else is read-only.

## Ideas to extend

Week-over-week comparison, CSV export, sales forecast for the next 7 days, competitor / foot-traffic notes.
