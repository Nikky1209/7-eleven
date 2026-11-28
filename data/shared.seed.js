/*
 * Shared sample data used by more than one module.
 * Products are read by Sales, Procurement, Manufacturing and BI.
 * Change this file only after agreeing with the other groups.
 */
ERP.registerSeed('shared', {
  store: {
    name: '7-Eleven West Jones Residences',
    address: 'West Jones Residences, Uytengsu St., Sambag II, Cebu City',
    operator: 'Merlion Retail Group',
    hours: '24/7'
  },
  products: [
    { id: 'P001', name: 'Jumbo hotdog', category: 'Ready-to-eat', price: 45, unit: 'pc' },
    { id: 'P002', name: 'Pork siopao', category: 'Ready-to-eat', price: 45, unit: 'pc' },
    { id: 'P003', name: 'Chicken rice meal', category: 'Ready-to-eat', price: 99, unit: 'pack' },
    { id: 'P004', name: 'Iced coffee 16 oz', category: 'Beverage', price: 49, unit: 'cup' },
    { id: 'P005', name: 'Bottled water 500 ml', category: 'Beverage', price: 20, unit: 'bottle' },
    { id: 'P006', name: 'Softdrink 1.5 L', category: 'Beverage', price: 85, unit: 'bottle' },
    { id: 'P007', name: 'Cup noodles', category: 'Grocery', price: 35, unit: 'cup' },
    { id: 'P008', name: 'Sliced bread', category: 'Grocery', price: 75, unit: 'loaf' }
  ]
});
