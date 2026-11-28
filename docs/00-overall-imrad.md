# A Prototype ERP System for 7-Eleven West Jones Residences, Cebu City

**Overall Project Documentation (IMRAD)**

| | |
|---|---|
| **Subject store** | 7-Eleven West Jones Residences, Uytengsu St., Sambag II, Cebu City |
| **Operator (franchisee)** | Merlion Retail Group *(as given by the class; not yet confirmed by a public source, see 2.3)* |
| **Licensor** | Philippine Seven Corporation (PSC), 7-Eleven master franchisee in the Philippines |
| **Status** | Draft v0.1, 28 Nov 2026 |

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
> - **[V] To verify**: needs an interview or observation at the West Jones store before we rely on it.
>
> Public information about one single branch is very thin. Treat [I] and [V] items as hypotheses until the team checks them on site.

---

## Abstract

7-Eleven stores in the Philippines are growing fast (4,491 stores at end-2025, a 5,000th store due in Lapu-Lapu City, Cebu, in December 2026), but individual stores face falling same-store sales, rising electricity, fuel and labor costs, a new Central Visayas minimum wage of ₱582/day (effective 14 Oct 2026), unreliable cashless payments, weather disruption, and the usual convenience-store burdens of 24/7 shift staffing, perishable stock and cash security. This project proposes a six-module prototype ERP (HR, Manufacturing, Sales, Finance, Procurement, BI) for the West Jones Residences branch, a condominium-based store in Sambag II, Cebu City. This document states the problems, how we gathered them, what we found, and how each module is meant to address them.

---

## 1. Introduction

### 1.1 Background

7-Eleven in the Philippines is run by **Philippine Seven Corporation (PSC)**. Stores are either company-owned or franchised; at end-2025, 53% were company-owned and 47% franchised [R4]. PSC supplies franchisees through a centralized distribution center and shares in profit margins and some operating costs such as power [R8]. 7-Eleven entered the Visayas in 2012 with its first Cebu stores [R8], and the Visayas and Mindanao are now the main focus of expansion: more than half of the ~400 new stores planned for 2026 are in VisMin [R3], and the 5,000th Philippine store opens in Lapu-Lapu City, Cebu, on 3 December 2026 [R2].

The subject store is located at **West Jones Residences**, a residential condominium by Vibo Land on Uytengsu Street, Sambag II, Cebu City, near Osmeña Boulevard and the Jones Avenue corridor [R10]. Its customers are therefore likely a mix of condo residents, students from nearby schools, office workers, and passers-by **[I]**.

### 1.2 Problem statement

A franchised 7-Eleven store must hit PSC standards while controlling its own labor, cash and day-to-day operations. Store-level processes such as crew scheduling, attendance, payroll, stock receiving, wastage tracking, cash reconciliation and sales reporting are often partly manual or split across separate tools **[I]**. This makes it hard for the operator to see, in one place, how the store is doing and why.

### 1.3 Objectives

1. Identify the current operational problems of 7-Eleven West Jones Residences and similar Cebu 7-Eleven stores.
2. Design a prototype ERP made of six integrated modules, each owned by one group.
3. Show how each module, and the data shared between them, addresses the problems found.

### 1.4 Rationale

**Why this system is needed (what problem it solves).** The West Jones branch runs 24 hours a day with a small crew, perishable food and a lot of cash, while costs are rising and same-store sales across 7-Eleven Philippines are falling (see 3.1). Today the operator's store-level records (crew schedules, time records, payroll, stock counts, wastage, cash reports, sales summaries) are likely kept in separate paper forms or spreadsheets **[I]**. Because these records are not connected:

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

The prototype is a web application (HTML, CSS, JavaScript) with six connected modules:

| Module | Functionalities |
|---|---|
| **HR** | Employee records; 24/7 shift roster (Morning / Afternoon / Night) with minimum-staff warnings; time-in/time-out attendance with late, absent, overtime and night-hour tracking; payroll with the ₱582/day Cebu City minimum wage, night differential, overtime, holiday pay and SSS / PhilHealth / Pag-IBIG deductions; payslips; leave and training records |
| **Manufacturing** | Recipes / bill of materials for in-store food; hourly production plan; batch and expiry tracking; wastage log |
| **Sales** | Point-of-sale simulation; product list and prices; payment method tracking (cash, e-wallet, card) and failed-payment log; promos; sales by hour and product |
| **Finance** | Cash count and reconciliation per shift; expense recording (electricity, rent, payroll from HR); franchise fee / revenue share; simple profit and loss |
| **Procurement** | Stock levels and reorder points; purchase / delivery requests to the distribution center; receiving and discrepancy reports; disaster-ready stock list |
| **BI** | Dashboards combining all modules: sales trends, labor cost as % of sales, wastage, peak hours vs. staff on duty, effect of weather or outages |
| **Shared** | One menu for all modules; demo login with one account per group and an admin account, so each group opens only its own module; shared employee and product data; sample data and a reset button |

### 1.7 Limitations

- **Prototype only.** It is a class project for one store and is not used in real operations.
- **No real integrations.** It does not connect to PSC's real POS, CLiQQ, card/e-wallet terminals, distribution center, biometric devices, banks, or government agencies (SSS, PhilHealth, Pag-IBIG, BIR). These are simulated.
- **No server or central database.** Data is saved in each browser (localStorage), so it does not sync between computers and can be cleared. User accounts and security are basic.
- **Simplified rules.** Payroll, tax and contribution rates are simplified and must be checked against current official tables before any real use.
- **Limited research data.** Little is published about this specific branch. Most store-level problems are inferred **[I]** or still to be verified **[V]** through interviews (see 2.4). PSC figures are national or regional, not for this store.
- **Client-side login only.** The login and per-group access run only in the browser. Accounts and passwords sit in a plain file anyone can read, so it is a demo of role-based access, not real security.
- **One branch.** Multi-store features (e.g., comparing branches) are out of scope.

---

## 2. Methods

### 2.1 Research design

Descriptive, qualitative case study combining desk research (done) and on-site data gathering (planned).

### 2.2 Desk research (done, 28 Nov 2026)

- **Sources searched:** Philippine news outlets (Manila Bulletin, Inquirer, Philstar/The Freeman, SunStar Cebu, BusinessWorld, Daily Tribune, GMA Regional TV), PSC financial results coverage, DOLE / RTWPB-7 wage orders, and property listings for West Jones Residences.
- **Search terms:** "7-Eleven West Jones Residences", "Merlion Retail Group 7-Eleven", "Philippine Seven same-store sales 2025", "Central Visayas minimum wage 2026", "7-Eleven cashless payment issues", "Typhoon Tino Cebu business", "convenience store robbery Cebu".
- **Inclusion:** sources from 2024–2026 about PSC/7-Eleven Philippines or Cebu City retail operations; one 2014 source kept for the franchise model.

### 2.3 What we could not find

- No public source names **Merlion Retail Group** as the operator of this branch, and no news, reviews or reports were found about this specific store. These facts come from the class brief.
- No published store-level data (sales, staff count, shifts) for the branch.

### 2.4 Planned primary data collection (to do, all groups)

| Method | Who | Target | Owner |
|---|---|---|---|
| Semi-structured interview | Store manager / franchise supervisor | Overall pain points, current tools | All groups (shared script) |
| Interview | 3–5 store crew | Shifts, attendance, payroll, training | HR (Samson) |
| Observation (1–2 shifts, incl. a shift change) | Store floor | Queues, receiving, wastage, cash count | Sales, Procurement |
| Document review (if allowed) | Blank forms: time sheets, stock count sheets, cash reports | Current manual processes | All |
| Short customer survey | 20–30 customers | Waiting time, stock-outs, payment failures | Sales, BI |

Ask permission first and do not record personal data of crew or customers. Results go into [Section 3](#3-results) as **[V] → [S-field]**.

---

## 3. Results

### 3.1 Summary of problems found

| # | Problem | Evidence | Main module(s) |
|---|---|---|---|
| P1 | Falling same-store sales and customer traffic | **[S]** PSC 9-month 2025 same-store sales −2.1%; Q3 2025 −3.9%; average daily customers in mature stores −3.5%; net income −7.8% [R1]. FY2025 net income −5.5% [R3] | Sales, BI |
| P2 | Rising operating costs (electricity, fuel, labor) | **[S]** Electricity is the main cost pressure; diesel supply risk for ~600 delivery trucks; higher prices on items like hotdogs and siopao [R4]; higher fuel, labor and utility costs [R2] | Finance, BI |
| P3 | Higher minimum wage in Cebu City | **[S]** Wage Order ROVII-27: ₱582/day in Class A areas incl. Cebu City (a ₱42 increase), effective 14 Oct 2026 [R6] | HR, Finance |
| P4 | 24/7 crew scheduling, attendance and turnover | **[I]** Convenience stores run three shifts a day and depend on entry-level, often short-term crew; contractualization is a known PH retail issue [R11]. **[V]** actual staff count and turnover at West Jones | HR |
| P5 | Cashless payment failures and system downtime | **[S]** May–June 2025 viral complaints that GCash/card payments often failed at 7-Eleven; PSC cited third-party system issues [R5]. Card terminals later rolled out [R2] | Sales, Finance |
| P6 | Perishable food stock: ready-to-eat items, wastage and stock-outs | **[I]** Hot food and commissary items have short shelf life; the store depends on central deliveries that weather or fuel issues can delay [R4]. **[V]** wastage rate, frequent stock-outs | Manufacturing, Procurement |
| P7 | Weather and disaster disruption | **[S]** Prolonged rain cut store traffic in Q3 2025 [R1]; Typhoon Tino (Nov 2025) flooded at least half of Cebu City's barangays and power was cut [R7] | BI, Procurement, HR |
| P8 | Cash handling and security risk | **[S]** Convenience-store robberies in Cebu City, e.g. a knife hold-up of a store attendant in Talamban after a fake e-wallet cash-in request (Jul 2025, store not named as 7-Eleven) [R9]. **[I]** night shifts and cash-in services raise risk | Finance, HR |
| P9 | Fragmented, manual store reporting | **[I]** Store-level records (time sheets, stock counts, cash reports) are often on paper or spreadsheets separate from the POS. **[V]** what tools West Jones uses | BI (all modules) |
| P10 | More competition as store density grows | **[I]** ~400 new stores in 2026, mostly VisMin [R3]; more 7-Eleven and rival stores near Jones Ave. could split traffic. **[V]** nearby competitors | Sales, BI |

### 3.2 Notes on the store's context

- **Location type:** inside or beside a residential condo **[S]** [R10]. Likely peaks in the morning (commute/school), lunch, and late night (residents) **[I]**.
- **Franchise model:** as a franchise, the operator handles its own crew and store expenses while PSC handles supply, brand and systems **[S]** [R4, R8]. This is why HR, Finance and store-level BI matter most to the operator.

---

## 4. Discussion

### 4.1 How the six modules address the problems

| Module | Problems addressed | Key features of the prototype |
|---|---|---|
| **HR** (Samson) | P3, P4, P7, P8 | Employee records, 24/7 shift scheduling, time-in/out attendance, payroll with ₱582 minimum wage, night-shift differential and government deductions (SSS, PhilHealth, Pag-IBIG), leave, training and security drills. See the [HR IMRAD](modules/hr/hr-imrad.md). |
| **Manufacturing** (Pialan) | P6 | For in-store food prep (hotdogs, siopao, rice meals, coffee): recipes / bill of materials, daily production plan by hour, batch and expiry tracking, wastage logging. |
| **Sales** (Malingin) | P1, P5, P10 | POS simulation, payment method tracking (cash, e-wallet, card) with failed-transaction logging, promos, daily sales by hour and product. |
| **Finance** (Montebon) | P2, P3, P5, P8 | Daily cash count and reconciliation per shift, expense tracking (electricity, rent, payroll), franchise fee / revenue share, simple P&L. |
| **Procurement** (Capuras) | P6, P7 | Reorder points, purchase/delivery requests to the distribution center, receiving and discrepancy reports, supplier/delivery lead time tracking, disaster-ready stock list. |
| **BI** (Galing-galing) | P1, P2, P7, P9, P10 | Dashboard combining all modules: sales trends, labor cost as % of sales, wastage, peak hours vs. staff on duty, impact of rain or outages. |

### 4.2 Integration between modules

The value of an ERP is the shared data. The main hand-offs to agree on as a class:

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

See [1.7 Limitations](#17-limitations). The biggest one for the results above: most store-level problems are **[I]** or **[V]** until the interview in 2.4 is done.

### 4.4 Recommendations / next steps

1. Run the shared store manager interview and update the tags in 3.1.
2. Each group writes its own module IMRAD under `docs/modules/<module>/`, using the HR one as a template.
3. Agree on the integration contract (4.2) before coding.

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

