/*
 * HR pay rules, kept separate from the page so they are easy to check and test.
 * No DOM code here. Test with:  node modules/hr/payroll.test.js
 */
(function (root) {
  const DAY = 24 * 60;

  /** "HH:MM" -> minutes after midnight */
  function toMin(t) {
    const [h, m] = String(t).split(':').map(Number);
    return h * 60 + m;
  }

  function overlap(a1, a2, b1, b2) {
    return Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));
  }

  /**
   * Work out late, worked, regular, overtime and night minutes for one time record.
   * Handles night shifts that cross midnight.
   */
  function computeAttendance(rec, shiftTypes, settings) {
    const shift = shiftTypes.find((s) => s.code === rec.shift);
    const start = shift ? toMin(shift.start) : toMin(rec.timeIn);
    const regMax = (settings.regularHours || 8) * 60;

    let tin = toMin(rec.timeIn);
    if (tin < start - DAY / 2) tin += DAY; // e.g. clocked in 00:15 for a 22:00 shift

    if (!rec.timeOut) {
      return { open: true, lateMin: Math.max(0, tin - start), workedMin: 0, regMin: 0, otMin: 0, nightMin: 0 };
    }
    let tout = toMin(rec.timeOut);
    while (tout <= tin) tout += DAY;

    const worked = tout - tin;
    let night = 0;
    for (let k = -1; k <= 1; k++) {
      night += overlap(tin, tout, 22 * 60 + k * DAY, 30 * 60 + k * DAY); // 10 PM to 6 AM
    }
    return {
      open: false,
      lateMin: Math.max(0, tin - start),
      workedMin: worked,
      regMin: Math.min(worked, regMax),
      otMin: Math.max(0, worked - regMax),
      nightMin: night
    };
  }

  const r2 = (n) => Math.round(n * 100) / 100;

  /**
   * Compute one employee's pay for a list of their attendance records.
   * Returns every line so the payslip can show how the total was reached.
   * paidLeaveDays (optional): approved employer-paid leave days, paid at the daily rate.
   */
  function computePay(employee, records, shiftTypes, settings, holidays, paidLeaveDays) {
    const hourly = employee.dailyRate / (settings.regularHours || 8);
    const holidayOf = (date) => (holidays || []).find((h) => h.date === date);
    const t = { days: 0, regMin: 0, otMin: 0, nightMin: 0, lateMin: 0, holidayDays: 0, basic: 0, holidayPay: 0, otPay: 0, nightPay: 0 };

    records.forEach((rec) => {
      const a = computeAttendance(rec, shiftTypes, settings);
      if (a.open) return;
      const hol = holidayOf(rec.date);
      const prem = hol ? (hol.type === 'regular' ? settings.regularHolidayPct : settings.specialHolidayPct) : 0;
      const basic = hourly * a.regMin / 60;
      t.days += 1;
      t.regMin += a.regMin;
      t.otMin += a.otMin;
      t.nightMin += a.nightMin;
      t.lateMin += a.lateMin;
      if (hol) t.holidayDays += 1;
      t.basic += basic;
      t.holidayPay += basic * prem;
      t.otPay += hourly * (1 + settings.overtimePct) * (1 + prem) * a.otMin / 60;
      t.nightPay += hourly * settings.nightDiffPct * a.nightMin / 60;
    });

    const leaveDays = paidLeaveDays || 0;
    const leavePay = employee.dailyRate * leaveDays;
    const base = t.basic + leavePay; // contributions are taken from basic pay plus paid leave
    const gross = t.basic + leavePay + t.holidayPay + t.otPay + t.nightPay;
    const sss = base * settings.sssEmployeePct;
    const philhealth = base * settings.philhealthEmployeePct;
    const pagibig = Math.min(base * settings.pagibigEmployeePct, settings.pagibigMaxPerPeriod);
    const deductions = sss + philhealth + pagibig;

    return {
      employeeId: employee.id,
      name: employee.firstName + ' ' + employee.lastName,
      position: employee.position,
      dailyRate: employee.dailyRate,
      hourlyRate: r2(hourly),
      belowMinimum: employee.dailyRate < settings.minimumDailyRate,
      days: t.days,
      regHours: r2(t.regMin / 60),
      otHours: r2(t.otMin / 60),
      nightHours: r2(t.nightMin / 60),
      lateMinutes: t.lateMin,
      holidayDays: t.holidayDays,
      basic: r2(t.basic),
      leaveDays,
      leavePay: r2(leavePay),
      holidayPay: r2(t.holidayPay),
      otPay: r2(t.otPay),
      nightPay: r2(t.nightPay),
      gross: r2(gross),
      sss: r2(sss),
      philhealth: r2(philhealth),
      pagibig: r2(pagibig),
      deductions: r2(deductions),
      net: r2(gross - deductions)
    };
  }

  const api = { toMin, computeAttendance, computePay };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HRPayroll = api;
})(this);
