/* Finance module (Montebon Group). Write only keys that start with "finance." */
(function () {
  const out = document.getElementById('shared-demo');
  const runs = ERP.get('hr.payrollRuns', []);
  out.innerHTML = '<p>Payroll runs saved by HR (<code>hr.payrollRuns</code>):</p>' + (runs.length ? '<ul>' + runs.map(r => '<li>' + ERP.esc(r.periodStart) + ' to ' + ERP.esc(r.periodEnd) + ': gross ' + ERP.peso(r.totals.gross) + '</li>').join('') + '</ul>' : '<p class="muted">None yet. Save one in HR → Payroll.</p>');
})();
