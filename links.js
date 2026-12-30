/* PAGE LINKS: every "go to another page" link in the portal (text ending in ›, or a small link to a portal page)
   is shown as a clear button with the page's symbol from the Compton icon set – like the icons on quotes. */
(function () {
  const ICON = [   // route (and tab) → icon key in window.PACK_ICONS
    [/^p-wm\?tab=defects|defect/, 'condition'], [/^p-wm\?tab=compliance|^p-compliance/, 'certs'], [/^p-wm\?tab=guides|^p-mguides/, 'answers'],
    [/^p-wm|^p-workshop/, 'workshop'], [/^p-orders|^orders/, 'calendar'], [/^p-availability|^p-hireov/, 'calendar'],
    [/^p-register|^p-asset|^p-fleet|^p-assets/, 'capacity'], [/^p-stock|^inspections|^p-hirecheck/, 'tick'], [/^p-specs/, 'material'],
    [/^p-agreements/, 'terms'], [/^p-quotes/, 'answers'], [/^p-pipeline|^analyser/, 'fast'], [/^p-crm|^p-prospects/, 'contact'],
    [/^p-invoices|^p-hireinvoicing/, 'terms'], [/^p-park|^p-yard/, 'map'], [/^p-sales|^p-shipments/, 'export'],
    [/^p-cash|^p-hp|^hpvc|^p-fa|^p-accounts|^p-forecast|^p-spend|^p-monthend|^p-boardpack|^budget/, 'secure'], [/^p-mydash|^home/, 'pin']];
  const iconFor = (route) => { for (const [re, k] of ICON) if (re.test(route)) return k; return 'pin'; };
  const st = document.createElement('style');
  st.textContent = '#main a.plink{display:inline-flex;align-items:center;gap:7px;padding:4px 12px 4px 4px;border:1.5px solid #164698;border-radius:20px;background:#EEF3FB;color:#082956;font-weight:600;font-size:13px;line-height:1.2;text-decoration:none;vertical-align:middle;white-space:nowrap;transition:background .12s}'
    + '#main a.plink:hover,#main a.plink:focus-visible{background:#164698;color:#fff}#main a.plink .pli{width:22px;height:22px;border-radius:50%;background:#fff;display:inline-flex;align-items:center;justify-content:center;flex:none}'
    + '#main a.plink .pli span,#main a.plink .pli svg{width:17px;height:17px;display:block}#main a.plink .pla{color:#E3641D;font-weight:700;font-size:15px;margin-left:1px}#main a.plink:hover .pla{color:#FFB98A}';
  document.head.appendChild(st);

  function enhance(root) {
    root.querySelectorAll('a[href^="#/"]:not([data-pl])').forEach((a) => {
      a.dataset.pl = '1';
      if (a.closest('aside') || a.classList.contains('mini') || a.classList.contains('btn') || a.querySelector('img,svg,b,strong,table,div')) return;
      const t = (a.textContent || '').replace(/\s+/g, ' ').trim();
      if (!t || t.length > 48) return;
      const arrow = /›$/.test(t), small = a.classList.contains('small') && !a.closest('td,th');
      if (!arrow && !small) return;
      const route = (a.getAttribute('href') || '').replace(/^#\/?/, ''), I = window.PACK_ICONS || {}, ic = I[iconFor(route)];
      a.classList.remove('small'); a.classList.add('plink');
      a.textContent = '';
      const pi = document.createElement('span'); pi.className = 'pli'; pi.setAttribute('aria-hidden', 'true'); if (ic) pi.innerHTML = ic.svg;
      const tx = document.createElement('span'); tx.textContent = t.replace(/\s*›$/, '');
      const ar = document.createElement('span'); ar.className = 'pla'; ar.setAttribute('aria-hidden', 'true'); ar.textContent = '›';
      a.append(pi, tx, ar);
    });
  }
  const main = document.getElementById('main'); if (!main) return;
  let q = false;
  new MutationObserver(() => { if (q) return; q = true; requestAnimationFrame(() => { q = false; enhance(main); }); }).observe(main, { childList: true, subtree: true });
  enhance(main);
})();
