# 7-Eleven West Jones ERP Prototype

A class prototype ERP for **7-Eleven West Jones Residences**, Sambag II, Cebu City.
Plain **HTML, CSS and JavaScript**. No backend, no install, no build step.

> Class project. Not affiliated with Philippine Seven Corporation or 7-Eleven, Inc.

## Modules and groups

| # | Module | Group | Folder | Status |
|---|---|---|---|---|
| # | Module | Group | Folder | What works | Guide |
|---|---|---|---|---|---|
| 1 | Human Resources | Samson Group | [`modules/hr`](modules/hr) | HR platform: home to-dos, employee profiles, org chart, onboarding/offboarding, roster, attendance, time off, payroll, PH compliance, reports, app access | [HR IMRAD](docs/modules/hr/hr-imrad.md) |
| 2 | Manufacturing | Pialan Group | [`modules/manufacturing`](modules/manufacturing) | Food counter board, production plan, batches with expiry, wastage, recipes (BOM) | [Guide](docs/modules/manufacturing/README.md) |
| 3 | Sales | Malingin Group | [`modules/sales`](modules/sales) | POS (cash, GCash, Maya, card), failed-payment log, senior/PWD, promos, receipts, daily report | [Guide](docs/modules/sales/README.md) |
| 4 | Finance | Montebon Group | [`modules/finance`](modules/finance) | Profit & loss, shift cash count, expenses, supplier payables, payroll cost | [Guide](docs/modules/finance/README.md) |
| 5 | Procurement | Capuras Group | [`modules/procurement`](modules/procurement) | Stock levels, reorder, purchase orders, receiving, discrepancies, suppliers, typhoon stock | [Guide](docs/modules/procurement/README.md) |
| 6 | Business Intelligence | Galing-galing Group | [`modules/bi`](modules/bi) | Dashboard, peak hours vs. staff, weather / outage impact, targets | [Guide](docs/modules/bi/README.md) |

All six modules work and share data. Each group's job now is to **review, improve and present its own module**: read your guide, try every tab, change what your group wants, and write your module IMRAD (use the HR one as a template).

Documents: [Overall IMRAD](docs/00-overall-imrad.md) · [HR IMRAD](docs/modules/hr/hr-imrad.md) · [How the modules share data](docs/integration.md)

## Run it on your computer (VS Code)

1. Install [VS Code](https://code.visualstudio.com/) and [Git](https://git-scm.com/).
2. Clone the repo: **View → Command Palette → `Git: Clone`**, paste the repo URL.
3. Install the **Live Server** extension (VS Code will suggest it when you open the folder).
4. Right-click `index.html` → **Open with Live Server**. The site opens at `http://127.0.0.1:5500`, and it reloads when you save.

Opening `index.html` by double-clicking also works.

## How each group gets to its module

There are two kinds of access.

**1. In the app (login).** Open the site and log in with your group's account. You only see and can open your own module. Other modules show as locked, and opening their address directly shows an "Access denied" page. The admin (store manager) account opens all six.

| Username | Password | Can open |
|---|---|---|
| `admin` | `admin123` | All modules (store manager) |
| `hr` | `hr123` | HR (Samson Group) |
| `manufacturing` | `mfg123` | Manufacturing (Pialan Group) |
| `sales` | `sales123` | Sales (Malingin Group) |
| `finance` | `fin123` | Finance (Montebon Group) |
| `procurement` | `proc123` | Procurement (Capuras Group) |
| `bi` | `bi123` | BI (Galing-galing Group) |

**Store crew (My HR).** Crew log in with their **employee ID and 4-digit PIN** (demo: `E004` / `1234`; every sample employee starts with PIN `1234`). They land on **My HR** (`modules/hr/crew.html`), a phone-style app where they clock in and out, see their shifts and time records, ask for time off, read payslips from saved payroll runs, update their contact details and change their PIN. HR sets or resets a PIN in the employee's profile (blank makes a new random one).

**Job applicants (Apply page).** Anyone can open `modules/hr/apply.html` (linked from the login page as "Looking for a job?") to see open jobs and apply, no account needed. Applications land in HR → **Hiring** as *New* and show in the notification bell until HR acts. HR sets an interview, makes an offer, and clicks **Hire** to open the hire form already filled in from the application, which starts onboarding.

**Demo data (HR).** Sample data is generated around the day it first loads, so press **Reset demo data** (page footer) on the presenting computer on the day of the demo. It includes: time records from the start of the previous pay period up to today (today's morning crew already clocked in, except Mark E004, left for a live clock-in); two saved payroll runs before that, so payslips and Finance totals have history (the last finished period is left unsaved so it can be run live); basic pay earned earlier in the year (`ytdOpening` on each employee) so 13th month pay covers the whole year; 11 time-off requests in every status; finished onboarding checklists for two past hires; a former employee (E010) with a finished offboarding; 7 applicants in every hiring stage, including an interview today at 2 PM; and a part-timer, Jessa Cabahug (E011), on 4-hour evening and weekend breakfast rush shifts, who is put over her 24-hour weekly limit next week so the part-time warning shows.

**Cache.** HR pages load their files with `?v=YYYYMMDD`. Change that number when you publish an update, so browsers fetch the new files instead of an old copy.

**Store time clock.** HR or the admin opens **Store time clock** from the HR side menu (`modules/hr/kiosk.html`) on the store tablet. Crew tap their name and enter their PIN. Punches from the clock and from My HR are saved in the same attendance records HR and payroll use, marked "Clock" or "My HR".

The accounts live in one file, [`data/accounts.js`](data/accounts.js). This is a demo login that runs only in the browser. Anyone can read the passwords in that file, so it is **not real security**. Never put real passwords or personal data in it.

**2. In the code (GitHub).** The repo owner adds each member as a collaborator (repo **Settings → Collaborators**). Each group then edits only its own folder, `modules/<module>/` plus `data/<module>.seed.js`, on its own branch and opens a pull request (see [Team workflow](#team-workflow-github)).

Every page loads all seed files, then `data/accounts.js`, then `assets/js/nav.js` (copy the `<script>` block from any module page).

## Folder layout

```
index.html               Login page (the site opens here)
login.html               Old link, forwards to index.html
denied.html              Shown when a group opens another group's module
data/accounts.js         Login accounts (one per module + admin)
assets/css/style.css     Shared styles (buttons, tables, cards, tabs)
assets/js/store.js       Shared data layer (ERP.get / ERP.set ...)
assets/js/nav.js         Shared top menu and footer
assets/js/inventory.js   Shared stock calculator (stock = deliveries + production - wastage - sales)
data/shared.seed.js      Sample data used by several modules (store info, products)
data/<module>.seed.js    Each module's sample data (sales, manufacturing, procurement, finance, bi, hr)
modules/<module>/        One folder per group: index.html, <module>.js, optional .css, rules file + test
docs/                    IMRAD documents, module guides, integration notes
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
- Put your starting data in `data/<module>.seed.js` with `ERP.registerSeed('<module>', { ... })`. Seeds load in this order on every page: shared, hr, sales, manufacturing, procurement, finance, bi (later seeds read earlier ones).
- If you change the shape of seed data, bump `DATA_VERSION` in `assets/js/store.js` so old demo data is reset once.
- **Reset demo data** (footer button) clears this browser's data and reloads the seeds. Data does not sync between computers.
- Sample sales, batches, deliveries and cash counts are generated around **today** the first time a browser opens the site, so the demo always looks current.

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
| `sales.transactions` | Sales | Every sale or failed payment: lines, discounts, total, method, status, cashier |
| `sales.promos` | Sales | Promos (% off, products, days, time window) |
| `manufacturing.recipes` | Manufacturing | Bill of materials per food item, holding time |
| `manufacturing.batches` | Manufacturing | Food cooked: product, qty, time, expiry, materials used |
| `manufacturing.wastage` | Manufacturing | Food / materials thrown away and why |
| `procurement.materials` | Procurement | Raw materials with cost |
| `procurement.suppliers` | Procurement | Suppliers and lead times |
| `procurement.stockRules` | Procurement | Reorder point, reorder qty, supplier per item |
| `procurement.purchaseOrders`, `procurement.receipts` | Procurement | Orders and deliveries received |
| `finance.expenses`, `finance.cashCounts`, `finance.payments` | Finance | Bills, shift drawer counts, supplier payments |
| `bi.events`, `bi.targets` | BI | Rain / outage log and dashboard targets |

Stock on hand is **calculated** by `ERPInventory.onHand(ERPInventory.load())`, not stored. See [docs/integration.md](docs/integration.md).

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

The money and stock rules have small tests you can run with Node.js:

```
node modules/hr/payroll.test.js
node modules/sales/pos.test.js
node modules/finance/pnl.test.js
node assets/js/inventory.test.js
```
