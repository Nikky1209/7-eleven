# How the modules share data (integration)

All six modules run in the browser and share one store: `localStorage`, through `assets/js/store.js`.
Each module **writes only its own keys** (`sales.*`, `finance.*` ...) and **reads anything**.

## Who writes what

| Key | Written by | Read by |
|---|---|---|
| `shared.store`, `shared.products` | all (agree first) | everyone |
| `hr.employees` (incl. `apps` access record, `workSchedule` Full-time / Part-time, `weeklyHours`, `hoursPerDay`), `hr.shiftTypes`, `hr.schedule`, `hr.attendance`, `hr.settings`, `hr.payrollRuns`, `hr.leaveRequests`, `hr.leavePolicies`, `hr.workflows`, `hr.workflowTemplates`, `hr.apps`, `hr.activity`, `hr.jobOpenings`, `hr.applicants` | HR | Sales (cashier), Manufacturing (cook), Procurement (receiver), Finance (labor cost), BI |
| `sales.transactions`, `sales.promos`, `sales.settings` | Sales | Manufacturing (plan), Procurement (stock), Finance (P&L, cash count), BI |
| `manufacturing.recipes`, `manufacturing.batches`, `manufacturing.wastage`, `manufacturing.settings` | Manufacturing | Procurement (stock), Finance (food cost, wastage), BI |
| `procurement.materials`, `.suppliers`, `.stockRules`, `.openingStock`, `.purchaseOrders`, `.receipts`, `.adjustments`, `.disasterList` | Procurement | Manufacturing (recipes, stock), Sales (stock), Finance (payables, costs), BI |
| `finance.expenses`, `finance.cashCounts`, `finance.payments`, `finance.settings` | Finance | Procurement (paid / unpaid), BI |
| `bi.events`, `bi.targets` | BI | Manufacturing (wastage target), Finance (labor target) |

## The data flows the IMRAD describes, and where they happen

| From → To | What | Where in the code |
|---|---|---|
| HR → All | Employee status: only `Active` people appear on rosters and pickers; `Pre-hire` (onboarding) and `Inactive` (offboarded) are left out. Approved leave removes the person's shifts from `hr.schedule` | `modules/hr/hr-time.js` `decideLeave()`, `hr-workflows.js` |
| HR → Finance | Labor cost for any period | `modules/finance/finance.js` `laborCost()` runs HR's `HRPayroll.computePay` on attendance |
| HR → BI | Crew on duty per hour, labor % of sales | `modules/bi/bi.js` `renderOps()`, `laborGross()` |
| HR → All | Shift types (`hr.shiftTypes`): Morning, Afternoon and Night, plus 4-hour part-time rush shifts (B, L, E, marked `partTime`). Use `ERP.shiftHourList()` / `ERP.onDuty()` instead of hard-coding M/A/N hours, so part-timers count only in the hours they work | `assets/js/store.js`; BI peak-hours chart uses it |
| HR → Sales | Cashier on duty | `modules/sales/sales.js` `fillCashier()` |
| Sales → Finance | Net sales, cash expected per shift, e-wallet fees | `modules/finance/pnl.js` `computePnl()`, `expectedCash()` |
| Sales → Procurement / Manufacturing | Items sold lower stock; sales history drives the production plan | `assets/js/inventory.js`, `modules/manufacturing/manufacturing.js` `planFor()` |
| Manufacturing → Procurement | Batches use raw materials; wastage lowers stock | `assets/js/inventory.js` `movements()` |
| Procurement → Finance | Receipts become payables; item costs feed cost of goods sold | `modules/finance/finance.js` Payables tab, `ERPInventory.unitCost()` |
| All → BI | Dashboard | `modules/bi/bi.js` |

## Stock is calculated, not stored

Nobody owns a "stock" number. `assets/js/inventory.js` adds up:

```
opening count + deliveries received ± stock count adjustments
+ food made − raw materials used − wastage − paid sales
```

So a sale in Sales, a batch in Manufacturing or a delivery in Procurement changes stock everywhere at once, and every module still writes only its own keys.

## Seed order

Every page loads the seed files in this order, because later ones read earlier ones:

```
shared → hr → sales → manufacturing → procurement → finance → bi
```

If you change the shape of seed data, bump `DATA_VERSION` in `assets/js/store.js`. Browsers with old demo data are then reset once.
