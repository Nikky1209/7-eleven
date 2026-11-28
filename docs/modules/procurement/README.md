# Procurement module (Capuras Group)

Open: `modules/procurement/index.html` · Login `procurement` / `proc123`

## What it does

| Tab | Features |
|---|---|
| Stock levels | Every product and raw material: on hand, reorder point, on order, average daily use, days left, value. **Create orders for low items** makes draft POs per supplier. Stock count form (saves the difference as an adjustment). Item history |
| Purchase orders | Create / edit / send / cancel orders; late orders flagged |
| Receiving | Receive against an order, partial deliveries, notes; discrepancy report; receipts with paid / unpaid status from Finance |
| Suppliers | PSC distribution center and sample direct / local suppliers, lead times |
| Typhoon-ready stock | Target quantities of water, noodles, canned food, ice ...; readiness %; **Order the shortfall** |
| Items & reorder rules | Reorder point, reorder qty, supplier per item; add raw materials |

## Files

| File | What to edit it for |
|---|---|
| `modules/procurement/index.html`, `procurement.js` | The page |
| `assets/js/inventory.js` | Shared stock calculator (talk to the other groups before changing) |
| `assets/js/inventory.test.js` | `node assets/js/inventory.test.js` |
| `data/procurement.seed.js` | Materials, suppliers, rules, sample orders and deliveries |

## Data it writes

`procurement.materials`, `.suppliers`, `.stockRules`, `.openingStock`, `.purchaseOrders`, `.receipts`, `.adjustments`, `.disasterList`.

## Ideas to extend

Supplier performance (on-time %, short deliveries), expiry dates per delivery, returns to supplier.
