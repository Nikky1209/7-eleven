/* Sales module (Malingin Group). Write only keys that start with "sales." */
(function () {
  const out = document.getElementById('shared-demo');
  const p = ERP.get('shared.products', []);
  out.innerHTML = '<p>Products from <code>shared.products</code>:</p><table><thead><tr><th>Item</th><th class="num">Price</th></tr></thead><tbody>' + p.map(x => '<tr><td>' + ERP.esc(x.name) + '</td><td class="num">' + ERP.peso(x.price) + '</td></tr>').join('') + '</tbody></table>';
})();
