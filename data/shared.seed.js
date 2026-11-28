/*
 * Shared sample data used by more than one module.
 * Products are read by Sales, Procurement, Manufacturing, Finance and BI.
 * Change this file only after agreeing with the other groups.
 *
 * Product fields
 *   price   selling price, VAT included (₱)
 *   cost    what the store pays per unit (₱). Only for items bought ready-made.
 *           Items made in store ("source: made") get their cost from the
 *           Manufacturing recipe instead.
 *   source  "made"   = prepared in store by Manufacturing (hotdog, siopao ...)
 *           "bought" = delivered ready to sell, ordered by Procurement
 */
ERP.registerSeed('shared', {
  store: {
    name: '7-Eleven West Jones Residences',
    address: 'West Jones Residences, Uytengsu St., Sambag II, Cebu City',
    operator: 'Merlion Retail Group',
    hours: '24/7'
  },
  products: [
    // Ready-to-eat, prepared in store (see Manufacturing recipes)
    { id: 'P001', name: 'Jumbo hotdog', category: 'Ready-to-eat', price: 45, unit: 'pc', source: 'made' },
    { id: 'P002', name: 'Pork siopao', category: 'Ready-to-eat', price: 45, unit: 'pc', source: 'made' },
    { id: 'P003', name: 'Chicken rice meal', category: 'Ready-to-eat', price: 99, unit: 'pack', source: 'made' },
    { id: 'P009', name: 'Pork siomai (4 pcs)', category: 'Ready-to-eat', price: 40, unit: 'order', source: 'made' },
    { id: 'P004', name: 'Iced coffee 16 oz', category: 'Beverage', price: 49, unit: 'cup', source: 'made' },
    // Bought ready to sell (see Procurement)
    { id: 'P005', name: 'Bottled water 500 ml', category: 'Beverage', price: 20, cost: 12, unit: 'bottle', source: 'bought' },
    { id: 'P006', name: 'Softdrink 1.5 L', category: 'Beverage', price: 85, cost: 64, unit: 'bottle', source: 'bought' },
    { id: 'P013', name: 'Energy drink 250 ml', category: 'Beverage', price: 45, cost: 32, unit: 'can', source: 'bought' },
    { id: 'P007', name: 'Cup noodles', category: 'Grocery', price: 35, cost: 24, unit: 'cup', source: 'bought' },
    { id: 'P008', name: 'Sliced bread', category: 'Grocery', price: 75, cost: 58, unit: 'loaf', source: 'bought' },
    { id: 'P012', name: 'Canned tuna 155 g', category: 'Grocery', price: 42, cost: 31, unit: 'can', source: 'bought' },
    { id: 'P014', name: '3-in-1 coffee sachet', category: 'Grocery', price: 12, cost: 8, unit: 'sachet', source: 'bought' },
    { id: 'P010', name: 'Potato chips 60 g', category: 'Snacks', price: 38, cost: 27, unit: 'pack', source: 'bought' },
    { id: 'P011', name: 'Chocolate bar', category: 'Snacks', price: 30, cost: 21, unit: 'pc', source: 'bought' },
    { id: 'P015', name: 'Ice tube 1 kg', category: 'Beverage', price: 25, cost: 15, unit: 'bag', source: 'bought' }
  ]
});
