/* Sample payroll history (demo data only).
 * The first time the sample data loads, save payroll runs for the two pay periods
 * before the last finished one, as if HR had run them on time. Days before the
 * time records start come from the sample history in data/hr.seed.js. They use the same
 * pay rules as the Payroll page (payroll.js), so payslips and Finance totals are
 * real computations. The most recent finished period is left unsaved on purpose:
 * HR Home shows "Run payroll" so the demo can save it live.
 * Loaded on HR pages after payroll.js. Runs once per sample data load. */
(function () {
  if (!window.HRPayroll || !window.HR_SAMPLE_HISTORY || ERP.get('hr.sampleRunsDone')) return;
  const r2 = (n) => Math.round(n * 100) / 100;
  const periodOf = (iso) => {
    const d = Number(iso.slice(8)), ym = iso.slice(0, 8);
    if (d <= 15) return { from: ym + '01', to: ym + '15' };
    const [y, m] = iso.split('-').map(Number);
    return { from: ym + '16', to: ym + String(new Date(y, m, 0).getDate()).padStart(2, '0') };
  };
  const att = ERP.get('hr.attendance', []);
  const first = att.reduce((m, r) => (!m || r.date < m ? r.date : m), '');
  if (!first) return;

  const emps = ERP.get('hr.employees', []), shifts = ERP.get('hr.shiftTypes', []), st = ERP.get('hr.settings', {}), hol = ERP.get('hr.holidays', []);
  const runs = ERP.get('hr.payrollRuns', []);
  // The two periods before the last finished one (that one is left for HR to run)
  const lastDone = periodOf(ERP.addDays(periodOf(ERP.isoDate()).from, -1));
  let p = periodOf(ERP.addDays(lastDone.from, -1));
  const made = [];
  for (let i = 0; i < 2; i++, p = periodOf(ERP.addDays(p.from, -1))) {
    if (runs.some((r) => r.periodStart === p.from)) continue;
    // Days before the first time record come from the sample history, the rest from the records
    const recs = (p.from < first ? window.HR_SAMPLE_HISTORY(p.from, p.to < first ? p.to : ERP.addDays(first, -1)) : [])
      .concat(att.filter((r) => r.date >= p.from && r.date <= p.to));
    const people = emps.filter((e) => e.status !== 'Pre-hire' && e.dateHired && e.dateHired <= p.to && (!e.lastDay || e.lastDay >= p.from));
    const lines = people.map((e) => HRPayroll.computePay(e, recs.filter((r) => r.employeeId === e.id), shifts, st, hol, 0)).filter((l) => l.gross > 0);
    const totals = lines.reduce((t, l) => { ['gross', 'deductions', 'net', 'tax', 'employerCost'].forEach((k) => { t[k] = r2(t[k] + (l[k] || 0)); }); return t; }, { gross: 0, deductions: 0, net: 0, tax: 0, employerCost: 0 });
    // Saved two days after the cutoff, in the afternoon, by the store manager
    made.unshift({ id: 'PR-' + p.from, periodStart: p.from, periodEnd: p.to, createdAt: new Date(ERP.addDays(p.to, 2) + 'T16:30:00').toISOString(), createdBy: 'Maria Santos', lines, totals });
  }
  if (made.length) ERP.set('hr.payrollRuns', made.concat(runs));
  ERP.set('hr.sampleRunsDone', true);
})();
