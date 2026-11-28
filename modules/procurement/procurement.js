/* Procurement module (Capuras Group). Write only keys that start with "procurement." */
(function () {
  const out = document.getElementById('shared-demo');
  const p = ERP.get('shared.products', []);
  out.innerHTML = '<p>' + p.length + ' products available in <code>shared.products</code> to track stock for.</p>';
})();
