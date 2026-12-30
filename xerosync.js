/* BRING IN FROM XERO – reads every customer in Xero and lines them up with the portal's customers:
   invoice email, phone, billing and trading address, VAT number, company number, website, payment terms, Xero account
   number and what they owe; plus the people on the Xero contact go into the customer's contacts.
   Blanks in the portal are filled straight away; where the portal already has something different, both are shown and
   you choose. Xero customers not in the portal can be linked to one, or added. Nothing is changed in Xero.
   Route: #/p-xerosync */
(function () {
  const X = window.CT; const { api, esc } = X;
  const $ = (id) => document.getElementById(id);
  const gbp = (n) => '£' + (+n || 0).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const K = (s) => String(s || '').toUpperCase().replace(/&|\bAND\b/g, ' ').replace(/\bT\/A\b.*$/, '').replace(/\(.*?\)/g, '').replace(/\b(LIMITED|LTD|PLC|LLP|UK|GROUP|THE|CO|COMPANY)\b/g, '').replace(/[^A-Z0-9]/g, '');
  const TERMS = (t) => { if (!t || !t.type) return ''; const d = +t.day || 0, th = (n) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
    return { DAYSAFTERBILLDATE: d + ' days from invoice date', DAYSAFTERBILLMONTH: d + ' days end of month', OFCURRENTMONTH: 'by the ' + th(d) + ' of the same month', OFFOLLOWINGMONTH: 'by the ' + th(d) + ' of the following month' }[t.type] || ''; };
  const norm = (s) => String(s || '').toLowerCase().replace(/[\s,.\n]+/g, ' ').trim();
  // portal field ← Xero value
  const FIELDS = [['invoice_email', 'Invoice email', (x) => x.email], ['phone', 'Phone', (x) => x.phone || x.mobile], ['address', 'Billing address', (x) => x.billing || x.street],
    ['trading_address', 'Trading / site address', (x) => (x.street && norm(x.street) !== norm(x.billing) ? x.street : '')], ['vat_no', 'VAT number', (x) => x.vat], ['company_no', 'Company number', (x) => x.company_no],
    ['website', 'Website', (x) => x.website], ['payment_terms', 'Payment terms', (x) => TERMS(x.terms)]];

  // the database hands back at most 1,000 rows a call – page through to get them all
  const all = (path) => X.apiAll(path);
  X.routes['p-xerosync'] = async function (el) {
    el.innerHTML = X.head('Bring in from Xero', 'Customer invoicing details and contacts from Xero into the portal') + '<div class="card"><div class="empty">Reading every contact in Xero – this takes a few seconds…</div></div>';
    let XC, CRM, PPL;
    try { [XC, CRM, PPL] = await Promise.all([X.invoices.call('contacts_all').then((r) => r.contacts || []), all('crm_customers?select=*&order=name'), all('crm_contacts?select=id,customer,name,email&order=id')]); }
    catch (e) { el.innerHTML = X.head('Bring in from Xero', '') + `<div class="card"><div class="hint">Could not read Xero: ${esc(e.message)}. Check Xero is connected on the Invoices page.</div></div>`; return; }
    XC = XC.filter((x) => x.customer || +x.outstanding);   // customers (or anyone who owes us) – not suppliers only
    const byId = new Map(CRM.filter((c) => c.xero_contact_id).map((c) => [c.xero_contact_id, c])), byKey = new Map(); CRM.forEach((c) => { const k = K(c.name); if (k && (!byKey.has(k) || c.lifecycle === 'Customer')) byKey.set(k, c); });
    // Xero often has the same customer twice (an old "Ltd" contact and the one in use) – match the one with the balance or the latest change, list the others as duplicates
    const pairs = [], loose = [], dups = [], grp = new Map();
    XC.forEach((x) => { const c = byId.get(x.id) || byKey.get(K(x.name)); if (!c) { loose.push(x); return; } if (!grp.has(c.name)) grp.set(c.name, { c, xs: [] }); grp.get(c.name).xs.push(x); });
    grp.forEach(({ c, xs }) => { xs.sort((a, b) => (c.xero_contact_id === b.id) - (c.xero_contact_id === a.id) || (+b.outstanding || 0) - (+a.outstanding || 0) || String(b.updated || '').localeCompare(String(a.updated || ''))); pairs.push({ x: xs[0], c, others: xs.slice(1) }); xs.slice(1).forEach((d) => dups.push({ d, c, main: xs[0] })); });
    // what changes for each matched customer
    pairs.forEach((p) => { p.fill = []; p.diff = [];
      FIELDS.forEach(([f, lab, get]) => { const v = String(get(p.x) || '').trim(); if (!v) return; const cur = String(p.c[f] || '').trim();
        if (!cur) p.fill.push({ f, lab, v }); else if (norm(cur) !== norm(v)) { if (norm(v).replace(/ /g, '').includes(norm(cur).replace(/ /g, ''))) p.fill.push({ f, lab: lab + ' (fuller in Xero)', v }); else p.diff.push({ f, lab, v, cur }); } });   // portal has only part of it (e.g. just the postcode) → take Xero's
      const have = new Set(PPL.filter((q) => K(q.customer) === K(p.c.name)).map((q) => String(q.email || '').toLowerCase()).filter(Boolean));
      const ppl = [];
      if (p.x.email && (p.x.first || p.x.last)) ppl.push({ name: (p.x.first + ' ' + p.x.last).trim(), email: p.x.email, role: 'Accounts / invoices' });
      (p.x.people || []).forEach((q) => { if (q.email || q.first) ppl.push({ name: (q.first + ' ' + q.last).trim() || q.email, email: q.email, role: q.invoices ? 'Accounts / invoices' : '' }); });
      p.people = ppl.filter((q, i) => q.email && !have.has(q.email.toLowerCase()) && ppl.findIndex((r) => r.email.toLowerCase() === q.email.toLowerCase()) === i); });
    const live = new Set((await api('contracts?select=customer&active=eq.true').catch(() => [])).map((c) => K(c.customer)));
    pairs.sort((a, b) => (live.has(K(b.c.name)) - live.has(K(a.c.name))) || (b.diff.length - a.diff.length) || a.c.name.localeCompare(b.c.name));
    const owed = XC.reduce((s, x) => s + (+x.outstanding || 0), 0), over = XC.reduce((s, x) => s + (+x.overdue || 0), 0);
    const recent = (x) => +x.outstanding || (x.updated && x.updated >= '2025-01-01');
    let SHOWALL = false;

    const draw = () => {
      const L2 = SHOWALL ? loose : loose.filter(recent);
      el.innerHTML = X.head('Bring in from Xero', 'Invoicing details and contacts for each customer, read from Xero. Nothing is changed in Xero.') +
        X.tiles([{ l: 'Xero customers', v: XC.length, s: pairs.length + ' matched' + (dups.length ? ' · ' + dups.length + ' duplicates in Xero' : '') }, { l: 'Details to fill in', v: pairs.reduce((s, p) => s + p.fill.length, 0), s: 'blank in the portal – filled in for you', c: 'g' },
          { l: 'Different in Xero', v: pairs.reduce((s, p) => s + p.diff.length, 0), s: 'you choose which to keep', c: 'o' }, { l: 'New contacts', v: pairs.reduce((s, p) => s + p.people.length, 0), s: 'people on the Xero contact' },
          { l: 'Owed to us in Xero', v: gbp(owed), s: gbp(over) + ' overdue', c: over ? 'r' : '' }]) +
        `<div class="card"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h3 style="margin:0">Matched customers (${pairs.length})</h3><div><button class="pri2" id="xs_go">Bring it in</button> <span id="xs_m" class="small"></span></div></div>
          <div class="hint">Blank fields are ticked to fill in. Where the portal has something different, it keeps the portal’s unless you tick <b>Use Xero</b>. Every matched customer also gets its Xero account number and balance.</div>
          <div class="box2" style="margin-top:8px"><table><thead><tr><th>Portal customer</th><th>Xero contact</th><th>Fill in</th><th>Different in Xero</th><th>New contacts</th><th class="n">Owes</th></tr></thead><tbody>
          ${pairs.map((p, i) => `<tr><td><a href="#/p-crm?c=${encodeURIComponent(K(p.c.name))}"><b>${esc(p.c.name)}</b></a>${live.has(K(p.c.name)) ? ' <span class="pill g">on hire</span>' : ''}<div class="small muted">${esc(p.c.lifecycle || '')}</div></td>
            <td class="small">${esc(p.x.name)}${p.x.account_no ? '<div class="muted">a/c ' + esc(p.x.account_no) + '</div>' : ''}${(p.others || []).length ? `<div style="color:#B45309">also in Xero as: ${p.others.map((o) => esc(o.name) + (+o.outstanding ? ' (' + gbp(o.outstanding) + ')' : '')).join(', ')} – a duplicate contact</div>` : ''}</td>
            <td class="small">${p.fill.map((f, j) => `<label style="display:flex;gap:5px;align-items:flex-start"><input type="checkbox" checked data-fill="${i}:${j}" style="width:auto;margin-top:3px"><span><b>${esc(f.lab)}:</b> ${esc(f.v).replace(/\n/g, ', ')}</span></label>`).join('') || '<span class="muted">–</span>'}</td>
            <td class="small">${p.diff.map((f, j) => `<div style="padding:3px 0;border-bottom:1px dashed #E3E7EE"><b>${esc(f.lab)}</b><div>Portal: ${esc(f.cur).replace(/\n/g, ', ')}</div><label style="display:flex;gap:5px;align-items:flex-start;color:#C2410C"><input type="checkbox" data-diff="${i}:${j}" style="width:auto;margin-top:3px"><span>Use Xero: ${esc(f.v).replace(/\n/g, ', ')}</span></label></div>`).join('') || '<span class="muted">–</span>'}</td>
            <td class="small">${p.people.map((q, j) => `<label style="display:flex;gap:5px;align-items:flex-start"><input type="checkbox" checked data-ppl="${i}:${j}" style="width:auto;margin-top:3px"><span>${esc(q.name)}<div class="muted">${esc(q.email)}${q.role ? ' · ' + esc(q.role) : ''}</div></span></label>`).join('') || '<span class="muted">–</span>'}</td>
            <td class="n small">${+p.x.outstanding ? gbp(p.x.outstanding) + (+p.x.overdue ? `<div style="color:#b3261e">${gbp(p.x.overdue)} overdue</div>` : '') : '–'}</td></tr>`).join('')}</tbody></table></div></div>
        <div class="card"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h3 style="margin:0">In Xero, not matched (${L2.length}${SHOWALL ? '' : ' with a balance or used since 2025'})</h3><button class="mini" id="xs_all">${SHOWALL ? 'Show only recent' : 'Show all ' + loose.length}</button></div>
          <div class="hint">Link one to the right portal customer (start typing the name), or add it as a new customer. Leave it blank to skip.</div>
          <datalist id="xs_names">${CRM.map((c) => `<option value="${esc(c.name)}">`).join('')}</datalist>
          <div class="box2" style="margin-top:8px"><table><thead><tr><th>Xero contact</th><th>Details</th><th class="n">Owes</th><th>Link to portal customer</th><th>Add as new</th></tr></thead><tbody>
          ${L2.map((x) => `<tr><td><b>${esc(x.name)}</b><div class="small muted">${x.updated ? 'last changed ' + esc(x.updated) : ''}</div></td><td class="small">${esc([x.email, x.phone, (x.billing || '').split('\n').slice(-2).join(', ')].filter(Boolean).join(' · '))}</td>
            <td class="n small">${+x.outstanding ? gbp(x.outstanding) : '–'}</td><td><input list="xs_names" data-link="${esc(x.id)}" placeholder="portal customer…" style="min-width:200px"></td><td><input type="checkbox" data-new="${esc(x.id)}" style="width:auto"></td></tr>`).join('') || '<tr><td colspan="5" class="muted">None.</td></tr>'}</tbody></table></div></div>`;
      $('xs_all').onclick = () => { SHOWALL = !SHOWALL; draw(); };
      $('xs_go').onclick = apply;
    };

    async function apply() {
      const m = $('xs_m'), btn = $('xs_go'); btn.disabled = true; m.textContent = 'Saving…'; let nC = 0, nF = 0, nP = 0, nN = 0;
      const now = new Date().toISOString(), base = (x) => ({ xero_contact_id: x.id, xero_account_no: x.account_no || null, xero_outstanding: x.outstanding ?? null, xero_overdue: x.overdue ?? null, xero_synced_at: now });
      try {
        const work = pairs.map((p, i) => ({ p, upd: Object.assign(base(p.x), Object.fromEntries([...p.fill.filter((f, j) => (el.querySelector(`[data-fill="${i}:${j}"]`) || {}).checked).map((f) => [f.f, f.v]),
          ...p.diff.filter((f, j) => (el.querySelector(`[data-diff="${i}:${j}"]`) || {}).checked).map((f) => [f.f, f.v])])), ppl: p.people.filter((q, j) => (el.querySelector(`[data-ppl="${i}:${j}"]`) || {}).checked) }));
        // linked by hand
        el.querySelectorAll('[data-link]').forEach((inp) => { const v = inp.value.trim(); if (!v) return; const c = CRM.find((y) => y.name === v), x = loose.find((y) => y.id === inp.dataset.link); if (!c || !x) return;
          const upd = base(x); FIELDS.forEach(([f, , get]) => { const val = String(get(x) || '').trim(); if (val && !String(c[f] || '').trim()) upd[f] = val; }); work.push({ p: { c, x }, upd, ppl: x.email ? [{ name: (x.first + ' ' + x.last).trim() || x.email, email: x.email, role: 'Accounts / invoices' }] : [] }); });
        for (let i = 0; i < work.length; i += 1) { const w = work[i]; nF += Object.keys(w.upd).length - 5;
          await api('crm_customers?name=eq.' + encodeURIComponent(w.p.c.name), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(w.upd) }); nC++;
          if (w.ppl.length) { await api('crm_contacts', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(w.ppl.map((q) => ({ customer: w.p.c.name, name: q.name, email: q.email, role: q.role || null, kind: null, source: 'Xero', info_source: 'Xero contact' }))) }); nP += w.ppl.length; }
          if (i % 10 === 0) m.textContent = 'Saving… ' + i + ' of ' + work.length; }
        // new customers
        const add = [...el.querySelectorAll('[data-new]:checked')].map((b) => loose.find((y) => y.id === b.dataset.new)).filter(Boolean);
        for (const x of add) { const row = Object.assign({ name: x.name, lifecycle: 'Customer', status: 'Active', source: 'Xero', email: x.email || null }, base(x)); FIELDS.forEach(([f, , get]) => { const v = String(get(x) || '').trim(); if (v) row[f] = v; });
          await api('crm_customers', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(row) }); nN++;
          if (x.email) { await api('crm_contacts', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ customer: x.name, name: (x.first + ' ' + x.last).trim() || x.email, email: x.email, role: 'Accounts / invoices', kind: null, source: 'Xero', info_source: 'Xero contact' }) }).catch(() => {}); nP++; } }
        m.innerHTML = `<span style="color:#15803D;font-weight:700">✓ Done – ${nC} customers updated (${nF} details), ${nP} contacts added${nN ? ', ' + nN + ' new customers' : ''}.</span>`;
        setTimeout(() => X.routes['p-xerosync'](el), 2500);
      } catch (e) { m.innerHTML = '<span style="color:#b3261e">Stopped: ' + esc(e.message) + ' (' + nC + ' saved before this)</span>'; btn.disabled = false; }
    }
    draw();
  };
})();
