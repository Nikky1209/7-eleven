/*
 * HR time clock, shared by the crew app (crew.html) and the store kiosk (kiosk.html).
 * One tap clocks a person in or out. HRRules.decidePunch decides which shift the
 * punch belongs to, so night shifts that end after midnight close the right record.
 * Every punch is saved in hr.attendance (with `via`) and logged in hr.activity,
 * so HR sees it on the attendance board, in payroll and on the person's profile.
 */
(function () {
  const p2 = (n) => String(n).padStart(2, '0');
  const hm = (d) => p2(d.getHours()) + ':' + p2(d.getMinutes());

  const HRClock = {
    employee(id) { return ERP.get('hr.employees', []).find((e) => e.id === id); },

    /** What a tap would do right now: { action: 'in' | 'out' | 'done', ... } */
    preview(empId, now) {
      now = now || new Date();
      return HRRules.decidePunch(empId, ERP.isoDate(now), hm(now), ERP.get('hr.schedule', []), ERP.get('hr.attendance', []), ERP.get('hr.shiftTypes', []));
    },

    /** Clock in or out. `via` is 'kiosk' or 'self'. Returns { ok, action, text, late }. */
    punch(empId, via, now) {
      now = now || new Date();
      const e = HRClock.employee(empId);
      if (e && e.status === 'Pre-hire') return { ok: false, text: 'You can clock in from your first day' + (e.dateHired ? ', ' + e.dateHired : '') + '. HR activates you then.' };
      if (!e || e.status !== 'Active') return { ok: false, text: 'This employee is not active. Please see HR.' };
      const d = HRClock.preview(empId, now);
      const time = hm(now);
      const first = e.firstName;
      let res;
      if (d.action === 'out') {
        ERP.update('hr.attendance', d.record.id, { timeOut: time, viaOut: via });
        res = { ok: true, action: 'out', text: 'Clocked out at ' + ERP.t12(time) + '. Thanks, ' + first + '!' };
      } else if (d.action === 'in') {
        const shifts = ERP.get('hr.shiftTypes', []);
        const st = shifts.find((s) => s.code === d.shift) || { name: d.shift };
        ERP.add('hr.attendance', { date: d.date, employeeId: empId, shift: d.shift, timeIn: time, timeOut: '', via }, 'A');
        const late = d.lateMin > 0 ? ' (' + d.lateMin + ' min late)' : '';
        res = { ok: true, action: 'in', late: d.lateMin, scheduled: d.scheduled,
          text: 'Clocked in at ' + ERP.t12(time) + late + ' for the ' + st.name.toLowerCase() + ' shift. ' + (d.scheduled ? 'Have a good shift, ' + first + '!' : 'You were not on the schedule, so HR will check this.') };
      } else {
        return { ok: false, action: 'done', text: 'You already clocked out for this shift at ' + ERP.t12(d.record.timeOut) + '.' };
      }
      const by = via === 'kiosk' ? 'Time clock' : e.firstName + ' ' + e.lastName;
      ERP.add('hr.activity', { at: ERP.isoDate(now) + 'T' + time + ':00', employeeId: empId,
        text: 'clocked ' + res.action + ' at ' + ERP.t12(time) + (res.late ? ', ' + res.late + ' min late' : '') + (res.action === 'in' && !res.scheduled ? ' (not scheduled)' : '') + (via === 'kiosk' ? ' at the store time clock' : ' on My HR'),
        by }, 'ACT');
      return res;
    },

    /** Check a PIN without logging in (kiosk). */
    checkPin(empId, pin) {
      const e = HRClock.employee(empId);
      return !!e && !!e.pin && String(e.pin) === String(pin);
    },

    /** Today's shift for a person (or the night shift from yesterday still running). */
    shiftNow(empId, now) {
      now = now || new Date();
      const today = ERP.isoDate(now), y = ERP.addDays(today, -1);
      const sched = ERP.get('hr.schedule', []).filter((s) => s.employeeId === empId);
      const open = ERP.get('hr.attendance', []).find((r) => r.employeeId === empId && !r.timeOut && (r.date === today || r.date === y));
      if (open) return sched.find((s) => s.date === open.date && s.shift === open.shift) || { date: open.date, shift: open.shift };
      return sched.find((s) => s.date === today) || null;
    },

    clockTime: (d) => ERP.t12(d)
  };
  window.HRClock = HRClock;
})();
