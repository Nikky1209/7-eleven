/*
 * BI sample data (Galing-galing Group).
 * BI mostly READS other modules. It only stores:
 *   events   things that affect the store (rain, typhoon, outage, holiday, payday)
 *            so the dashboard can compare those days with normal days
 *   targets  goals shown as lines / colors on the dashboard
 */
ERP.registerSeed('bi', function () {
  const today = ERP.isoDate();
  return {
    // These match the story built into data/sales.seed.js.
    events: [
      { id: 'EV01', date: ERP.addDays(today, -8), type: 'Power outage', note: 'Brownout 1 PM to 4 PM. POS and e-wallets down; card terminal slow after.' },
      { id: 'EV02', date: ERP.addDays(today, -4), type: 'Heavy rain', note: 'Rain all day, low walk-in traffic from Jones Ave.' }
    ],
    targets: {
      dailySales: 40000,        // ₱ per day
      laborPctMax: 20,          // labor cost should stay under 20% of sales
      wastagePctMax: 5,         // wasted food as % of food produced (by cost)
      paymentFailPctMax: 3      // failed e-wallet/card payments as % of attempts
    }
  };
});
