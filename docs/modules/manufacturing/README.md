# Manufacturing module (Pialan Group)

Open: `modules/manufacturing/index.html` · Login `manufacturing` / `mfg123`

For a convenience store, manufacturing means **in-store food prep**: hotdogs on the roller grill, siopao and siomai in the steamer, rice meals, and iced coffee made to order.

## What it does

| Tab | Features |
|---|---|
| Food counter now | One card per station: fresh pieces on the counter, plan for this cooking window, made so far, time until the oldest batch expires, raw-material check, **Cook batch** button. Lists food past its holding time with **Throw away and log** |
| Production plan | Suggested batch size per cooking time (00, 06, 10, 14, 18, 22 h) from the last 7 days of sales + 10%, against what was actually made |
| Batches | Record a batch (checks raw materials first), list with expiry and status |
| Wastage | Log expired / damaged / spoiled items; wastage cost, rate vs. food made, by item |
| Recipes (BOM) | Bill of materials per product, food cost, margin, recipe editor |

## Files

| File | What to edit it for |
|---|---|
| `modules/manufacturing/index.html` | Layout |
| `modules/manufacturing/manufacturing.js` | Page behavior, plan formula (`planFor`) |
| `modules/manufacturing/manufacturing.css` | Station cards |
| `data/manufacturing.seed.js` | Recipes, settings (cooking times, buffer %), sample batches and wastage |

Raw materials (M001 ...) and their costs are kept by Procurement in `data/procurement.seed.js`.

## Data it writes

`manufacturing.recipes`, `manufacturing.batches` (each saves the materials it used), `manufacturing.wastage`, `manufacturing.settings`.

## Ideas to extend

Temperature / food-safety checklist per batch, commissary deliveries, weather-adjusted plan (fewer batches on rain days using BI events).
