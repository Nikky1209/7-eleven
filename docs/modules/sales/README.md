# Sales module (Malingin Group)

Open: `modules/sales/index.html` · Login `sales` / `sales123`

## What it does

| Tab | Features |
|---|---|
| Point of sale | Item buttons by category with live stock, cart with + / −, automatic promos, senior citizen / PWD 20% discount, cash with quick-cash buttons and change, GCash / Maya / card with **Payment confirmed** or **Payment failed** (logs the failure, problem P5), printable receipt, void with reason |
| Transactions | Every sale for a date, filter by payment and status, open any receipt |
| Daily sales report | Net / gross sales, discounts, VAT, average basket, sales by hour, by payment method (with fail %), by shift, products sold, failed-payments log |
| Promos | Add, edit, pause promos: % off chosen products, chosen days, time window (can cross midnight) |
| Products & stock | Price list with 7-day sales and how many can still be sold |

## Files

| File | What to edit it for |
|---|---|
| `modules/sales/index.html` | Layout, tabs, forms |
| `modules/sales/sales.js` | Page behavior |
| `modules/sales/pos.js` | Pricing, promos, change, report math (no page code; Finance and BI reuse it) |
| `modules/sales/pos.test.js` | Run `node modules/sales/pos.test.js` after changing `pos.js` |
| `modules/sales/sales.css` | Sales-only styles |
| `data/sales.seed.js` | Sample transactions (generated around today), promos, settings |

## Data it writes

`sales.transactions` (one per sale or failed attempt), `sales.promos`, `sales.settings`. Status is `Paid`, `Failed` or `Voided`; only `Paid` counts as a sale and lowers stock.

## Ideas to extend

Bundle promos (hotdog + coffee), loyalty points, cash-in / bills payment services, shift X-read / Z-read report, the real senior / PWD VAT exemption.
