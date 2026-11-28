# 7-Eleven West Jones ERP Prototype

A class prototype ERP for **7-Eleven West Jones Residences**, Sambag II, Cebu City.
Plain **HTML, CSS and JavaScript**. No backend, no install, no build step.

> Class project. Not affiliated with Philippine Seven Corporation or 7-Eleven, Inc.

## Modules and groups

| # | Module | Group | Folder | Status |
|---|---|---|---|---|
| 1 | Human Resources | Samson Group | [`modules/hr`](modules/hr) | Working: employees, roster, attendance, payroll |
| 2 | Manufacturing | Pialan Group | [`modules/manufacturing`](modules/manufacturing) | Starter page |
| 3 | Sales | Malingin Group | [`modules/sales`](modules/sales) | Starter page |
| 4 | Finance | Montebon Group | [`modules/finance`](modules/finance) | Starter page |
| 5 | Procurement | Capuras Group | [`modules/procurement`](modules/procurement) | Starter page |
| 6 | Business Intelligence | Galing-galing Group | [`modules/bi`](modules/bi) | Starter page |

Documents: [Overall IMRAD](docs/00-overall-imrad.md) · [HR IMRAD](docs/modules/hr/hr-imrad.md)

## Run it on your computer (VS Code)

1. Install [VS Code](https://code.visualstudio.com/) and [Git](https://git-scm.com/).
2. Clone the repo: **View → Command Palette → `Git: Clone`**, paste the repo URL.
3. Install the **Live Server** extension (VS Code will suggest it when you open the folder).
4. Right-click `index.html` → **Open with Live Server**. The site opens at `http://127.0.0.1:5500`, and it reloads when you save.

Opening `index.html` by double-clicking also works.

## Folder layout

```
index.html               Home / dashboard
assets/css/style.css     Shared styles (buttons, tables, cards, tabs)
assets/js/store.js       Shared data layer (ERP.get / ERP.set ...)
assets/js/nav.js         Shared top menu and footer
data/shared.seed.js      Sample data used by several modules (store info, products)
data/hr.seed.js          HR sample data
modules/<module>/        One folder per group: index.html, <module>.js, optional .css
docs/                    IMRAD documents
```

## How modules share data

There is no database. Data is saved in each browser's **localStorage**, so every module can read the others' data.

```js
ERP.get('hr.employees')                 // read a list (any module can read)
ERP.set('sales.transactions', list)     // replace your own list
ERP.add('sales.transactions', { total: 120 }, 'TX')   // add one item, gets an id
ERP.update('sales.transactions', id, { total: 150 })
ERP.remove('sales.transactions', id)
ERP.peso(1234.5)  // "₱1,234.50"
ERP.esc(text)     // escape text before putting it in innerHTML
```

**Rules**
- Only **write** keys that start with your module name (`sales.`, `finance.` ...). Read anything.
- Put your starting data in `data/<module>.seed.js` with `ERP.registerSeed('<module>', { ... })`, then add a `<script>` line for it on every page, right after the other seed files.
- **Reset demo data** (footer button) clears this browser's data and reloads the seeds. Data does not sync between computers.

### Data already available

| Key | Owner | What it is |
|---|---|---|
| `shared.store` | all | Store name, address, operator |
| `shared.products` | all | Product list with prices |
| `hr.employees` | HR | Employees, positions, daily rates |
| `hr.schedule` | HR | Shift roster (`date`, `employeeId`, `shift` M/A/N) |
| `hr.attendance` | HR | Time in / time out records |
| `hr.payrollRuns` | HR | Saved payroll runs with totals (for Finance and BI) |
| `hr.settings` | HR | Minimum wage (₱582) and pay rates |

## Team workflow (GitHub)

1. **Pull first**: in VS Code, click **Sync** (or run `git pull`) before you start.
2. **Make a branch** for your change: `git checkout -b sales/pos-page`. Name it `<module>/<what>`.
3. **Edit only your module folder** (and your seed file). Ask in the group chat before changing shared files (`assets/`, `data/shared.seed.js`, `index.html`).
4. **Commit and push**: Source Control panel → write a message → **Commit** → **Publish Branch**.
5. **Open a pull request** on GitHub into `main`. Another member reviews it and merges.

## Publish with GitHub Pages

Repo **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)`** → Save.
After a minute the site is live at **https://nikky1209.github.io/7-eleven/**.

Repository: https://github.com/Nikky1209/7-eleven

## Tests

The HR pay rules have a small test you can run with Node.js:

```
node modules/hr/payroll.test.js
```
