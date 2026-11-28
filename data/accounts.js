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
  { username: 'hr',            password: 'hr123',    role: 'hr',            name: 'Samson Group' },
  { username: 'manufacturing', password: 'mfg123',   role: 'manufacturing', name: 'Pialan Group' },
  { username: 'sales',         password: 'sales123', role: 'sales',         name: 'Malingin Group' },
  { username: 'finance',       password: 'fin123',   role: 'finance',       name: 'Montebon Group' },
  { username: 'procurement',   password: 'proc123',  role: 'procurement',   name: 'Capuras Group' },
  { username: 'bi',            password: 'bi123',    role: 'bi',            name: 'Galing-galing Group' }
];
