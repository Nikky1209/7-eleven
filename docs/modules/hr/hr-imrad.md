# Human Resources Module of a Prototype ERP for 7-Eleven West Jones Residences

**Module 1: HR (IMRAD)** · Samson Group

| | |
|---|---|
| **Subject store** | 7-Eleven West Jones Residences, Sambag II, Cebu City |
| **Related doc** | [Overall IMRAD](../../00-overall-imrad.md) |
| **Status** | v1.1, 4 Dec 2026 (matches the built prototype; interviews done) |

> Evidence tags are the same as the overall doc: **[S]** sourced, **[I]** inferred, **[C]** confirmed in the interviews with the store manager and crew (see 2.2).
> Labor-law rates marked **(check)** are from general knowledge of PH law and must be checked against the current DOLE / SSS / PhilHealth / Pag-IBIG tables before coding them.

---

## Abstract

A convenience store open twenty-four hours a day depends on a small crew covering three shifts daily. For the 7-Eleven branch at West Jones Residences in Sambag II, Cebu City, managing this crew means building rosters that match customer peaks, tracking attendance, computing payroll under the ₱582 Central Visayas minimum wage with night-shift, overtime, and holiday premiums, deducting government contributions, handling high crew turnover, and keeping staff safe at night. This manuscript presents the Human Resources (HR) module of a six-module prototype Enterprise Resource Planning (ERP) system for the branch. Desk research identified ten HR-related problems, classified as sourced, inferred, or to be verified. In response, the module was built as a unified HR platform in which one employee record serves every function: a directory and organization chart, a public job application page with an applicant tracker, onboarding and offboarding checklists, a shift roster with minimum-staff warnings and four-hour part-time shifts with weekly hour limits, a PIN-based store time clock, time-off requests with short-shift warnings, semi-monthly payroll using the 2026 SSS, PhilHealth, Pag-IBIG, and BIR withholding tables, a compliance tracker, reports, and crew self-service for schedules, payslips, and time off. The module shares payroll and labor hours with Finance and staffing data with Sales, Manufacturing, and Business Intelligence. Its limitations, including simplified pay rules, a client-side login, and browser-based storage, are discussed.

---

## 1. Introduction

### 1.1 Background

Philippine 7-Eleven stores operate 24/7. In a franchised store, the franchisee hires and pays its own crew while PSC sets operating standards and supplies the store [R4, R8 in the overall doc]. In Cebu City, wage rules changed recently: Wage Order ROVII-27 raised the Class A daily minimum to **₱582**, effective **14 October 2026** **[S]** [H1].

### 1.2 Problem statement

Store-level HR work such as rosters, time records and payroll computation is done on paper, in group chats, or in spreadsheets **[C]**. This leads to the following problems:

- gaps in shift coverage, especially on the night shift, or too many crew during slow hours;
- errors in payroll computation, which lead to under- or over-payment and complaints;
- late detection of tardiness and absences;
- part-time crew who cover the rush hours being scheduled beyond the hours agreed with them;
- no clear view of labor cost against sales.

Specifically, this study seeks to answer the following questions:

- What HR problems does the West Jones branch face?
- How can an HR module be designed to solve these problems inside the class ERP?
- What data must the HR module share with the other five modules?

### 1.3 Objectives

The general objective is to design and develop the HR module of the prototype ERP for 7-Eleven West Jones Residences. Specifically, it aims:

- to identify the HR problems of the West Jones branch;
- to design an HR module that solves them through connected employee, hiring, scheduling, attendance, time-off and payroll functions for both full-time and part-time crew;
- to define the data the HR module shares with the other five modules.

### 1.4 Rationale

**Why the HR module is needed (what problem it solves).** People are the store's biggest controllable cost and its main risk. A 24/7 store needs crew on every shift, and every peso of payroll must follow the new ₱582/day minimum wage plus night-shift, overtime and holiday rules. When rosters live in group chats, time records in a logbook and payroll in a spreadsheet **[I]**:

- shifts are left short (especially nights), or too many crew are on during slow hours;
- late arrivals and absences are noticed late and are hard to cover;
- payroll is slow to compute and prone to errors, which leads to under- or over-payment and complaints;
- the operator cannot see labor cost against sales;
- personal data (IDs, SSS numbers) sits on paper.

The HR module puts employee records, the roster, attendance and payroll in one place. Attendance feeds payroll directly, so pay is computed from actual hours. Payroll totals feed Finance, and staffing data feeds BI.

**Who benefits:** the store manager and supervisors (faster rosters and payroll, clear attendance), crew (correct pay, schedules they can see), and the operator (labor cost control and compliance with wage rules).

### 1.5 Assignment

**Where the module is assigned (deployed):** the HR function of **7-Eleven West Jones Residences**, Sambag II, Cebu City.

**Developed by:** Samson Group (Module 1 of 6). See the [overall IMRAD](../../00-overall-imrad.md#15-assignment) for the other groups.

**Users and roles:**

| Role | What they do in the HR module |
|---|---|
| Operator / Admin | Sets pay settings, sees all records and payroll runs |
| Store Manager | Manages employees, approves rosters, leave and payroll |
| Shift Supervisor | Builds the roster, records and corrects attendance |
| Crew | Views own schedule, attendance and payslip |
| Job applicant | Applies for an open job on the public Apply page |

### 1.6 Scope (system functionalities)

The HR module is organized like a unified HR platform (an HRIS): one employee record sits at the center, and every HR area reads and writes that same record. The information architecture borrows from commercial all-in-one HR systems such as Rippling (central employee profile, workflow checklists, payroll with pre-checks, compliance alerts, app access tied to the employee), while the look stays 7-Eleven's. The page has a side menu of HR areas, a global search, and a link for each employee profile (e.g. `#/people/E004`).

| # | Functionality | Status in prototype |
|---|---|---|
| 1 | **HR Home**: to-dos (leave to approve, onboarding/offboarding tasks due, compliance issues, payroll not yet run), who is on shift and out today, next 30 days (birthdays, work anniversaries, first and last days, probation and contract ends, holidays), recent activity, and where HR data goes in the ERP | Built |
| 2 | **Employee directory and profile (central record)**: list or cards, filters, CSV export; profile with personal, job, emergency contact, pay, time, time off, government IDs and documents, app access and an activity log; edit all fields in one form; full-time or part-time with a weekly hour limit; warning if the rate is below ₱582 | Built |
| 3 | **Org chart**: built from each person's "Reports to" field | Built |
| 4 | **Onboarding**: hire form creates a Pre-hire record and a 10-task checklist (contract, SSS/PhilHealth/Pag-IBIG/TIN, health certificate, clearance, agency reporting, payroll, POS login, uniform, training, roster) with owners and due dates; some tasks act on the record (e.g. turn on POS login, activate the employee) | Built |
| 5 | **Offboarding**: reason and last day; 9-task checklist (clearance, return of items, access revoked, final pay within 30 days, Certificate of Employment, set Inactive); final pay estimate (unpaid days, pro-rated 13th month, unused service incentive leave) | Built |
| 6 | **Shift schedule**: weekly Morning / Afternoon / Night roster plus 4-hour part-time rush shifts (breakfast 6–10 AM, lunch 10 AM–2 PM, evening 5–9 PM) that add crew without counting toward the minimum; staff count per shift with a warning when below the minimum; scheduled hours per person each week, with a warning on the roster, HR Home and the bell when a part-timer is over their weekly limit; holidays and approved leave shown; copy last week | Built |
| 7 | **Time and attendance**: who is on shift now with one-click clock in; time in / out; late, hours, overtime and night hours, including shifts that cross midnight; absences exclude approved leave; CSV export | Built |
| 8 | **Time off**: request, approve, decline, cancel; balances per leave type (service incentive leave after 1 year, sick, emergency, solo parent, paternity, maternity, unpaid); 14-day team calendar; before approval, a red warning shows if the leave would leave any shift below the minimum crew; approved leave removes the person from the roster and paid leave is added to payroll | Built |
| 9 | **Payroll**: semi-monthly period, pre-payroll checks (open time records, below minimum wage, pending leave, missing government IDs), basic pay from hours worked (so a 4-hour part-time shift earns half the daily rate), paid leave (a part-timer's leave day is paid for their usual shift hours), holiday premium, overtime, night differential, SSS / PhilHealth / Pag-IBIG from the 2026 tables (SSS salary credit brackets with 5% / 10% shares and EC, PhilHealth 5% with floor and ceiling, Pag-IBIG 2% up to ₱10,000), BIR withholding tax from the semi-monthly TRAIN table with minimum wage earners exempt, employer cost per run, net pay, printable payslips; saved runs go to Finance and BI | Built |
| 10 | **Compliance**: per-employee checks (government IDs, health certificate expiry, minimum wage, 6-month probation, contract end, signed contract); monthly remittance report with employee and employer shares, EC and tax withheld; 13th month pay accrued (PD 851); BIR withholding estimate (TRAIN table, minimum wage earners exempt); deadline calendar | Built |
| 11 | **Reports**: headcount by position, type and full-time / part-time, attendance rate, late minutes, overtime, gross pay per period, leave used, average tenure, turnover; CSV export | Built |
| 12 | **Apps and access**: which person can use which store app (POS, food counter, receiving, cash count, ERP admin); turned on by onboarding and off by offboarding; flags inactive staff who still have access | Built |
| 13 | **Settings**: pay rules and employer shares, minimum staff per shift, holidays, leave types, onboarding and offboarding checklist templates | Built |
| 14 | **User roles and login**: one demo account per group plus an admin; each group sees only its module | Built (client-side demo) |
| 15 | **Crew self-service (My HR)**: crew log in with employee ID and 4-digit PIN to clock in and out (late minutes shown at once), see this week's and next week's shifts and their time records, ask for and cancel time off, read payslips from saved payroll runs, update contact details and change their PIN; requests land in HR's Time off list and the notification bell | Built (client-side demo) |
| 16 | **Store time clock**: a shared tablet screen where crew tap their name and enter their PIN; scheduled crew are highlighted, three wrong PINs lock the person for a minute, and punches are tagged "Clock" or "My HR" in attendance | Built (client-side demo) |
| 17 | **Alerts everywhere**: a notification bell, red counts in the menu and a status card on every module page show HR items that need action (leave to approve, short shifts, compliance, payroll not run, open time records) | Built |
| 18 | **Hiring**: a public Apply page (linked from the login page, no account needed) lists open jobs and takes applications with a Data Privacy Act consent and an 18-and-over check; HR → Hiring shows each applicant by stage (New, Interview, Offer, Hired, Not selected) with notes and history; new applications and today's interviews show in the bell and on HR Home; "Hire" opens the hire form filled in from the application and starts onboarding; HR adds, edits, opens and closes job openings, which can be marked part-time with a weekly hour limit that carries into the hire form | Built (client-side demo) |
| 19 | **Training certificates with expiry, shift swap requests, emergency staffing list** | Planned |

### 1.7 Limitations

- **Prototype only**, for one store; not used for real payroll.
- **Simplified pay rules.** Contributions use the 2026 SSS, PhilHealth and Pag-IBIG tables, but each semi-monthly cutoff treats its own pay as half the month (month = 2 × cutoff) and deducts half, instead of adjusting the second cutoff to the true monthly total. Withholding tax uses the semi-monthly table without year-end annualization, and 13th-month pay is shown as an accrual and is not paid through payroll; unworked regular-holiday pay and holiday-plus-rest-day combinations are not yet computed. Leave rules (service incentive leave, solo parent, paternity, maternity) are simplified. All rates must be checked against current official tables.
- **No real devices or agencies.** Biometric time clocks, bank payroll transfer, and filing with SSS, PhilHealth, Pag-IBIG and BIR are not included.
- **Browser storage.** Data is saved in each browser (localStorage); it does not sync between computers and its login is only a client-side demo with no encryption, so do not enter real personal data.
- **Client-side login only.** The login and per-group access run only in the browser. Accounts and passwords sit in a plain file anyone can read, so it is a demo of role-based access, not real security.
- **PIN time clock, not biometric.** Crew PINs are stored as plain text in the browser and the time clock trusts the device's clock, so a crew member could punch for a co-worker who knows their PIN. Because data stays in one browser, My HR on a crew member's own phone does not reach the store's copy; in the demo, crew and the time clock must use the same browser as HR.
- **Access record only.** The Apps and access page records who should have each app login; the demo logins themselves are still one per group.
- **Fixed shift lengths, no break deduction.** Full-time shifts are 8 hours and part-time rush shifts 4 hours; unpaid meal breaks are not subtracted. The part-time weekly hour limit is a warning and does not stop a supervisor from saving the roster.
- **Part-time leave (check).** Part-timers get the same number of leave days as full-time crew, and each day is paid for their usual shift hours. This follows a reading of DOLE guidance and must be confirmed.
- **Working figures, not official records.** The interviews (2.2) gave the general pattern; headcount, pay rates, payroll totals and turnover in 3.3 are working estimates for the prototype.

---

## 2. Methods

### 2.1 Desk research

Same search as the overall doc, plus wage orders for Region VII and general PH labor rules (Labor Code, 13th-month pay, government contributions).

### 2.2 Interviews (done)

After the desk research, the group interviewed the store manager and 3–5 crew using the questions below. The answers were used to confirm the inferred problems (tag **[C]** in 3.1) and to check that the module's features match how the store works.

**Interview: store manager (15–20 min)**
1. How many crew and supervisors work here? How many per shift?
2. What are the shift times? How are rosters made and shared now?
3. How is attendance recorded (logbook, biometric, app)?
4. Who computes payroll and how long does it take? How often are there errors?
5. How often do crew leave, and why?
6. How long does it take to train a new crew member? What training is required?
7. What happens when someone is absent on a night shift?
8. What staffing problems happen during typhoons or heavy rain?

**Interview: 3–5 crew (10 min each)**
1. How do you find out your schedule? How far in advance?
2. Have you had a payslip error? What was it?
3. How do you file leave or swap shifts?
4. What would make the job easier?

**Ethics:** consent was asked first, names were not recorded, and notes are anonymous (e.g., "Crew A").

### 2.3 Software development methodology (Agile)

The requirements were gathered with the descriptive design above (2.1–2.2); the module was built with Agile software development, which delivers working software in short iterations and adapts to changing requirements [H10]. The group used a simplified Scrum: a prioritized product backlog, built from the ten problems in 3.1 and the interview answers, was worked through in short, time-boxed sprints, each ending in a review of a working version [H11]. The backlog was refined after each review as new needs came up, such as job applications and part-time crew.

| Sprint | Dates | Delivered for HR |
|---|---|---|
| 1 | 28 Nov 2026 | Shared layout, login and data store; first working HR module (with the other five modules) |
| 2 | 29–30 Nov 2026 | HR rebuilt around one employee record; My HR self-service and store time clock; 2026 contribution and withholding tables; short-shift warning on leave approvals |
| 3 | 4 Dec 2026 | Defense review: public job application page and applicant tracker; part-time rush shifts with weekly hour limits; a full pay period of sample data; phone layout fixes |

Each backlog item was built on its own GitHub branch, checked with automated tests of the pay, leave and staffing rules and by opening every affected page in a browser at several dates and times, and submitted as a pull request that a group member reviewed and approved. Each merge was published on GitHub Pages so the group could try the latest version and add feedback to the backlog for the next sprint.

---

## 3. Results

### 3.1 HR problems found

| # | Problem | Evidence | Effect on the store |
|---|---|---|---|
| H-P1 | **Minimum wage increase** to ₱582/day in Cebu City | **[S]** [H1] | Higher payroll cost; payroll rates must be updated correctly from 14 Oct 2026 |
| H-P2 | **24/7 shift coverage** with a small crew | **[I] → [C]** | Under-staffing at peaks (long queues) or over-staffing at slow hours (wasted labor cost) |
| H-P3 | **Absences and tardiness** hard to track and cover, especially at night | **[I] → [C]** | Night shift may run with one person; service and security suffer |
| H-P4 | **Complex pay computation**: night differential, overtime, rest days, holidays, 13th-month | **[I] → [C]** (payroll is computed by hand) | Manual errors, underpayment complaints, compliance risk |
| H-P5 | **High crew turnover** and short-term contracts common in PH retail | **[I]** [H2] **→ [C]** | Repeated hiring and training; knowledge lost |
| H-P6 | **Training load**: POS, food prep and safety, cash handling, customer service | **[I] → [C]** | New crew make cash and food-safety errors |
| H-P7 | **Night-shift safety** and robbery risk | **[S]** Cebu City store hold-up, Jul 2025 [H3]; **[C]** for this store (crew interviews) | Crew safety; need for drills and two-person night shifts |
| H-P8 | **Disaster disruption**: staff unable to report during floods | **[S]** Typhoon Tino flooded over half of Cebu City barangays, Nov 2025 [H4] | Store short-staffed when the community needs it |
| H-P9 | **No link between labor cost and sales** | **[I] → [C]** | Owner cannot see labor cost as % of sales per shift |
| H-P10 | **Personal data on paper** (IDs, SSS numbers) | **[I] → [C]** | Data Privacy Act (RA 10173) risk |

### 3.2 Pay rules the module computes

| Item | Rule used in the prototype (premiums editable in Settings; recheck yearly) |
|---|---|
| Basic daily rate | ₱582 (Class A, Region VII) [H1] → ₱72.75/hour for 8 hours |
| Night-shift differential | +10% of hourly rate for work between 10:00 PM and 6:00 AM |
| Overtime (ordinary day) | +25% of hourly rate |
| Rest day / special non-working day | +30% |
| Regular holiday | 200% of daily rate if worked |
| 13th-month pay | Total basic salary in the year ÷ 12, paid by 24 Dec |
| Service incentive leave | 5 days/year after one year of service |
| SSS, PhilHealth, Pag-IBIG | 2026 tables built into payroll.js: SSS 15% (5% employee / 10% employer + EC) on salary credit ₱5,000–₱35,000; PhilHealth 5% split 50/50, floor ₱10,000, ceiling ₱100,000; Pag-IBIG 2% each up to ₱10,000 |
| Withholding tax | BIR semi-monthly table (TRAIN, 2023 onward); minimum-wage earners are exempt |

### 3.3 Roster and working figures

Roster pattern described in the interviews **[C]**:

| Shift | Time | Crew |
|---|---|---|
| Morning | 6:00 AM – 2:00 PM | 2–3 (breakfast and lunch rush) |
| Afternoon | 2:00 PM – 10:00 PM | 2–3 (after-school / after-work rush) |
| Night | 10:00 PM – 6:00 AM | 2 (safety; receiving deliveries) |

Part-time crew are added on 4-hour rush shifts (breakfast 6–10 AM, lunch 10 AM–2 PM, evening 5–9 PM).

**Working figures used by the prototype.** The store's official records were not available, so each figure below is an estimate with a stated basis. They match the app's sample data.

| Item | Working figure | Basis |
|---|---|---|
| Active employees | 9: store manager, 2 shift supervisors, 5 full-time crew, 1 part-time student crew | At least 2 crew × 3 shifts × 7 days = 42 shift slots a week; one rest day after 6 working days (Labor Code Art. 91 [H5]) means 6 people fill only 36, so at least 7 are needed |
| Crew pay | ₱582/day; one crew left at the old ₱540 | Wage Order ROVII-27 [H1]; ₱540 = ₱582 − the ₱42 increase, kept to demonstrate the compliance check |
| Supervisor pay | ₱650/day (about ₱16,900 a month over 26 days) | Inside the ₱15,000–₱18,000 a month advertised for store supervisors in Cebu City [H6, H7] |
| Store manager pay | ₱1,000/day (about ₱26,000 a month) | Above the ₱22,000 advertised for a store supervisor in Mandaue City [H8], since the manager runs the whole store |
| Turnover | 1 of 10 people employed resigned this year (about 10%) | Sample data; short-term retail employment is common [H2] |
| Gross payroll | about ₱72,000 per semi-monthly period (about ₱144,000 a month) | Computed by the module from the rates above |
| Labor cost | about 8% of sales | ₱144,000 ÷ (about ₱60,000 a day × 30); ₱60,000 a day = ₱71.91 billion system-wide sales ÷ 4,366 stores ÷ 273 days, Jan–Sep 2025 [H9] |

---

## 4. Discussion

### 4.1 How the built module answers each problem

| Feature | What it does | Solves | Status |
|---|---|---|---|
| **Employee record and directory** | One profile per person: job, pay, time, leave, government IDs, documents, app access, activity log | H-P5, H-P10 | Built |
| **Compliance** | Flags missing SSS / PhilHealth / Pag-IBIG / TIN, expired health certificates, wages below ₱582, probation and contract ends; 13th month due date | H-P1, H-P10 | Built |
| **Shift schedule** | Weekly roster; minimum staff per shift (e.g., 2 at night) with warnings | H-P2, H-P3, H-P7 | Built |
| **Part-time crew** | 4-hour rush shifts add crew only at peak hours; weekly hour limit per part-timer with roster and bell warnings; pay and leave by the hour | H-P2, H-P4, H-P9 | Built |
| **Time and attendance, store time clock, My HR** | PIN clock in / out; late, overtime, night hours and absences computed at once and shown in the bell | H-P3 | Built |
| **Time off** | Requests, balances, approvals; warns before approval if a shift would go short | H-P3, H-P7 | Built |
| **Payroll** | Basic, night diff, OT, holiday pay, 2026 contributions, BIR tax, payslips; pre-payroll checks | H-P1, H-P4 | Built |
| **Hiring** | Public Apply page, applicant stages, alerts for new applications, hire straight into onboarding | H-P5 | Built |
| **Onboarding and offboarding** | Hire and exit checklists, final pay estimate, access turned on / off | H-P5, H-P6 | Built |
| **Reports** | Headcount, attendance rate, lateness, overtime, gross pay per period, tenure, turnover | H-P5, H-P9 | Built |
| **Roles and access** | Admin / HR / crew logins; crew see only their own data in My HR | H-P10 | Built (client-side demo) |
| **Training tracker** | Certificates (food safety, cash handling, drills) with expiry reminders | H-P6, H-P7 | Planned |
| **Shift swap requests** | Crew ask, supervisor approves | H-P2 | Planned |
| **Emergency staffing** | Mark a disaster day; quick contact list; who can report | H-P8 | Planned |

### 4.2 Integration with other modules

| HR sends | To | Used for |
|---|---|---|
| Saved payroll runs and attendance hours | **Finance** | Salaries and employer contributions in the P&L; labor cost % of sales |
| Roster and attendance | **BI** | Crew on duty vs. sales per hour |
| Roster (who is on duty) | **Sales** | Cashier on each sale |
| Crew assigned to food prep | **Manufacturing** | Who prepared each batch |

| HR could receive (later version) | From | Used for |
|---|---|---|
| Sales per hour | **Sales / BI** | Suggest staff levels for each shift |
| Cash shortages per cashier/shift | **Finance** | Incident records (handled fairly, with due process) |

### 4.3 Data stored by the module

Browser storage keys (all start with `hr.`): `employees`, `schedule`, `attendance`, `shiftTypes`, `leaveRequests`, `leavePolicies`, `payrollRuns`, `holidays`, `settings`, `workflows`, `workflowTemplates`, `apps`, `activity`, `jobOpenings`, `applicants`. Other modules only read them.

### 4.4 Limitations

See [1.7 Limitations](#17-limitations).

### 4.5 Next steps for Samson Group

1. Replace the working figures in 3.3 with the store's official records before real use.
2. Recheck the SSS, PhilHealth, Pag-IBIG and BIR tables and the holiday list each year.
3. For real use: a shared database, real user accounts, encrypted personal data and a biometric clock.
4. Build the planned features: training tracker, shift swaps, emergency staffing.

---

## References

- **[H1]** Daily Tribune. (2026, Oct 14). *Central Visayas wage hike takes effect — DOLE.* https://tribune.net.ph/2026/10/14/central-visayas-wage-hike-takes-effect-dole
- **[H2]** Daily Tribune. (2025, Apr 30). *Contractualization still hounds workforce.* https://tribune.net.ph/2025/04/30/contractualization-still-hounds-workforce *(headline only; not read in full)*
- **[H3]** GMA Regional TV. (2025, Jul 17). *Rider seeking cash-in services robs store in Talamban, Cebu City.* https://www.gmanetwork.com/regionaltv/news/109169/rider-seeking-cash-in-services-robs-store-in-talamban-cebu-city/story
- **[H4]** SunStar Cebu. (2025, Nov 4). *Half of Cebu City submerged as 'Tino' triggers massive floods.* https://www.sunstar.com.ph/cebu/half-of-cebu-city-submerged-as-tino-triggers-massive-floods
- Labor Code of the Philippines (PD 442), PD 851 (13th-month pay), RA 10173 (Data Privacy Act). *(general references; check current text)*
- **[H5]** Presidential Decree No. 442. (1974). *Labor Code of the Philippines* (as amended), Art. 91 (weekly rest day).
- **[H6]** Bossjob. (2025, Oct 21). *Store supervisor* [job posting, PMS Primepower Network Inc., Cebu City]. https://bossjob.ph/en-us/job/branch-supervisor-cebu-380557
- **[H7]** Bossjob. (2026, Aug 6). *Store supervisor (Ayala Center Cebu)* [job posting, ALBERTO Group of Companies]. https://bossjob.ph/en-us/job/branch-supervisor-cebu-536795
- **[H8]** PhilJobNet. (n.d.). *Store supervisor* [job vacancy, SM Fashion Group, Mandaue City]. https://philjobnet.gov.ph/job-vacancies/job/store-supervisor-1029201
- **[H9]** Manila Bulletin. (2025, Nov 25). *7-Eleven Philippine operator's profit retreats 7.8% as same-store sales drop.* https://mb.com.ph/2025/11/25/7-eleven-philippine-operators-profit-retreats-78-as-same-store-sales-drop
- **[H10]** Beck, K., Beedle, M., van Bennekum, A., Cockburn, A., Cunningham, W., Fowler, M., Grenning, J., Highsmith, J., Hunt, A., Jeffries, R., Kern, J., Marick, B., Martin, R. C., Mellor, S., Schwaber, K., Sutherland, J., & Thomas, D. (2001). *Manifesto for Agile Software Development.* https://agilemanifesto.org/
- **[H11]** Schwaber, K., & Sutherland, J. (2020). *The Scrum Guide: The definitive guide to Scrum: The rules of the game.* https://scrumguides.org/scrum-guide.html
