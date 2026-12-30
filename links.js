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
  /* TABS: every tab strip (.pv-tabs) is shown as big, clear buttons with a symbol for what's behind each one */
  const TAB = [[/defect/i, 'condition'], [/overview|summary/i, 'map'], [/activit|timeline|log/i, 'phone'], [/quote|deal|pipeline/i, 'answers'], [/contract|agreement|terms/i, 'terms'],
    [/invoice|balance|money|billing|cost|financ|£|value|p&l|cash/i, 'money'], [/document|cert|insurance|file/i, 'certs'], [/detail|contact|people|customer/i, 'contact'],
    [/hire history|history|utilis/i, 'year'], [/deliver|return|check|inspect/i, 'tick'], [/workshop|works|maint/i, 'workshop'], [/complian|due|calendar|expir/i, 'calendar'],
    [/guide|question|help/i, 'answers'], [/spec|photo|picture/i, 'capacity'], [/status/i, 'year'], [/map|yard|site/i, 'map'], [/sales|stock|export/i, 'export'], [/park/i, 'map'], [/email|mail/i, 'mail']];
  const tabIcon = (t) => { for (const [re, k] of TAB) if (re.test(t)) return k; return 'pin'; };
  const st2 = document.createElement('style');
  st2.textContent = '#main .pv-tabs{display:flex;gap:8px;flex-wrap:wrap;border-bottom:0!important;margin:4px 0 14px!important;padding:6px;background:#EEF3FB;border-radius:14px}'
    + '#main .pv-tabs button{display:inline-flex!important;align-items:center;gap:8px;background:#fff!important;border:1.5px solid #D5DEEC!important;border-radius:10px!important;padding:7px 14px 7px 7px!important;margin:0!important;font:700 14px inherit!important;color:#082956!important;cursor:pointer;box-shadow:0 1px 2px rgba(8,41,86,.06)}'
    + '#main .pv-tabs button:hover{border-color:#164698!important}'
    + '#main .pv-tabs button.on{background:#082956!important;border-color:#082956!important;color:#fff!important;box-shadow:inset 0 -3px 0 #F15C16,0 2px 6px rgba(8,41,86,.25)}'
    + '#main .pv-tabs .pti{width:26px;height:26px;border-radius:8px;background:#EEF3FB;display:inline-flex;align-items:center;justify-content:center;flex:none}'
    + '#main .pv-tabs button.on .pti{background:#fff}#main .pv-tabs .pti svg{width:20px;height:20px;display:block}';
  document.head.appendChild(st2);
  function tabs(root) {
    root.querySelectorAll('.pv-tabs button:not([data-pt])').forEach((b) => {
      b.dataset.pt = '1'; const I = window.PACK_ICONS || {}, ic = I[tabIcon(b.textContent || '')]; if (!ic) return;
      const s = document.createElement('span'); s.className = 'pti'; s.setAttribute('aria-hidden', 'true'); s.innerHTML = ic.svg; b.prepend(s);
    });
  }
  const main = document.getElementById('main'); if (!main) return;
  let q = false;
  new MutationObserver(() => { if (q) return; q = true; requestAnimationFrame(() => { q = false; enhance(main); tabs(main); }); }).observe(main, { childList: true, subtree: true });
  enhance(main); tabs(main);
})();
