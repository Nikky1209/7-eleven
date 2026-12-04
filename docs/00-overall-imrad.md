# A Prototype ERP System for 7-Eleven West Jones Residences, Cebu City

**Overall Project Documentation (IMRAD)**

| | |
|---|---|
| **Subject store** | 7-Eleven West Jones Residences, Uytengsu St., Sambag II, Cebu City |
| **Operator (franchisee)** | Merlion Retail Group *(as given by the class; not yet confirmed by a public source, see 2.3)* |
| **Licensor** | Philippine Seven Corporation (PSC), 7-Eleven master franchisee in the Philippines |
| **Status** | v1.0, 4 Dec 2026 (matches the built prototype; interviews done) |

| Module | Group |
|---|---|
| 1. Human Resources (HR) | Samson Group |
| 2. Manufacturing | Pialan Group |
| 3. Sales | Malingin Group |
| 4. Finance | Montebon Group |
| 5. Procurement | Capuras Group |
| 6. Business Intelligence (BI) | Galing-galing Group |

> **How to read the evidence tags.** Every problem in this document carries one tag:
> - **[S] Sourced**: stated in a published source (see References).
> - **[I] Inferred**: not published for this branch; reasoned from PH 7-Eleven / Cebu retail context.
> - **[C] Confirmed**: an inferred problem that the store manager or crew confirmed in the interviews (see 2.4).
>
> Public information about one single branch is very thin, so the store's own figures in this document (sales, headcount, wastage) are **working figures** for the prototype (see 3.2), not official records.

---

## Abstract

7-Eleven stores in the Philippines are growing fast (4,491 stores at end-2025, a 5,000th store due in Lapu-Lapu City, Cebu, in December 2026), but individual stores face falling same-store sales, rising electricity, fuel and labor costs, a new Central Visayas minimum wage of ₱582/day (effective 14 Oct 2026), unreliable cashless payments, weather disruption, and the usual convenience-store burdens of 24/7 shift staffing, perishable stock and cash security. Using desk research followed by interviews with the store manager and crew, this project identified ten problems at the West Jones Residences branch, a condominium-based store in Sambag II, Cebu City, and built a working six-module prototype ERP (HR, Manufacturing, Sales, Finance, Procurement, BI) that shares one set of employee, product and stock data. This document states the problems, how we gathered them, what we found, and how each module addresses them.

---

## 1. Introduction

### 1.1 Background

7-Eleven in the Philippines is run by **Philippine Seven Corporation (PSC)**. Stores are either company-owned or franchised; at end-2025, 53% were company-owned and 47% franchised [R4]. PSC supplies franchisees through a centralized distribution center and shares in profit margins and some operating costs such as power [R8]. 7-Eleven entered the Visayas in 2012 with its first Cebu stores [R8], and the Visayas and Mindanao are now the main focus of expansion: more than half of the ~400 new stores planned for 2026 are in VisMin [R3], and the 5,000th Philippine store opens in Lapu-Lapu City, Cebu, on 3 December 2026 [R2].

The subject store is located at **West Jones Residences**, a residential condominium by Vibo Land on Uytengsu Street, Sambag II, Cebu City, near Osmeña Boulevard and the Jones Avenue corridor [R10]. Its customers are a mix of condo residents, students from nearby schools, office workers, and passers-by **[C]**.

### 1.2 Problem statement

A franchised 7-Eleven store must hit PSC standards while controlling its own labor, cash and day-to-day operations. Store-level processes such as crew scheduling, attendance, payroll, stock receiving, wastage tracking, cash reconciliation and sales reporting are partly manual and split across separate tools **[C]**. This makes it hard for the operator to see, in one place, how the store is doing and why.

### 1.3 Objectives

1. Identify the current operational problems of 7-Eleven West Jones Residences and similar Cebu 7-Eleven stores.
2. Design a prototype ERP made of six integrated modules, each owned by one group.
3. Show how each module, and the data shared between them, addresses the problems found.

### 1.4 Rationale

**Why this system is needed (what problem it solves).** The West Jones branch runs 24 hours a day with a small crew, perishable food and a lot of cash, while costs are rising and same-store sales across 7-Eleven Philippines are falling (see 3.1). Today the operator's store-level records (crew schedules, time records, payroll, stock counts, wastage, cash reports, sales summaries) are kept in separate paper forms or spreadsheets **[C]**. Because these records are not connected:

- the operator cannot quickly see whether the store is making money each shift or each day;
- errors in payroll, cash counts and stock counts are found late;
- staffing is not matched to busy hours, so customers wait or labor cost is wasted;
- food wastage and stock-outs are not tracked well enough to fix them;
- the effect of rain, typhoons, power cuts and payment outages on sales cannot be measured.

An ERP puts all of these records in one system, so data entered once by one module (e.g., attendance in HR, a sale in Sales) is used by the others (payroll cost in Finance, dashboards in BI). The goal is fewer manual errors, faster reports, and decisions based on data.

**Who benefits:** the franchise operator and store manager (control and reports), shift supervisors (rosters, cash and stock checks), crew (correct pay, clear schedules), and customers (shorter queues, fewer stock-outs).

### 1.5 Assignment

**Where the system is assigned (deployed):** one store, **7-Eleven West Jones Residences**, Uytengsu St., Sambag II, Cebu City, operated as a franchise (by Merlion Retail Group, per the class brief) under Philippine Seven Corporation. Users are the store's operator/owner, store manager, shift supervisors and crew.

**Who is assigned to each module:**

| # | Module | Group | Main users at the store |
|---|---|---|---|
| 1 | Human Resources | Samson Group | Store manager, supervisors, crew (own records) |
| 2 | Manufacturing | Pialan Group | Crew assigned to food prep |
| 3 | Sales | Malingin Group | Cashiers, supervisors |
| 4 | Finance | Montebon Group | Operator, store manager |
| 5 | Procurement | Capuras Group | Store manager, receiving crew |
| 6 | Business Intelligence | Galing-galing Group | Operator, store manager |

### 1.6 Scope (system functionalities)

The prototype is a working web application (HTML, CSS, JavaScript) with six connected modules:

| Module | Functionalities (all built) |
|---|---|
| **HR** | One record per employee; public Apply page and applicant tracker; onboarding and offboarding checklists; 24/7 roster (Morning / Afternoon / Night) with minimum-staff warnings, plus 4-hour part-time rush shifts with a weekly hour limit; PIN store time clock and crew self-service (My HR); late, absent, overtime and night hours; time off with balances and short-shift warnings; semi-monthly payroll with the ₱582/day minimum wage, premiums, 2026 SSS / PhilHealth / Pag-IBIG and BIR withholding; payslips; compliance; reports |
| **Manufacturing** | Food counter board per station; production plan per cooking window from the last 7 days of sales; batches with raw-material check and expiry; wastage log with cost; recipes / bill of materials with food cost and margin |
| **Sales** | POS (cash, GCash, Maya, card) with failed-payment log; promos; senior citizen / PWD discount; receipts; daily sales report by hour, payment method, shift and product |
| **Finance** | Profit and loss (sales, cost of goods, franchise share, labor from HR, wastage, payment fees, bills); shift cash count by denomination with over / short; expenses; supplier payables from Procurement deliveries; weekly labor cost vs. sales |
| **Procurement** | Stock levels for products and raw materials; reorder points and purchase orders; receiving with partial deliveries and discrepancy reports; suppliers and lead times; typhoon-ready stock list with readiness score |
| **BI** | Dashboard of sales, margin, labor %, wastage % and payment failure % against targets; sales per hour vs. crew on duty; stock and cash alerts; effect of logged rain, typhoon, outage and payday events on sales |
| **Shared** | One menu; demo login with one account per group plus an admin (store manager); crew log in with employee ID and PIN; public Apply page; notification bell and status card on every page; shared employee, product and stock data; sample data and a reset button |

### 1.7 Limitations

- **Prototype only.** It is a class project for one store and is not used in real operations.
- **No real integrations.** It does not connect to PSC's real POS, CLiQQ, card/e-wallet terminals, distribution center, biometric devices, banks, or government agencies (SSS, PhilHealth, Pag-IBIG, BIR). These are simulated.
- **No server or central database.** Data is saved in each browser (localStorage), so it does not sync between computers and can be cleared. User accounts and security are basic.
- **Simplified rules.** Payroll, tax and contribution rates are simplified and must be checked against current official tables before any real use.
- **Limited research data.** Little is published about this specific branch. Store-level problems were inferred **[I]** and then confirmed **[C]** in short interviews with the store manager and crew (see 2.4), so they reflect a few people's accounts. The store's figures in 3.2 are working estimates, and PSC figures are national or regional, not for this store.
- **Client-side login only.** The login and per-group access run only in the browser. Accounts and passwords sit in a plain file anyone can read, so it is a demo of role-based access, not real security.
- **One branch.** Multi-store features (e.g., comparing branches) are out of scope.

---

## 2. Methods

### 2.1 Research design

Descriptive, qualitative case study (desk research and interviews at the store) to gather the requirements, and Agile development (2.5) to build the system.

### 2.2 Desk research (28 Nov 2026)

- **Sources searched:** Philippine news outlets (Manila Bulletin, Inquirer, Philstar/The Freeman, SunStar Cebu, BusinessWorld, Daily Tribune, GMA Regional TV), PSC financial results coverage, DOLE / RTWPB-7 wage orders, and property listings for West Jones Residences.
- **Search terms:** "7-Eleven West Jones Residences", "Merlion Retail Group 7-Eleven", "Philippine Seven same-store sales 2025", "Central Visayas minimum wage 2026", "7-Eleven cashless payment issues", "Typhoon Tino Cebu business", "convenience store robbery Cebu".
- **Inclusion:** sources from 2024–2026 about PSC/7-Eleven Philippines or Cebu City retail operations; one 2014 source kept for the franchise model.

### 2.3 What we could not find

- No public source names **Merlion Retail Group** as the operator of this branch, and no news, reviews or reports were found about this specific store. These facts come from the class brief.
- No published store-level data (sales, staff count, shifts) for the branch.

### 2.4 Interviews (done)

| Method | Who | Topics | Owner |
|---|---|---|---|
| Semi-structured interview | Store manager | Overall pain points, current tools | All groups (shared script) |
| Interview | 3–5 store crew | Shifts, attendance, payroll, training | HR (Samson) |

Permission was asked first, participation was voluntary, and no personal data of crew were recorded (notes use labels such as "Crew A"). Each group used the answers to check its module against how the store works; problems they confirmed are tagged **[C]** in 3.1. An observation of the store floor and a short customer survey are recommended as further work (4.4).

### 2.5 Software development methodology (Agile)

The system was built with Agile software development: working software in short iterations, open to changing requirements, built in close contact with its users [R14]. The groups used a simplified Scrum: each group kept a prioritized product backlog for its module, built from the problems in 3.1 and the interview answers, and finished items in short, time-boxed sprints that each ended in a review of a working version [R15]. Shared items (layout, login, common data) were agreed by all six groups.

| Sprint | Dates | Delivered |
|---|---|---|
| 1 | 28 Nov 2026 | Shared layout, login and data store; first working version of all six modules |
| 2 | 29–30 Nov 2026 | Notification bell and status cards on every page, common app-style design, 12-hour times; HR rebuilt around one employee record with crew self-service, store time clock and 2026 payroll tables |
| 3 | 4 Dec 2026 | Defense review: site opens on the login page, BI dashboard reorganized, HR job applications, part-time crew and complete sample data |

Each backlog item was built on its own GitHub branch, checked with automated tests of the shared pay, staffing, stock, sales and P&L rules and by opening the affected pages in a browser, and submitted as a pull request that was reviewed and approved before it reached the main version. Each merge was published on GitHub Pages, so every group could try the latest version and add feedback to the backlog for the next sprint.

---

## 3. Results

### 3.1 Summary of problems found

| # | Problem | Evidence | Main module(s) |
|---|---|---|---|
| P1 | Falling same-store sales and customer traffic | **[S]** PSC 9-month 2025 same-store sales −2.1%; Q3 2025 −3.9%; average daily customers in mature stores −3.5%; net income −7.8% [R1]. FY2025 net income −5.5% [R3] | Sales, BI |
| P2 | Rising operating costs (electricity, fuel, labor) | **[S]** Electricity is the main cost pressure; diesel supply risk for ~600 delivery trucks; higher prices on items like hotdogs and siopao [R4]; higher fuel, labor and utility costs [R2] | Finance, BI |
| P3 | Higher minimum wage in Cebu City | **[S]** Wage Order ROVII-27: ₱582/day in Class A areas incl. Cebu City (a ₱42 increase), effective 14 Oct 2026 [R6] | HR, Finance |
| P4 | 24/7 crew scheduling, attendance and turnover | **[I]** Convenience stores run three shifts a day and depend on entry-level, often short-term crew; contractualization is a known PH retail issue [R11]. **[C]** small crew, frequent turnover, extra hands needed at the rush hours | HR |
| P5 | Cashless payment failures and system downtime | **[S]** May–June 2025 viral complaints that GCash/card payments often failed at 7-Eleven; PSC cited third-party system issues [R5]. Card terminals later rolled out [R2] | Sales, Finance |
| P6 | Perishable food stock: ready-to-eat items, wastage and stock-outs | **[I]** Hot food and commissary items have short shelf life; the store depends on central deliveries that weather or fuel issues can delay [R4]. **[C]** the trade-off between wastage and stock-outs at peak hours | Manufacturing, Procurement |
| P7 | Weather and disaster disruption | **[S]** Prolonged rain cut store traffic in Q3 2025 [R1]; Typhoon Tino (Nov 2025) flooded at least half of Cebu City's barangays and power was cut [R7] | BI, Procurement, HR |
| P8 | Cash handling and security risk | **[S]** Convenience-store robberies in Cebu City, e.g. a knife hold-up of a store attendant in Talamban after a fake e-wallet cash-in request (Jul 2025, store not named as 7-Eleven) [R9]. **[C]** crew feel most at risk on night shifts and cash-in requests | Finance, HR |
| P9 | Fragmented, manual store reporting | **[I]** Store-level records (time sheets, stock counts, cash reports) are often on paper or spreadsheets separate from the POS. **[C]** time sheets, stock counts and cash reports are on paper or spreadsheets | BI (all modules) |
| P10 | More competition as store density grows | **[I]** ~400 new stores in 2026, mostly VisMin [R3]; more 7-Eleven and rival stores near Jones Ave. split traffic **[C]** | Sales, BI |

### 3.2 Notes on the store's context

- **Location type:** inside or beside a residential condo **[S]** [R10]. Peaks in the morning (commute/school), lunch, and evening to late night (residents) **[C]**.
- **Franchise model:** as a franchise, the operator handles its own crew and store expenses while PSC handles supply, brand and systems **[S]** [R4, R8]. This is why HR, Finance and store-level BI matter most to the operator.

**Working figures used by the prototype.** The store's official records were not available, so each figure below is an estimate with a stated basis.

| Item | Working figure | Basis |
|---|---|---|
| Store sales scale | about ₱60,000 a day | ₱71.91 billion system-wide sales ÷ 4,366 stores ÷ 273 days, Jan–Sep 2025 [R1] |
| Gross margin reference | 27.9% | PSC merchandise gross margin, Jan–Sep 2025 [R1] |
| Card payments | about 7% of sales | Stores where card terminals were activated [R12] |
| Staff | 9 active: store manager, 2 shift supervisors, 5 full-time crew, 1 part-time crew | At least 2 crew × 3 shifts × 7 days = 42 shift slots a week; one rest day after 6 working days (Labor Code Art. 91 [R13]) means at least 7 people |
| Demo sample sales | about ₱24,000 a day | Shortened product list so each screen stays readable; not a claim about the store |
| BI targets | ₱40,000 a day; labor ≤ 20%; wastage ≤ 5%; payment failures ≤ 3% | Editable settings in BI, not measurements |

See the [HR IMRAD 3.3](modules/hr/hr-imrad.md#33-roster-and-working-figures) for pay rates and their basis.

---

## 4. Discussion

### 4.1 How the six modules address the problems

| Module | Problems addressed | Key features of the prototype |
|---|---|---|
| **HR** (Samson) | P3, P4, P7, P8 | Hiring, employee records, 24/7 roster with part-time rush shifts, PIN time clock and My HR, time off, payroll with the ₱582 minimum wage, premiums, government contributions and BIR tax, compliance and reports. See the [HR IMRAD](modules/hr/hr-imrad.md). |
| **Manufacturing** (Pialan) | P6 | For in-store food prep (hotdogs, siopao, rice meals, coffee): food counter board, production plan per cooking window from recent sales, batch and expiry tracking, wastage with cost, recipes / bill of materials. |
| **Sales** (Malingin) | P1, P5, P10 | POS (cash, GCash, Maya, card) with failed-payment logging, promos, senior / PWD discount, receipts, daily sales by hour, payment, shift and product. |
| **Finance** (Montebon) | P2, P3, P5, P8 | Shift cash count with over / short, expenses, supplier payables, labor cost from HR, franchise share, P&L. |
| **Procurement** (Capuras) | P6, P7 | Stock levels, reorder points and purchase orders, receiving and discrepancy reports, supplier lead times, typhoon-ready stock list. |
| **BI** (Galing-galing) | P1, P2, P7, P9, P10 | Dashboard combining all modules against targets: sales, labor %, wastage %, payment failure %, peak hours vs. crew on duty, impact of rain, typhoons or outages. |

### 4.2 Integration between modules

The value of an ERP is the shared data. The main hand-offs, all working in the prototype:

| From | To | Data |
|---|---|---|
| HR | Finance | Payroll totals per pay period |
| HR | BI | Staff on duty per hour, labor cost |
| Sales | Finance | Daily sales and payment breakdown per shift |
| Sales | Procurement / Manufacturing | Items sold, so stock levels and production plans update |
| Manufacturing | Procurement | Raw materials used; wastage |
| Procurement | Finance | Purchase costs, payables |
| All | BI | Everything, for dashboards |

In the prototype all of these hand-offs are working: one shared employee list (HR), one shared product list, and one browser data store (`localStorage`, plain HTML/CSS/JavaScript, no backend). Stock is calculated from every module's records rather than kept by one module. Details are in [`docs/integration.md`](integration.md).

### 4.3 Limitations

See [1.7 Limitations](#17-limitations). The biggest one for the results above: store-level problems rest on short interviews **[C]**, and the store's figures in 3.2 are working estimates.

### 4.4 Recommendations / next steps

1. Replace the working figures in 3.2 with the store's official records before any real use.
2. Add an observation of the store floor and a short customer survey (waiting time, stock-outs, payment failures).
3. Each group completes its own module IMRAD under `docs/modules/<module>/`, using the HR one as a template.
4. For real use: a central database with proper user accounts, and links to the real POS and payment terminals.

---

## References

- **[R1]** Manila Bulletin. (2025, Nov 25). *7-Eleven Philippine operator's profit retreats 7.8% as same-store sales drop.* https://mb.com.ph/2025/11/25/7-eleven-philippine-operators-profit-retreats-78-as-same-store-sales-drop
- **[R2]** Philippine Daily Inquirer. (2026). *7-Eleven to open 5,000th PH store in Cebu.* https://business.inquirer.net/609092/7-eleven-to-open-5000th-ph-store-in-cebu
- **[R3]** BusinessWorld. (2026). *7-Eleven PHL plans 400 stores, up to P5-B capex for 2026.* https://www.bworldonline.com/?p=745178
- **[R4]** Philippine Daily Inquirer. (2026). *7-Eleven sales in Philippines steady amid rising costs.* https://business.inquirer.net/?p=586987
- **[R5]** Interaksyon / Philstar. (2025, Jun 2). *'Inconvenience' woes: Convenience store on cashless payment issues.* https://interaksyon.philstar.com/trends-spotlights/2025/06/02/297156/7-11-gcash-cashless-payment-issues/
- **[R6]** Daily Tribune. (2026, Oct 14). *Central Visayas wage hike takes effect — DOLE.* https://tribune.net.ph/2026/10/14/central-visayas-wage-hike-takes-effect-dole
- **[R7]** SunStar Cebu. (2025, Nov 4). *Half of Cebu City submerged as 'Tino' triggers massive floods.* https://www.sunstar.com.ph/cebu/half-of-cebu-city-submerged-as-tino-triggers-massive-floods
- **[R8]** Philstar. (2014, Oct 20). *Committed partners key to convenience store success.* https://www.philstar.com/business/business-as-usual/2014/10/20/1382061/committed-partners-key-convenience-store-success
- **[R9]** GMA Regional TV. (2025, Jul 17). *Rider seeking cash-in services robs store in Talamban, Cebu City.* https://www.gmanetwork.com/regionaltv/news/109169/rider-seeking-cash-in-services-robs-store-in-talamban-cebu-city/story
- **[R10]** MyHouse.ph. (n.d.). *West Jones Residences, Cebu City.* https://myhouse.ph/west-jones-residences/
- **[R11]** Daily Tribune. (2025, Apr 30). *Contractualization still hounds workforce.* https://tribune.net.ph/2025/04/30/contractualization-still-hounds-workforce *(headline only; not read in full)*
- **[R12]** InsiderPH. (2026, Apr 13). *7-Eleven Philippines sees bigger spending, visitors after aggressive card payments rollout.* https://insiderph.com/7-eleven-philippines-sees-bigger-spending-visitors-after-aggressive-card-payments-rollout
- **[R13]** Presidential Decree No. 442. (1974). *Labor Code of the Philippines* (as amended), Art. 91 (weekly rest day).
- **[R14]** Beck, K., Beedle, M., van Bennekum, A., Cockburn, A., Cunningham, W., Fowler, M., Grenning, J., Highsmith, J., Hunt, A., Jeffries, R., Kern, J., Marick, B., Martin, R. C., Mellor, S., Schwaber, K., Sutherland, J., & Thomas, D. (2001). *Manifesto for Agile Software Development.* https://agilemanifesto.org/
- **[R15]** Schwaber, K., & Sutherland, J. (2020). *The Scrum Guide: The definitive guide to Scrum: The rules of the game.* https://scrumguides.org/scrum-guide.html
