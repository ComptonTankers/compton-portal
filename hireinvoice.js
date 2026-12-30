/* HIRE INVOICING – the month-end invoice run.
   Pick the period and the invoice date → every hire is charged in arrears on exact days (monthly rate for a full calendar month,
   otherwise days × weekly ÷ 7, weekly = monthly × 12 ÷ 52), downtime days from exchanges taken off, delivery / collection
   charges and off-hire charges added. Grouped one invoice per customer, per contract or per unit (set on the customer account).
   Check and edit, untick anything to hold, then Run: all created in Xero with the same date and emailed by Xero together.
   hire_billing records what has been charged so nothing is billed twice. */
(function () {
  const X = window.CT; if (!X || !X.routes) return;
  const { api, esc } = X;
  const $ = (id) => document.getElementById(id);
  const norm = (s) => String(s || '').toUpperCase().replace(/\s+/g, '');
  const ckey = (s) => norm(s).replace(/[^A-Z0-9]/g, '').replace(/(LIMITED|LTD|PLC|UK)$/g, '');
  const today = () => new Date().toISOString().slice(0, 10);
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const D = (s) => new Date(s + 'T12:00:00');
  const addDays = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); };
  const nDays = (a, b) => Math.round((D(b) - D(a)) / 864e5) + 1;
  const fd = (s) => (s ? D(String(s).slice(0, 10)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
  const r2 = (n) => Math.round((+n || 0) * 100) / 100;
  const g2 = (v) => (v < 0 ? '−' : '') + '£' + Math.abs(+v || 0).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const monthName = (s) => D(s).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const lastOfMonth = (s) => { const d = D(s); return iso(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)); };
  const firstOfMonth = (s) => s.slice(0, 8) + '01';
  const me = async () => { try { const s = await X.session(); return (s && s.user && s.user.email) || ''; } catch (e) { return ''; } };
  const post = (t, b) => api(t, { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(b) });
  const patch = (t, b) => api(t, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(b) });
  const xcall = (a, b) => (X.invoices && X.invoices.call ? X.invoices.call(a, b) : Promise.reject(new Error('Invoices module not loaded')));

  // due date from the customer's payment terms ("30 days end of month" → end of the invoice month + 30)
  function dueDate(inv, terms) {
    const t = String(terms || '30 days end of month').toLowerCase(), n = +(t.match(/(\d+)/) || [0, 30])[1];
    return /eom|end of (the )?month/.test(t) ? addDays(lastOfMonth(inv), n) : addDays(inv, n);
  }

  // =====================================================================================================
  // WORK OUT THE INVOICES FOR A PERIOD
  // =====================================================================================================
  async function prepare(P0, P1, invDate) {
    const [cons, billed, checks, ags, crm, assets, set] = await Promise.all([
      api('contracts?select=*&start_date=lte.' + P1 + '&order=customer.asc,unit.asc'), api('hire_billing?select=*'), api('hire_checks?select=*&charges_status=eq.To%20invoice&status=eq.Complete'),
      api('hire_agreements?select=id,ref,delivery_charge,collection_charge,customer'), X.apiAll('crm_customers?select=*').catch(() => []), api('assets?select=unit,reg,description'), api('xero_settings?select=*&id=eq.1').then((r) => r[0] || {}).catch(() => ({}))]);
    const acct = set.hire_account || set.sales_account || null, chAcct = set.charges_account || acct;
    const crmOf = (name) => crm.find((c) => ckey(c.name) === ckey(name)) || {};
    const descOf = (u) => { const a = assets.find((x) => norm(x.unit) === norm(u) || (x.reg && norm(x.reg) === norm(u))); return a && a.description ? a.description.split(/[.\n]/)[0].slice(0, 60) : ''; };
    const L = []; // every line, before grouping
    for (const c of cons) {
      if (!c.active && !c.end_date) continue;
      let from = c.start_date > P0 ? c.start_date : P0; const to = c.end_date && c.end_date < P1 ? c.end_date : P1;
      const done = billed.filter((b) => b.contract_id === c.id && b.kind === 'hire' && b.period_to).map((b) => b.period_to).sort().pop();
      if (done && done >= from) from = addDays(done, 1);
      const monthly = +c.monthly_rate || 0, weekly = monthly * 12 / 52, daily = weekly / 7, base = { contract_id: c.id, unit: c.unit, customer: c.customer, ref: c.external_ref || '' };
      if (from <= to) {
        const d = nDays(from, to), full = c.billing !== 'Weekly' && from === firstOfMonth(from) && to === lastOfMonth(from) && firstOfMonth(from) === firstOfMonth(to);
        L.push(Object.assign({}, base, { kind: 'hire', from, to, days: d, account: acct, warn: monthly ? '' : 'No hire rate on this contract',
          desc: `${c.unit}${descOf(c.unit) ? ' – ' + descOf(c.unit) : ''} – hire ${full ? monthName(from) : fd(from) + ' to ' + fd(to) + ' (' + d + ' day' + (d === 1 ? '' : 's') + ' at ' + g2(weekly) + ' a week)'}`,
          qty: 1, rate: r2(full ? monthly : daily * d) }));
      }
      if ((+c.free_days || 0) > 0 && c.start_date <= P1 && !billed.some((b) => b.contract_id === c.id && b.kind === 'downtime'))
        L.push(Object.assign({}, base, { kind: 'downtime', days: +c.free_days, account: acct, desc: `${c.unit} – ${c.free_days} day${+c.free_days === 1 ? '' : 's'} downtime not charged (unit exchange)`, qty: 1, rate: -r2(daily * c.free_days) }));
      const ag = c.external_ref && ags.find((a) => a.ref === c.external_ref);
      if (ag && c.source === 'hire agreement') {
        const sameRef = (k) => billed.some((b) => b.kind === k && cons.some((x) => x.id === b.contract_id && x.external_ref === c.external_ref)) || L.some((l) => l.kind === k && l.ref === c.external_ref);
        if (+ag.delivery_charge && c.start_date >= P0 && c.start_date <= P1 && !sameRef('delivery')) L.push(Object.assign({}, base, { kind: 'delivery', account: chAcct, desc: 'Delivery – ' + ag.ref, qty: 1, rate: +ag.delivery_charge }));
        if (+ag.collection_charge && c.end_date && c.end_date >= P0 && c.end_date <= P1 && !c.active && !sameRef('collection')) L.push(Object.assign({}, base, { kind: 'collection', account: chAcct, desc: 'Collection – ' + ag.ref, qty: 1, rate: +ag.collection_charge }));
      }
    }
    for (const h of checks.filter((h) => !h.check_date || h.check_date <= P1)) {
      const c = cons.find((x) => x.id === h.contract_id) || {};
      for (const x of h.charges || []) L.push({ kind: 'charges', hire_check_id: h.id, contract_id: h.contract_id, unit: h.unit, customer: h.customer || c.customer, ref: c.external_ref || '', account: chAcct,
        desc: `${h.unit} – ${x.item}${x.basis ? ' (' + x.basis + ')' : ''} – off-hire check ${h.ref}`, qty: +x.qty || 1, rate: +x.rate || 0, warn: x.rate == null ? 'No price' : '' });
    }
    // group by the customer's setting
    const G = new Map();
    for (const l of L) {
      const cr = crmOf(l.customer), mode = cr.hire_invoice_grouping || 'customer', k = ckey(l.customer) + (mode === 'contract' ? '|' + (l.ref || 'c' + l.contract_id) : mode === 'unit' ? '|' + norm(l.unit) : '');
      if (!G.has(k)) G.set(k, { key: k, customer: cr.name || l.customer, email: cr.invoice_email || cr.email || '', terms: cr.payment_terms || '30 days end of month', grouping: mode, po: cr.po_number || '', include: true, lines: [], refs: [] });
      const g = G.get(k); g.lines.push(l); if (l.ref && !g.refs.includes(l.ref)) g.refs.push(l.ref);
    }
    const out = [...G.values()].map((g) => { const KO = { hire: 1, downtime: 2, delivery: 3, collection: 4, charges: 5 }; g.lines.sort((a, b) => String(a.unit).localeCompare(String(b.unit)) || KO[a.kind] - KO[b.kind]);
      g.reference = [g.po ? 'PO ' + g.po : '', 'Hire ' + (firstOfMonth(P0) === P0 && lastOfMonth(P0) === P1 ? monthName(P0) : fd(P0) + ' – ' + fd(P1)), g.grouping !== 'customer' ? g.refs.join(', ') : ''].filter(Boolean).join(' · ');
      g.due = dueDate(invDate, g.terms); return g; }).sort((a, b) => a.customer.localeCompare(b.customer));
    return { invoices: out, account: acct };
  }
  const net = (g) => r2(g.lines.reduce((t, l) => t + (+l.qty || 0) * (+l.rate || 0), 0));

  // =====================================================================================================
  // THE PAGE
  // =====================================================================================================
  let RUN = null;
  X.routes['p-hireinvoicing'] = async function (el) {
    const prm = new URLSearchParams(location.hash.split('?')[1] || '');
    el.innerHTML = X.head('Hire invoicing', '') + '<div class="empty">Loading…</div>';
    try { if (prm.get('r')) { RUN = (await api('hire_invoice_runs?select=*&id=eq.' + +prm.get('r')))[0]; return runPage(el); } } catch (e) { /* fall through */ }
    let runs = [], st = {};
    try { runs = await api('hire_invoice_runs?select=id,ref,period_from,period_to,invoice_date,status,data,sent_at,created_at&order=id.desc'); } catch (e) { el.innerHTML = X.head('Hire invoicing', '') + `<div class="card"><div class="hint">Could not load: ${esc(e.message)}</div></div>`; return; }
    if (X.invoices) st = await X.invoices.status().catch(() => ({}));
    const t = today(), d = D(t), defMonth = d.getDate() >= 20 ? firstOfMonth(t) : iso(new Date(d.getFullYear(), d.getMonth() - 1, 1, 12));
    el.innerHTML = X.head('Hire invoicing', 'Month-end invoice run: hire charged in arrears on exact days, plus off-hire charges. All created in Xero with the same date and emailed together.') +
      (st.connected ? '' : `<div class="card" style="border-left:4px solid #B45309"><b>Xero isn’t connected yet.</b> You can prepare and check a run now; the Run button works once Xero is connected on the <a href="#/p-invoices">Invoices</a> page.</div>`) +
      `<div class="card"><h3>New invoice run</h3><div class="form" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));align-items:end">
        <div><label>Month</label><input id="ir_m" type="month" value="${defMonth.slice(0, 7)}"></div><div><label>Period from</label><input id="ir_f" type="date" value="${defMonth}"></div>
        <div><label>Period to</label><input id="ir_t" type="date" value="${lastOfMonth(defMonth)}"></div><div><label>Invoice date</label><input id="ir_d" type="date" value="${lastOfMonth(defMonth)}"></div>
        <div><button class="pri2" id="ir_go">Prepare the invoices</button></div></div><div id="ir_m2" class="small muted" style="margin-top:6px"></div>
        <div class="hint" style="margin-top:8px">While hire is still invoiced from MCS, prepare runs here to check them against MCS, but don’t press Run – or customers get two invoices.</div></div>
      <div class="card"><h3>Invoice runs</h3><div class="box2"><table><thead><tr><th>Run</th><th>Period</th><th>Invoice date</th><th class="n">Invoices</th><th class="n">Net</th><th>Status</th></tr></thead><tbody>
      ${runs.map((r) => { const inc = (r.data || []).filter((g) => g.include); return `<tr style="cursor:pointer" data-r="${r.id}"><td><b>${esc(r.ref)}</b></td><td>${fd(r.period_from)} – ${fd(r.period_to)}</td><td>${fd(r.invoice_date)}</td><td class="n">${inc.length}</td><td class="n">${g2(inc.reduce((t, g) => t + net(g), 0))}</td><td><span class="pill ${r.status === 'Sent' ? 'g' : 'a'}">${esc(r.status)}</span></td></tr>`; }).join('') || '<tr><td colspan="6" class="empty">No runs yet.</td></tr>'}</tbody></table></div></div>`;
    $('ir_m').onchange = () => { const f = $('ir_m').value + '-01'; $('ir_f').value = f; $('ir_t').value = lastOfMonth(f); $('ir_d').value = lastOfMonth(f); };
    el.querySelectorAll('[data-r]').forEach((r) => (r.onclick = () => (location.hash = '#/p-hireinvoicing?r=' + r.dataset.r)));
    $('ir_go').onclick = async () => {
      const P0 = $('ir_f').value, P1 = $('ir_t').value, inv = $('ir_d').value; if (!P0 || !P1 || P1 < P0 || !inv) { $('ir_m2').textContent = 'Check the dates.'; return; }
      $('ir_m2').textContent = 'Working out the invoices…';
      try { const p = await prepare(P0, P1, inv); const [r] = await post('hire_invoice_runs', { period_from: P0, period_to: P1, invoice_date: inv, data: p.invoices, created_by: await me() }); location.hash = '#/p-hireinvoicing?r=' + r.id; }
      catch (e) { $('ir_m2').textContent = 'Could not prepare: ' + e.message; }
    };
  };

  async function runPage(el) {
    const R = RUN; if (!R) { el.innerHTML = X.head('Run not found', '') + '<div class="card"><a href="#/p-hireinvoicing">← Hire invoicing</a></div>'; return; }
    const st = X.invoices ? await X.invoices.status().catch(() => ({})) : {}, sent = R.status === 'Sent', G = R.data || [];
    const inc = G.filter((g) => g.include), tot = inc.reduce((t, g) => t + net(g), 0), done = G.filter((g) => g.sent), noMail = inc.filter((g) => !g.email && !g.sent);
    el.innerHTML = `<div style="margin-bottom:4px"><a href="#/p-hireinvoicing" class="mini" style="text-decoration:none">← Hire invoicing</a></div>` +
      X.head('Invoice run ' + esc(R.ref), `Hire ${fd(R.period_from)} – ${fd(R.period_to)} · invoice date ${fd(R.invoice_date)} · <span class="pill ${sent ? 'g' : 'a'}">${esc(R.status)}</span>`) +
      X.tiles([{ l: 'Invoices', v: inc.length, s: (G.length - inc.length) + ' held back' }, { l: 'Net', v: g2(tot), s: 'VAT ' + g2(tot * 0.2) }, { l: 'Total', v: g2(tot * 1.2), s: 'inc VAT' },
        { l: 'Sent', v: done.length + ' of ' + inc.length, s: noMail.length ? noMail.length + ' with no invoice email' : 'all have an email', c: noMail.length ? 'a' : '' }]) +
      `<div class="card" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">${sent ? '' : `<label class="small">Invoice date <input id="rp_d" type="date" value="${esc(R.invoice_date)}" style="width:auto"></label><button class="mini" id="rp_re">Recalculate</button><button class="mini pri2" id="rp_save">Save changes</button>
        <button class="pri2" id="rp_run" style="background:#16A34A;border-color:#16A34A" ${st.connected ? '' : 'disabled title="Connect Xero first"'}>Run – create in Xero and email ${inc.length - done.length}</button>`}
        <button class="mini" id="rp_csv">Download as CSV</button>${sent ? '' : '<button class="mini" id="rp_del" style="margin-left:auto">Delete this run</button>'}<span id="rp_m" class="small muted"></span></div>
      ${st.connected ? '' : '<div class="hint" style="margin-bottom:10px">Xero isn’t connected, so the Run button is off. Everything else works.</div>'}
      <div id="rp_list"></div>`;
    const m = (t) => { $('rp_m').textContent = t; };
    const draw = () => {
      $('rp_list').innerHTML = G.map((g, i) => `<div class="card" style="${g.include ? '' : 'opacity:.55'}"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
        ${sent || g.sent ? '' : `<input type="checkbox" data-inc="${i}" ${g.include ? 'checked' : ''} style="width:auto">`}<b style="font-size:15px">${esc(g.customer)}</b>
        <span class="small muted">${g.grouping === 'customer' ? 'one invoice for the customer' : g.grouping === 'contract' ? 'per contract ' + esc(g.refs.join(', ')) : 'per unit'} · ${esc(g.terms)} · due ${fd(g.due)}</span>
        <span style="margin-left:auto"><b>${g2(net(g))}</b> <span class="small muted">+ VAT</span></span>
        ${g.sent ? `<span class="pill g">Sent ${esc(g.sent.number || '')}</span>` : g.error ? `<span class="pill r" title="${esc(g.error)}">Failed – ${esc(g.error.slice(0, 60))}</span>` : ''}</div>
        <div class="form" style="grid-template-columns:1.2fr 2fr;gap:6px;margin:6px 0"><input data-g="${i}" data-k="email" value="${esc(g.email || '')}" placeholder="Invoice email – none set on the account" ${sent || g.sent ? 'disabled' : ''} style="${g.email ? '' : 'border-color:#B45309'}"><input data-g="${i}" data-k="reference" value="${esc(g.reference || '')}" ${sent || g.sent ? 'disabled' : ''}></div>
        <table style="width:100%"><tbody>${g.lines.map((l, j) => `<tr><td><input data-l="${i}.${j}" data-k="desc" value="${esc(l.desc)}" style="width:100%" ${sent || g.sent ? 'disabled' : ''}>${l.warn ? `<div class="small" style="color:#B45309">${esc(l.warn)}</div>` : ''}</td>
          <td class="n" style="width:70px"><input data-l="${i}.${j}" data-k="qty" type="number" step="0.01" value="${l.qty}" style="width:60px" ${sent || g.sent ? 'disabled' : ''}></td><td class="n" style="width:110px"><input data-l="${i}.${j}" data-k="rate" type="number" step="0.01" value="${l.rate}" style="width:100px" ${sent || g.sent ? 'disabled' : ''}></td>
          <td class="n" style="width:100px"><b>${g2((+l.qty || 0) * (+l.rate || 0))}</b></td><td style="width:20px">${sent || g.sent ? '' : `<a href="#" data-rl="${i}.${j}" title="Leave this line off">✕</a>`}</td></tr>`).join('')}</tbody></table></div>`).join('') || '<div class="card"><div class="hint">Nothing to invoice for this period.</div></div>';
      $('rp_list').querySelectorAll('[data-inc]').forEach((x) => (x.onchange = () => { G[+x.dataset.inc].include = x.checked; runPage(el); }));
      $('rp_list').querySelectorAll('[data-g]').forEach((x) => (x.onchange = () => { G[+x.dataset.g][x.dataset.k] = x.value.trim(); }));
      $('rp_list').querySelectorAll('[data-l]').forEach((x) => (x.onchange = () => { const [i, j] = x.dataset.l.split('.').map(Number), l = G[i].lines[j]; l[x.dataset.k] = x.dataset.k === 'desc' ? x.value : +x.value || 0; draw(); }));
      $('rp_list').querySelectorAll('[data-rl]').forEach((x) => (x.onclick = (e) => { e.preventDefault(); const [i, j] = x.dataset.rl.split('.').map(Number); G[i].lines.splice(j, 1); if (!G[i].lines.length) G.splice(i, 1); runPage(el); }));
    };
    draw();
    const saveRun = async (extra) => { await patch('hire_invoice_runs?id=eq.' + R.id, Object.assign({ data: G, invoice_date: $('rp_d') ? $('rp_d').value : R.invoice_date }, extra || {})); if ($('rp_d')) R.invoice_date = $('rp_d').value; };
    $('rp_csv').onclick = () => { const rows = [['Customer', 'Email', 'Reference', 'Invoice date', 'Due date', 'Description', 'Qty', 'Unit price', 'Net', 'Account']];
      G.filter((g) => g.include).forEach((g) => g.lines.forEach((l) => rows.push([g.customer, g.email, g.reference, R.invoice_date, g.due, l.desc, l.qty, l.rate, r2(l.qty * l.rate), l.account || ''])));
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map((r) => r.map((v) => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('\r\n')], { type: 'text/csv' })); a.download = 'Hire invoice run ' + R.ref + '.csv'; a.click(); };
    if (sent) return;
    $('rp_save').onclick = async () => { try { await saveRun(); m('Saved ✓'); } catch (e) { m('Could not save: ' + e.message); } };
    $('rp_del').onclick = async () => { if (G.some((g) => g.sent)) { m('Some invoices are already in Xero – this run can’t be deleted.'); return; } if (!confirm('Delete run ' + R.ref + '?')) return; await api('hire_invoice_runs?id=eq.' + R.id, { method: 'DELETE' }); location.hash = '#/p-hireinvoicing'; };
    $('rp_d').onchange = () => { G.forEach((g) => { if (!g.sent) g.due = dueDate($('rp_d').value, g.terms); }); draw(); };
    $('rp_re').onclick = async () => { if (G.some((g) => g.sent)) { m('Some invoices are already sent – recalculating would lose track of them.'); return; } if (!confirm('Work the invoices out again? Changes you’ve made here are lost.')) return;
      m('Working…'); const p = await prepare(R.period_from, R.period_to, $('rp_d').value); R.data = p.invoices; await patch('hire_invoice_runs?id=eq.' + R.id, { data: R.data, invoice_date: $('rp_d').value }); R.invoice_date = $('rp_d').value; runPage(el); };
    $('rp_run').onclick = async () => {
      const todo = G.filter((g) => g.include && !g.sent);
      if (!todo.length) { m('Nothing left to send.'); return; }
      const bad = todo.filter((g) => g.lines.some((l) => l.warn));
      if (!confirm(`Create ${todo.length} invoice${todo.length === 1 ? '' : 's'} in Xero dated ${fd($('rp_d').value)} and have Xero email them now?` + (bad.length ? `\n\n${bad.length} still ${bad.length === 1 ? 'has' : 'have'} a warning (no rate / no price).` : '') + (todo.some((g) => !g.email) ? '\n\nInvoices with no email are created in Xero but not emailed.' : ''))) return;
      await saveRun({ status: 'Sending' }); $('rp_run').disabled = true; const who = await me();
      let n = 0;
      for (const g of todo) {
        n++; m(`Sending ${n} of ${todo.length} – ${g.customer}…`); g.error = null;
        try {
          const lines = g.lines.map((l) => ({ desc: l.desc, qty: +l.qty || 0, rate: +l.rate || 0, account: l.account || undefined })), nt = net(g);
          const [row] = await post('invoices', { kind: 'hire', customer: g.customer, contact_email: g.email || null, reference: g.reference || null, issue_date: R.invoice_date, due_date: g.due, lines, net: nt, vat: r2(nt * 0.2), total: r2(nt * 1.2),
            period_from: R.period_from, period_to: R.period_to, run_id: R.id, created_by: who || null });
          let inv; try { inv = (await xcall('create', { id: row.id, draft: false })).invoice; } catch (e) { await api('invoices?id=eq.' + row.id, { method: 'DELETE' }).catch(() => {}); throw e; }
          if (g.email) await xcall('email', { id: row.id });
          for (const l of g.lines) await post('hire_billing', { run_id: R.id, invoice_id: row.id, kind: l.kind, contract_id: l.contract_id || null, hire_check_id: l.hire_check_id || null, unit: l.unit, customer: g.customer, period_from: l.from || null, period_to: l.to || null, days: l.days || null, amount: r2((+l.qty || 0) * (+l.rate || 0)) });
          for (const id of [...new Set(g.lines.filter((l) => l.hire_check_id).map((l) => l.hire_check_id))]) await patch('hire_checks?id=eq.' + id, { charges_status: 'Invoiced' });
          g.sent = { invoice_id: row.id, number: (inv && inv.number) || '', emailed: !!g.email, at: new Date().toISOString() };
        } catch (e) { g.error = e.message; }
        await saveRun();
      }
      const left = G.filter((g) => g.include && !g.sent).length;
      await saveRun(left ? { status: 'Draft' } : { status: 'Sent', sent_at: new Date().toISOString() }); R.status = left ? 'Draft' : 'Sent';
      runPage(el); setTimeout(() => m(left ? left + ' failed – see the red notes, fix and press Run again (sent ones are skipped).' : 'All sent ✓'), 50);
    };
  }
})();
