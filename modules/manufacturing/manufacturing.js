/* Manufacturing module (Pialan Group). Write only keys that start with "manufacturing." */
(function () {
  const out = document.getElementById('shared-demo');
  const p = ERP.get('shared.products', []).filter(x => x.category === 'Ready-to-eat');
  out.innerHTML = '<p>Ready-to-eat products from <code>shared.products</code>:</p><ul>' + p.map(x => '<li>' + ERP.esc(x.name) + '</li>').join('') + '</ul>';
})();
