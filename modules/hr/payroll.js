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

  /*
   * Government contribution tables in force for 2026.
   * SSS: RA 11199 schedule, 15% from January 2025 (employee 5%, employer 10%),
   *      monthly salary credit (MSC) from 5,000 to 35,000 in 500 steps, plus the
   *      employer-only EC of 10 (MSC below 15,000) or 30.
   * PhilHealth: UHC Act, 5% of monthly basic salary, floor 10,000, ceiling 100,000,
   *      split equally (Circular 2020-0005; kept at 5% for 2025 and 2026).
   * Pag-IBIG: HDMF Circular 460, 2% employee (1% if 1,500 or less) and 2% employer,
   *      on monthly compensation up to 10,000 (so at most 200 each).
   * BIR: TRAIN withholding table for 2023 onward (RR 11-2018 Annex E), semi-monthly.
   */
  const GOV = {
    sss: { eePct: 0.05, erPct: 0.10, mscMin: 5000, mscMax: 35000, step: 500, ecLow: 10, ecHigh: 30, ecThreshold: 15000 },
    philhealth: { pct: 0.05, floor: 10000, ceiling: 100000 },
    pagibig: { eePct: 0.02, eeLowPct: 0.01, lowLimit: 1500, erPct: 0.02, maxComp: 10000 },
    // [over, fixed tax, rate on the excess], semi-monthly
    taxSemiMonthly: [[333333, 91770.70, 0.35], [83333, 16770.70, 0.30], [33333, 4270.70, 0.25], [16667, 937.50, 0.20], [10417, 0, 0.15]]
  };

  /** SSS monthly salary credit for a month's total compensation. */
  function sssMsc(monthlyComp) {
    const g = GOV.sss;
    if (!(monthlyComp > 0)) return 0;
    if (monthlyComp < g.mscMin + g.step / 2) return g.mscMin;
    return Math.min(g.mscMax, g.mscMin + g.step * Math.floor((monthlyComp - (g.mscMin - g.step / 2)) / g.step));
  }

  /**
   * Monthly contributions for one employee.
   * monthlyComp: all pay for the month (SSS uses this). monthlyBasic: basic salary (PhilHealth, Pag-IBIG).
   */
  function contributions(monthlyComp, monthlyBasic) {
    if (!(monthlyComp > 0)) return { msc: 0, sssEE: 0, sssER: 0, sssEC: 0, phEE: 0, phER: 0, piEE: 0, piER: 0 };
    const msc = sssMsc(monthlyComp);
    const ph = Math.min(GOV.philhealth.ceiling, Math.max(GOV.philhealth.floor, monthlyBasic)) * GOV.philhealth.pct;
    const piBase = Math.min(monthlyBasic, GOV.pagibig.maxComp);
    return {
      msc,
      sssEE: r2(msc * GOV.sss.eePct),
      sssER: r2(msc * GOV.sss.erPct),
      sssEC: msc < GOV.sss.ecThreshold ? GOV.sss.ecLow : GOV.sss.ecHigh,
      phEE: r2(ph / 2),
      phER: r2(ph / 2),
      piEE: r2(piBase * (monthlyBasic <= GOV.pagibig.lowLimit ? GOV.pagibig.eeLowPct : GOV.pagibig.eePct)),
      piER: r2(piBase * GOV.pagibig.erPct)
    };
  }

  /** BIR withholding for one semi-monthly payroll period on taxable compensation. */
  function withholdingSemiMonthly(taxable) {
    const t = Math.max(0, taxable || 0);
    for (const [over, fixed, rate] of GOV.taxSemiMonthly) if (t > over) return r2(fixed + (t - over) * rate);
    return 0;
  }

  /**
   * Hours one paid leave day is worth. Full-time: a full day (regular hours).
   * Part-time: their usual hours a shift, so a 4-hour part-timer gets half a day's pay per leave day.
   * (DOLE: part-time workers get the full 5 days of service incentive leave, paid at their part-time daily pay. Check.)
   */
  function leaveHours(employee, settings) {
    const full = (settings && settings.regularHours) || 8;
    const h = Number(employee && employee.hoursPerDay);
    return employee && employee.workSchedule === 'Part-time' && h > 0 ? Math.min(h, full) : full;
  }

  /**
   * Compute one employee's pay for a list of their attendance records.
   * Returns every line so the payslip can show how the total was reached.
   * paidLeaveDays (optional): approved employer-paid leave days, paid at the daily rate
   * (a part-timer's leave day is paid for their usual shift hours, see leaveHours).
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
    const leavePay = hourly * leaveHours(employee, settings) * leaveDays;
    const base = t.basic + leavePay; // basic salary for PhilHealth and Pag-IBIG
    const gross = t.basic + leavePay + t.holidayPay + t.otPay + t.nightPay;
    // Payroll is semi-monthly but the tables are monthly: treat this period as half
    // the month (month = 2 x this period) and deduct half of each monthly amount.
    const c = contributions(gross * 2, base * 2);
    const half = (n) => r2(n / 2);
    const sss = half(c.sssEE), philhealth = half(c.phEE), pagibig = half(c.piEE);
    const contrib = sss + philhealth + pagibig;
    // Minimum wage earners are exempt on their minimum wage, holiday, overtime and
    // night differential pay (RA 10963). Everyone else: tax on gross less contributions.
    const mwe = employee.dailyRate <= (settings.minimumDailyRate || 0);
    const taxable = mwe ? 0 : r2(Math.max(0, gross - contrib));
    const tax = mwe ? 0 : withholdingSemiMonthly(taxable);
    const deductions = contrib + tax;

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
      leaveHours: leaveHours(employee, settings),
      leavePay: r2(leavePay),
      holidayPay: r2(t.holidayPay),
      otPay: r2(t.otPay),
      nightPay: r2(t.nightPay),
      gross: r2(gross),
      sss: r2(sss),
      philhealth: r2(philhealth),
      pagibig: r2(pagibig),
      mwe,
      taxable,
      tax,
      msc: c.msc,
      sssER: half(c.sssER),
      sssEC: half(c.sssEC),
      philhealthER: half(c.phER),
      pagibigER: half(c.piER),
      employerCost: r2(half(c.sssER) + half(c.sssEC) + half(c.phER) + half(c.piER)),
      deductions: r2(deductions),
      net: r2(gross - deductions)
    };
  }

  const api = { GOV, toMin, computeAttendance, computePay, leaveHours, sssMsc, contributions, withholdingSemiMonthly };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HRPayroll = api;
})(this);
