/* Business Intelligence module (Galing-galing Group). Write only keys that start with "bi." */
(function () {
  const out = document.getElementById('shared-demo');
  const today = ERP.isoDate();
  const sched = ERP.get('hr.schedule', []).filter(s => s.date === today);
  const by = { M: 0, A: 0, N: 0 }; sched.forEach(s => by[s.shift]++);
  out.innerHTML = '<p>Staff on duty today from <code>hr.schedule</code>: Morning ' + by.M + ', Afternoon ' + by.A + ', Night ' + by.N + '.</p>';
})();
