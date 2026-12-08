/*
 * Demo login accounts. ONE file for all groups.
 *
 * role "admin" sees every module. Any other role sees only its own module.
 *
 * WARNING: this is a class prototype. Passwords are visible to anyone who
 * opens this file in the browser, so this is NOT real security.
 */
window.ERP_ACCOUNTS = [
  { username: 'admin',         password: 'admin123', role: 'admin',         name: 'Store Manager' },
  { username: 'hr',            password: 'hr123',    role: 'hr',            name: 'HR Officer' },
  { username: 'manufacturing', password: 'mfg123',   role: 'manufacturing', name: 'Food Prep Lead' },
  { username: 'sales',         password: 'sales123', role: 'sales',         name: 'Cashier' },
  { username: 'finance',       password: 'fin123',   role: 'finance',       name: 'Finance Officer' },
  { username: 'procurement',   password: 'proc123',  role: 'procurement',   name: 'Stock Officer' },
  { username: 'bi',            password: 'bi123',    role: 'bi',            name: 'Store Analyst' }
];

// The list above is only the STARTING set. The admin's Accounts page saves the
// working list as "admin.accounts" (add, edit, disable, reset password), so
// login reads that. "Reset demo data" brings back the list above.
if (window.ERP) ERP.registerSeed('admin', { accounts: window.ERP_ACCOUNTS.map((a) => Object.assign({ active: true }, a)) });
