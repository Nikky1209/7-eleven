/*
 * HR rules that are not pay math: tenure, probation, leave balances, 13th month,
 * BIR withholding estimate, compliance checks and workflow progress.
 * No DOM code here. Test with:  node modules/hr/hr-rules.test.js
 *
 * Rules marked (check) are simplified for the class prototype. Confirm them
 * against the Labor Code, DOLE, BIR, SSS, PhilHealth and Pag-IBIG before real use.
 */
(function (root) {
  const DAY_MS = 86400000;
  const r2 = (n) => Math.round(n * 100) / 100;
  const utc = (iso) => { const [y, m, d] = String(iso).split('-').map(Number); return Date.UTC(y, m - 1, d); };
  const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

  function daysBetween(a, b) { return Math.round((utc(b) - utc(a)) / DAY_MS); }
  function addDays(d, n) { return iso(utc(d) + n * DAY_MS); }
  function addMonths(d, n) {
    const [y, m, day] = d.split('-').map(Number);
    const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
    return iso(Date.UTC(y, m - 1 + n, Math.min(day, last)));
  }

  /** Whole months between hire date and today. */
  function tenureMonths(hired, today) {
    if (!hired || hired > today) return 0;
    const [y1, m1, d1] = hired.split('-').map(Number);
    const [y2, m2, d2] = today.split('-').map(Number);
    return (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
  }
  function tenureText(hired, today) {
    if (!hired) return '—';
    if (hired > today) return 'Starts in ' + daysBetween(today, hired) + ' days';
    const m = tenureMonths(hired, today);
    if (m < 1) return daysBetween(hired, today) + ' days';
    const y = Math.floor(m / 12), mo = m % 12;
    return [y ? y + (y > 1 ? ' yrs' : ' yr') : '', mo ? mo + (mo > 1 ? ' mos' : ' mo') : ''].filter(Boolean).join(' ');
  }

  /** Labor Code Art. 296: probation may not exceed 6 months from the start of work. */
  function probationEnd(emp) { return emp && emp.dateHired ? addMonths(emp.dateHired, 6) : ''; }

  /* ---------------- Leave ---------------- */
  function leaveDays(req) { return daysBetween(req.start, req.end) + 1; }

  function entitlement(policy, emp, today) {
    if (policy.days === null || policy.days === undefined) return Infinity;
    if (policy.minServiceMonths && tenureMonths(emp.dateHired, today) < policy.minServiceMonths) return 0;
    return policy.days;
  }

  /** Days of a request that fall inside [from, to]. */
  function overlapDays(req, from, to) {
    const s = req.start > from ? req.start : from, e = req.end < to ? req.end : to;
    return s > e ? 0 : daysBetween(s, e) + 1;
  }

  /** Per-policy balance for one employee for the calendar year of `today`. */
  function balances(emp, policies, requests, today) {
    const y = today.slice(0, 4), from = y + '-01-01', to = y + '-12-31';
    const mine = (requests || []).filter((r) => r.employeeId === emp.id);
    return policies.map((p) => {
      const of = mine.filter((r) => r.type === p.code);
      const used = of.filter((r) => r.status === 'Approved').reduce((t, r) => t + overlapDays(r, from, to), 0);
      const pending = of.filter((r) => r.status === 'Pending').reduce((t, r) => t + overlapDays(r, from, to), 0);
      const entitled = entitlement(p, emp, today);
      return { code: p.code, name: p.name, entitled, used, pending, remaining: entitled === Infinity ? Infinity : Math.max(0, entitled - used) };
    });
  }

  /** Approved leave covering `date`, or undefined. */
  function onLeave(empId, date, requests) {
    return (requests || []).find((r) => r.employeeId === empId && r.status === 'Approved' && r.start <= date && r.end >= date);
  }

  /** Employer-paid leave days for one employee inside [from, to] (days already worked are not paid twice). */
  function paidLeaveDays(empId, from, to, requests, policies, workedDates) {
    const paid = new Set((policies || []).filter((p) => p.paid && p.paidBy !== 'SSS').map((p) => p.code));
    const worked = new Set(workedDates || []);
    const days = new Set();
    (requests || []).filter((r) => r.employeeId === empId && r.status === 'Approved' && paid.has(r.type)).forEach((r) => {
      for (let d = r.start > from ? r.start : from; d <= r.end && d <= to; d = addDays(d, 1)) if (!worked.has(d)) days.add(d);
    });
    return days.size;
  }

  /* ---------------- 13th month and tax ---------------- */
  /** PD 851: at least 1/12 of the basic salary earned in the calendar year. */
  function thirteenthMonth(basicYtd) { return r2((basicYtd || 0) / 12); }

  /** BIR annual withholding on compensation, TRAIN table for 2023 onward (check). */
  function annualTax(taxable) {
    const t = Math.max(0, taxable || 0);
    const brackets = [[8000000, 2202500, 0.35], [2000000, 402500, 0.30], [800000, 102500, 0.25], [400000, 22500, 0.20], [250000, 0, 0.15]];
    for (const [over, base, rate] of brackets) if (t > over) return r2(base + (t - over) * rate);
    return 0;
  }

  /**
   * Withholding estimate for one employee working a full schedule (26 days a month),
   * or, for a part-timer, their weekly hour limit every week.
   * Uses the same 2026 contribution tables and semi-monthly BIR table as payroll.
   * Minimum wage earners are exempt (RA 10963).
   */
  function taxEstimate(emp, settings) {
    const s = settings || {};
    const P = typeof module !== 'undefined' && module.exports ? require('./payroll.js') : root.HRPayroll;
    const mwe = emp.dailyRate <= (s.minimumDailyRate || 0);
    const pt = emp.workSchedule === 'Part-time' && Number(emp.weeklyHours) > 0;
    const monthly = pt ? r2(emp.dailyRate / (s.regularHours || 8) * Number(emp.weeklyHours) * 52 / 12) : emp.dailyRate * 26;
    const c = P.contributions(monthly, monthly);
    const taxable = r2(Math.max(0, (monthly - c.sssEE - c.phEE - c.piEE) / 2));
    const perPeriod = mwe ? 0 : P.withholdingSemiMonthly(taxable);
    return { mwe, annualGross: r2(monthly * 12), taxable, annualTax: r2(perPeriod * 24), perPeriod };
  }

  /* ---------------- Compliance ---------------- */
  const GOV_IDS = [['sssNo', 'SSS number'], ['philhealthNo', 'PhilHealth number'], ['pagibigNo', 'Pag-IBIG MID'], ['tin', 'BIR TIN']];

  /** List of problems for one employee record. level: "bad" (act now) or "warn" (coming up). */
  function complianceIssues(emp, settings, today) {
    const out = [];
    if (!emp || emp.status === 'Inactive') return out;
    const s = settings || {};
    const add = (level, code, text, due) => out.push({ level, code, text, due: due || '' });
    GOV_IDS.forEach(([k, label]) => { if (!emp[k]) add('bad', 'gov-' + k, 'Missing ' + label); });
    if (!emp.healthCardExpiry) add('bad', 'health', 'No health certificate on file (food handler)');
    else if (emp.healthCardExpiry < today) add('bad', 'health', 'Health certificate expired ' + emp.healthCardExpiry, emp.healthCardExpiry);
    else if (daysBetween(today, emp.healthCardExpiry) <= 30) add('warn', 'health', 'Health certificate expires ' + emp.healthCardExpiry, emp.healthCardExpiry);
    if (s.minimumDailyRate && emp.dailyRate < s.minimumDailyRate) add('bad', 'wage', 'Daily rate below the Cebu City minimum of ₱' + s.minimumDailyRate);
    if (emp.employmentType === 'Probationary' && emp.dateHired <= today) {
      const end = probationEnd(emp);
      if (end <= today) add('bad', 'probation', 'Past 6-month probation (' + end + '): regularize or end employment', end);
      else if (daysBetween(today, end) <= 30) add('warn', 'probation', 'Probation ends ' + end + ': decide on regularization', end);
    }
    if (emp.employmentType === 'Contractual' && emp.contractEnd) {
      if (emp.contractEnd < today) add('bad', 'contract', 'Contract ended ' + emp.contractEnd, emp.contractEnd);
      else if (daysBetween(today, emp.contractEnd) <= 30) add('warn', 'contract', 'Contract ends ' + emp.contractEnd, emp.contractEnd);
    }
    if (!emp.contractSigned) add('warn', 'docs', 'Signed employment contract not on file');
    return out;
  }

  /* ---------------- Workflows (onboarding / offboarding) ---------------- */
  function progress(wf) {
    const total = (wf.tasks || []).length, done = (wf.tasks || []).filter((t) => t.done).length;
    return { done, total, pct: total ? Math.round(done / total * 100) : 0 };
  }

  /** Make a workflow from a template. Task due dates are offsets from the key date (start or last day). */
  function buildWorkflow(template, empId, keyDate, idOf) {
    return {
      id: idOf('WF'), type: template.type, employeeId: empId, keyDate, status: 'In progress',
      tasks: template.tasks.map((t, i) => ({ id: 'T' + (i + 1), title: t.title, owner: t.owner, action: t.action || '', due: addDays(keyDate, t.offset || 0), done: false }))
    };
  }

  /* ---------------- Time clock ---------------- */
  const hmToMin = (t) => Number(String(t).slice(0, 2)) * 60 + Number(String(t).slice(3, 5));

  /**
   * What a punch at `nowTime` on `today` should do for one employee.
   *  - an open record (no time out) from today or yesterday  -> { action: 'out', record }
   *  - otherwise match a scheduled shift starting 2 h before to 8 h after now
   *    (yesterday's night shift counts after midnight)        -> { action: 'in', date, shift, scheduled, lateMin }
   *  - that shift already has a finished record              -> { action: 'done', record }
   *  - no shift scheduled: use the time of day               -> { action: 'in', scheduled: false }
   */
  function decidePunch(empId, today, nowTime, schedule, attendance, shiftTypes) {
    const now = hmToMin(nowTime);
    const yesterday = addDays(today, -1);
    const mine = (attendance || []).filter((r) => r.employeeId === empId);
    const open = mine.find((r) => !r.timeOut && (r.date === today || r.date === yesterday));
    if (open) return { action: 'out', record: open };
    const startOf = (s) => {
      const st = (shiftTypes || []).find((x) => x.code === s.shift);
      return hmToMin(st ? st.start : '00:00') - (s.date === yesterday ? 1440 : 0);
    };
    let best = null, bestGap = Infinity;
    // Yesterday's shift still counts after midnight if it crosses midnight (the night shift)
    const overnight = (code) => { const st = (shiftTypes || []).find((x) => x.code === code); return st && st.end ? hmToMin(st.end) <= hmToMin(st.start) : code === 'N'; };
    (schedule || []).filter((s) => s.employeeId === empId && (s.date === today || (s.date === yesterday && overnight(s.shift)))).forEach((s) => {
      const d = now - startOf(s);
      if (d >= -120 && d <= 480 && Math.abs(d) < bestGap) { best = s; bestGap = Math.abs(d); }
    });
    let out;
    if (best) out = { action: 'in', date: best.date, shift: best.shift, scheduled: true, lateMin: Math.max(0, now - startOf(best)) };
    else out = { action: 'in', date: now < 360 ? yesterday : today, shift: now >= 360 && now < 840 ? 'M' : now >= 840 && now < 1320 ? 'A' : 'N', scheduled: false, lateMin: 0 };
    // Already worked this shift (or just clocked out less than 4 hours ago and has no other shift now)
  const done = mine.find((r) => r.date === out.date && r.timeOut &&
    (r.shift === out.shift || (!out.scheduled && (now - hmToMin(r.timeOut) + 1440) % 1440 < 240)));
    return done ? { action: 'done', record: done } : out;
  }

  const api = {
    decidePunch,
    daysBetween, addDays, addMonths, tenureMonths, tenureText, probationEnd,
    leaveDays, entitlement, overlapDays, balances, onLeave, paidLeaveDays,
    thirteenthMonth, annualTax, taxEstimate, GOV_IDS, complianceIssues, progress, buildWorkflow
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HRRules = api;
})(this);
