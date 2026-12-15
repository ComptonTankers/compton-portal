/* FLEET REPORTS – one page in place of "Fleet performance" and "Asset summary".
   Built from the contracts (every hire, live and finished, back to the first MCS contract), so any period can be reported:
   revenue earned (exact days: monthly rate for a full month, otherwise days × weekly ÷ 7), utilisation (on-hire unit-days ÷
   fleet unit-days), by category, customer and unit, with costs from the workshop and depreciation (8.33% a year) for profit.
   Invoiced figures (MCS invoice history, portal invoice runs) sit beside the earned figures. The old asset summary is a tab. */
(function () {
  const X = window.CT; if (!X || !X.routes) return;
  const { api, esc } = X;
  const $ = (id) => document.getElementById(id);
  const norm = (s) => String(s || '').toUpperCase().replace(/\s+/g, '');
  const D = (s) => new Date(s + 'T12:00:00');
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const today = () => iso(new Date());
  const addDays = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); };
  const nDays = (a, b) => Math.round((D(b) - D(a)) / 864e5) + 1;
  const eom = (s) => { const d = D(s); return iso(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)); };
  const som = (s) => s.slice(0, 8) + '01';
  const addM = (s, n) => { const d = D(som(s)); return iso(new Date(d.getFullYear(), d.getMonth() + n, 1, 12)); };
  const fd = (s) => (s ? D(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
  const mlab = (s) => D(s).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
  const g0 = (v) => (v < 0 ? '−' : '') + '£' + Math.round(Math.abs(+v || 0)).toLocaleString('en-GB');
  const pc = (v) => (v == null || isNaN(v) ? '–' : Math.round(v * 100) + '%');
  const DEP = 0.0833;

  // ---------------- periods ----------------
  function fyStart(s) { const d = D(s); return (d.getMonth() >= 4 ? d.getFullYear() : d.getFullYear() - 1) + '-05-01'; }
  function presets() {
    const t = today(), m0 = som(t), q0 = (() => { const d = D(t), fy = D(fyStart(t)); const k = Math.floor(((d.getFullYear() - fy.getFullYear()) * 12 + d.getMonth() - fy.getMonth()) / 3); return addM(fyStart(t), k * 3); })();
    return [['tm', 'This month', m0, t], ['lm', 'Last month', addM(m0, -1), addDays(m0, -1)], ['tq', 'This quarter', q0, t], ['lq', 'Last quarter', addM(q0, -3), addDays(q0, -1)],
      ['fy', 'This financial year', fyStart(t), t], ['lfy', 'Last financial year', addM(fyStart(t), -12), addDays(fyStart(t), -1)], ['l12', 'Last 12 months', addM(m0, -12), addDays(m0, -1)], ['c', 'Custom…', null, null]];
  }
  let P = { k: 'lm', from: null, to: null }, TAB = 'sum';

  // ---------------- the model ----------------
  let M = null;
  async function load() {
    const FR = X.fleetReg; if (FR) await FR.load();
    const [cons, lines, costs, fin] = await Promise.all([api('contracts?select=id,unit,customer,start_date,end_date,rolling,active,monthly_rate,external_ref&order=start_date.asc'),
      api('hire_invoice_lines?select=source,invoice_no,invoice_date,customer,unit,kind,period_from,period_to,net').catch(() => []), api('asset_costs?select=asset_id,unit,cost_date,net').catch(() => []),
      X.assetData ? X.assetData().catch(() => ({ rows: [] })) : { rows: [] }]);
    const units = FR ? FR.units() : [], forHire = units.filter((u) => !FR.forHire || FR.forHire(u));
    const unitOf = (name) => units.find((u) => norm(u.unit) === norm(name) || (u.reg && norm(u.reg) === norm(name)));
    const catOf = (u) => { if (!u || !FR) return 'Not on the fleet register'; const s = FR.sub(u.subgroup_id); return (s && s.name) || FR.cat(u.category_id).name || 'No category'; };
    M = { cons: cons.filter((c) => c.start_date), lines, costs, fin: fin.rows || [], units, forHire, unitOf, catOf };
  }
  // what one contract earned inside [a,b]: whole calendar months at the monthly rate, part months on days
  function earned(c, a, b) {
    if (!c.active && !c.end_date) return { days: 0, rev: 0 };
    const s = c.start_date > a ? c.start_date : a, e0 = c.end_date && (!c.active || !c.rolling || c.end_date <= today()) ? c.end_date : today(), e = e0 < b ? e0 : b;
    if (s > e) return { days: 0, rev: 0 };
    const mr = +c.monthly_rate || 0, daily = mr * 12 / 52 / 7; let rev = 0, m = som(s);
    while (m <= e) { const ms = m > s ? m : s, me = eom(m) < e ? eom(m) : e; rev += ms === m && me === eom(m) ? mr : daily * nDays(ms, me); m = addM(m, 1); }
    return { days: nDays(s, e), rev };
  }
  // an invoice line counts in a period in proportion to the days of its billing period that fall inside it
  function invShare(l, a, b) {
    const f = l.period_from, t = l.period_to;
    if (!f || !t) { const d = l.invoice_date; return d && d >= a && d <= b ? +l.net || 0 : 0; }
    const s = f > a ? f : a, e = t < b ? t : b; if (s > e) return 0; return (+l.net || 0) * nDays(s, e) / nDays(f, t);
  }
  function crunch(a, b) {
    const days = nDays(a, b), byU = new Map(), byC = new Map(), byK = new Map();
    const U = (k, u) => { if (!byU.has(k)) byU.set(k, { unit: u ? u.unit : k, u, cat: M.catOf(u), days: 0, rev: 0, inv: 0, cost: 0, dep: 0, cust: new Set() }); return byU.get(k); };
    for (const c of M.cons) { const r = earned(c, a, b); if (!r.days) continue; const u = M.unitOf(c.unit), x = U(u ? 'a' + u.id : norm(c.unit), u);
      x.days += r.days; x.rev += r.rev; x.cust.add(c.customer);
      const cu = byC.get(c.customer) || { name: c.customer, rev: 0, days: 0, units: new Set() }; cu.rev += r.rev; cu.days += r.days; cu.units.add(x.unit); byC.set(c.customer, cu); }
    for (const l of M.lines) { if (!l.unit) continue; const share = invShare(l, a, b); if (!share) continue; const u = M.unitOf(l.unit); U(u ? 'a' + u.id : norm(l.unit), u).inv += share; }
    for (const c of M.costs) { if (!c.cost_date || c.cost_date < a || c.cost_date > b) continue; const u = M.units.find((x) => x.id === c.asset_id) || M.unitOf(c.unit); U(u ? 'a' + u.id : norm(c.unit), u).cost += +c.net || 0; }
    for (const u of M.forHire) { const x = U('a' + u.id, u), f = M.fin.find((r) => norm(r.unit) === norm(u.unit)); if (f && f.cost) x.dep = f.cost * DEP * days / 365; }
    const rows = [...byU.values()];
    for (const x of rows) { const k = byK.get(x.cat) || { name: x.cat, units: 0, days: 0, rev: 0, inv: 0, cost: 0, dep: 0 }; if (x.u && M.forHire.includes(x.u)) k.units++; k.days += x.days; k.rev += x.rev; k.inv += x.inv; k.cost += x.cost; k.dep += x.dep; byK.set(x.cat, k); }
    const fleetDays = M.forHire.length * days, onDays = rows.filter((x) => x.u && M.forHire.includes(x.u)).reduce((t, x) => t + Math.min(x.days, days), 0);
    const rev = rows.reduce((t, x) => t + x.rev, 0), inv = rows.reduce((t, x) => t + x.inv, 0), cost = rows.reduce((t, x) => t + x.cost, 0), dep = rows.reduce((t, x) => t + x.dep, 0);
    return { a, b, days, rows, cust: [...byC.values()].sort((p, q) => q.rev - p.rev), cats: [...byK.values()].sort((p, q) => q.rev - p.rev), rev, inv, cost, dep, util: fleetDays ? onDays / fleetDays : null, avgOn: onDays / days,
      wkRate: onDays ? rev / onDays * 7 : null, customers: byC.size };
  }

  // ---------------- the page ----------------
  X.routes['p-fleetreports'] = async function (el) {
    el.innerHTML = X.head('Fleet reports', '') + '<div class="empty">Loading…</div>';
    try { await load(); } catch (e) { el.innerHTML = X.head('Fleet reports', '') + `<div class="card"><div class="hint">Could not load: ${esc(e.message)}</div></div>`; return; }
    draw(el);
  };
  function range() { const p = presets().find((x) => x[0] === P.k) || presets()[1]; return P.k === 'c' ? [P.from || addM(som(today()), -1), P.to || today()] : [p[2], p[3]]; }
  function draw(el) {
    const [a, b] = range(), len = nDays(a, b), whole = a === som(a) && b === eom(b), nm = whole ? Math.round((D(b) - D(a)) / (30.44 * 864e5)) + 1 : 0,
      pa = whole ? addM(a, -nm) : addDays(a, -len), pb = addDays(a, -1), R = crunch(a, b), Q = crunch(pa, pb);
    const vs = (cur, base, inv) => { if (!base) return ''; const d = (cur - base) / Math.abs(base); return ` <span style="color:${(d >= 0) !== !!inv ? '#15803D' : '#B91C1C'};font-size:12px">${d >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(d * 100))}%</span>`; };
    const profit = R.rev - R.cost - R.dep;
    el.innerHTML = X.head('Fleet reports', 'Revenue, utilisation and profit for any period – by category, customer and unit. Worked out from every hire on record; invoiced figures shown beside them.') +
      `<div class="card" style="display:flex;gap:8px;flex-wrap:wrap;align-items:end"><label class="small">Period <select id="fr_p">${presets().map(([k, t]) => `<option value="${k}" ${k === P.k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        ${P.k === 'c' ? `<label class="small">From <input id="fr_a" type="date" value="${a}"></label><label class="small">To <input id="fr_b" type="date" value="${b}"></label><button class="mini" id="fr_go">Show</button>` : ''}
        <span class="small muted">${fd(a)} – ${fd(b)} (${len} days) · compared with ${fd(pa)} – ${fd(pb)}</span></div>` +
      X.tiles([{ l: 'Hire revenue', v: g0(R.rev) + vs(R.rev, Q.rev), s: R.inv ? 'invoiced ' + g0(R.inv) + ' (MCS / portal)' : 'earned on the contracts' },
        { l: 'Utilisation', v: pc(R.util) + vs(R.util, Q.util), s: Math.round(R.avgOn) + ' of ' + M.forHire.length + ' units on hire on average' },
        { l: 'Average rate', v: R.wkRate ? g0(R.wkRate) + '/wk' : '–', s: 'per unit on hire' }, { l: 'Customers', v: R.customers, s: 'with a unit on hire' },
        { l: 'Workshop costs', v: g0(R.cost), s: 'logged against units' }, { l: 'Profit after depreciation', v: g0(profit) + vs(profit, Q.rev - Q.cost - Q.dep), s: 'revenue − costs − ' + g0(R.dep) + ' depreciation', c: profit >= 0 ? 'g' : 'r' }]) +
      `<div id="fr_tabs"></div>`;
    $('fr_p').onchange = () => { P.k = $('fr_p').value; draw(el); };
    if ($('fr_go')) $('fr_go').onclick = () => { P.from = $('fr_a').value; P.to = $('fr_b').value; draw(el); };
    const defs = [{ id: 'sum', label: 'Trend' }, { id: 'cat', label: 'By category' }, { id: 'cust', label: 'By customer' }, { id: 'unit', label: 'By unit' }, { id: 'idle', label: 'Idle units' }, { id: 'inv', label: 'Invoice history' }, { id: 'assets', label: 'Asset value & HP' }];
    const R2 = { sum: trend, cat: (p) => catTab(p, R, Q), cust: (p) => custTab(p, R), unit: (p) => unitTab(p, R), idle: (p) => idleTab(p, R), inv: invTab, assets: (p) => { if (X.pv && X.pv.embed && X.routes['p-assets']) X.pv.embed(p, X.routes['p-assets']); } };
    const box = $('fr_tabs'); box.innerHTML = `<div class="pv-tabs">${defs.map((d) => `<button data-t="${d.id}" class="${d.id === TAB ? 'on' : ''}">${d.label}</button>`).join('')}</div><div class="pv-pane" id="fr_pane"></div>`;
    box.querySelectorAll('[data-t]').forEach((x) => (x.onclick = () => { TAB = x.dataset.t; draw(el); }));
    R2[TAB]($('fr_pane'));
  }
  const tbl = (head, rows, empty) => `<div class="box2"><table><thead><tr>${head.map((h) => `<th class="${/^[£#%]|days|units|rate|share|util/i.test(h) ? 'n' : ''}">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${head.length}" class="empty">${empty || 'Nothing in this period.'}</td></tr>`}</tbody></table></div>`;

  function trend(p) {
    const end = som(today()), ms = []; for (let i = 23; i >= 0; i--) ms.push(addM(end, -i));
    const pts = ms.map((m) => { const r = crunch(m, m === end ? today() : eom(m)); return { m, rev: r.rev, inv: r.inv, util: r.util }; });
    p.innerHTML = `<div class="card" style="margin:0"><h3>Hire revenue and utilisation – last 24 months</h3><div class="hint">Bars: revenue earned on the contracts. Line: utilisation. This month so far.</div><div id="fr_c1"></div></div>
      <div class="card" style="margin-top:12px"><h3>Month by month</h3>${tbl(['Month', '£ earned', '£ invoiced', 'Utilisation'], pts.slice().reverse().map((x) => `<tr><td>${D(x.m).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</td><td class="n">${g0(x.rev)}</td><td class="n">${x.inv ? g0(x.inv) : '<span class="muted">–</span>'}</td><td class="n">${pc(x.util)}</td></tr>`))}</div>`;
    if (X.pv && X.pv.barChart && window.d3) X.pv.barChart($('fr_c1'), { labels: pts.map((x) => mlab(x.m)), h: 260, series: [{ color: (X.pv.K0 && X.pv.K0.blue) || '#164698', vals: pts.map((x) => Math.round(x.rev)) }],
      tip: (i) => `<b>${mlab(pts[i].m)}</b><br>Earned ${g0(pts[i].rev)}${pts[i].inv ? '<br>Invoiced ' + g0(pts[i].inv) : ''}<br>Utilisation ${pc(pts[i].util)}` });
    if (X.pv && X.pv.lineChart && window.d3) { const d = document.createElement('div'); $('fr_c1').appendChild(d); X.pv.lineChart(d, { labels: pts.map((x) => mlab(x.m)), h: 160, fmt: (v) => Math.round(v * 100) + '%', series: [{ color: '#F15C16', vals: pts.map((x) => x.util) }], tip: (i) => mlab(pts[i].m) + ': ' + pc(pts[i].util) }); }
  }
  function catTab(p, R, Q) {
    p.innerHTML = `<div class="card" style="margin:0">${tbl(['Category', 'Units', 'Days on hire', 'Utilisation', '£ earned', 'vs last period', '£ avg rate/wk', '£ costs', '£ depreciation', '£ profit'],
      R.cats.map((k) => { const q = Q.cats.find((x) => x.name === k.name), u = k.units ? Math.min(1, k.days / (k.units * R.days)) : null;
        return `<tr><td><b>${esc(k.name)}</b></td><td class="n">${k.units}</td><td class="n">${k.days.toLocaleString('en-GB')}</td><td class="n">${pc(u)}</td><td class="n">${g0(k.rev)}</td><td class="n">${q && q.rev ? (k.rev >= q.rev ? '▲ ' : '▼ ') + g0(k.rev - q.rev) : ''}</td><td class="n">${k.days ? g0(k.rev / k.days * 7) : '–'}</td><td class="n">${g0(k.cost)}</td><td class="n">${g0(k.dep)}</td><td class="n"><b>${g0(k.rev - k.cost - k.dep)}</b></td></tr>`; }))}</div>`;
  }
  function custTab(p, R) {
    p.innerHTML = `<div class="card" style="margin:0">${tbl(['Customer', 'Units', 'Days on hire', '£ earned', 'Share', '£ avg rate/wk'], R.cust.map((c) => `<tr><td><a href="#/p-crm?c=${encodeURIComponent(norm(c.name).replace(/LTD|LIMITED/g, ''))}"><b>${esc(c.name)}</b></a></td><td class="n">${c.units.size}</td><td class="n">${c.days.toLocaleString('en-GB')}</td><td class="n">${g0(c.rev)}</td><td class="n">${pc(R.rev ? c.rev / R.rev : null)}</td><td class="n">${c.days ? g0(c.rev / c.days * 7) : '–'}</td></tr>`))}</div>`;
  }
  let SORT = 'rev';
  function unitTab(p, R) {
    const rows = R.rows.filter((x) => x.days || x.rev || x.cost || x.inv).map((x) => Object.assign(x, { util: Math.min(1, x.days / R.days), profit: x.rev - x.cost - x.dep })).sort((a, b) => (SORT === 'unit' ? String(a.unit).localeCompare(String(b.unit), undefined, { numeric: true }) : (b[SORT] || 0) - (a[SORT] || 0)));
    const H = [['unit', 'Unit'], ['cat', 'Category'], ['days', 'Days on hire'], ['util', 'Utilisation'], ['rev', '£ earned'], ['inv', '£ invoiced'], ['cost', '£ costs'], ['dep', '£ depreciation'], ['profit', '£ profit']];
    p.innerHTML = `<div class="card" style="margin:0"><div class="hint">Click a heading to sort. Click a unit for its page.</div><div class="box2"><table><thead><tr>${H.map(([k, t]) => `<th data-s="${k}" style="cursor:pointer" class="${k === 'unit' || k === 'cat' ? '' : 'n'}">${t}${SORT === k ? ' ▾' : ''}</th>`).join('')}<th>Customers</th></tr></thead><tbody>
      ${rows.map((x) => `<tr><td>${x.u ? `<a href="#/p-asset?u=${x.u.id}"><b>${esc(x.unit)}</b></a>` : esc(x.unit)}</td><td class="small">${esc(x.cat)}</td><td class="n">${x.days}</td><td class="n">${pc(x.util)}</td><td class="n">${g0(x.rev)}</td><td class="n">${x.inv ? g0(x.inv) : ''}</td><td class="n">${x.cost ? g0(x.cost) : ''}</td><td class="n">${x.dep ? g0(x.dep) : ''}</td><td class="n" style="color:${x.profit < 0 ? '#B91C1C' : ''}"><b>${g0(x.profit)}</b></td><td class="small">${esc([...x.cust].join(', '))}</td></tr>`).join('')}</tbody></table></div></div>`;
    p.querySelectorAll('[data-s]').forEach((h) => (h.onclick = () => { SORT = h.dataset.s; unitTab(p, R); }));
  }
  function idleTab(p, R) {
    const idle = M.forHire.filter((u) => { const x = R.rows.find((r) => r.u === u); return !x || x.days === 0; }).map((u) => { const last = M.cons.filter((c) => M.unitOf(c.unit) === u && c.end_date).sort((a, b) => (a.end_date < b.end_date ? 1 : -1))[0];
      const x = R.rows.find((r) => r.u === u) || {}; return { u, last, cost: x.cost || 0, dep: x.dep || 0 }; }).sort((a, b) => ((a.last && a.last.end_date) || '0') < ((b.last && b.last.end_date) || '0') ? -1 : 1);
    p.innerHTML = `<div class="card" style="margin:0"><h3>Not on hire at all in this period (${idle.length})</h3>${tbl(['Unit', 'Category', 'Status now', 'Last hire ended', 'Last customer', '£ costs', '£ depreciation'],
      idle.map(({ u, last, cost, dep }) => `<tr><td><a href="#/p-asset?u=${u.id}"><b>${esc(u.unit)}</b></a></td><td class="small">${esc(M.catOf(u))}</td><td>${esc(X.fleetReg ? X.fleetReg.status(u) : u.status)}</td><td>${last ? fd(last.end_date) : '<span class="muted">no hire on record</span>'}</td><td>${last ? esc(last.customer) : ''}</td><td class="n">${cost ? g0(cost) : ''}</td><td class="n">${dep ? g0(dep) : ''}</td></tr>`), 'Every unit was out on hire at some point in this period.')}</div>`;
  }
  async function invTab(p) {
    const [a, b] = range(), L = M.lines.filter((l) => l.invoice_date && l.invoice_date >= a && l.invoice_date <= b), inv = new Map();
    for (const l of L) { const k = l.source + l.invoice_no; const x = inv.get(k) || { src: l.source, no: l.invoice_no, date: l.invoice_date, cust: l.customer, net: 0, units: new Set(), kinds: new Set() }; x.net += +l.net || 0; if (l.unit) x.units.add(l.unit); x.kinds.add(l.kind); inv.set(k, x); }
    const list = [...inv.values()].sort((x, y) => (x.date < y.date ? 1 : -1)), byK = (k) => L.filter((l) => l.kind === k).reduce((t, l) => t + (+l.net || 0), 0);
    let XI = []; try { XI = await api('xero_invoices?select=*&issue_date=gte.' + a + '&issue_date=lte.' + b); } catch (e) { XI = []; }
    const xm = new Map(XI.map((x) => [String(x.number), x])), xs = (k) => XI.reduce((t, x) => t + (+x[k] || 0), 0);
    const xpill = (x) => !x ? '<span class="muted">–</span>' : x.status === 'Paid' ? '<span class="pill" style="background:#e3f6ea;color:#17703a">Paid</span>' : (x.due_date && x.due_date < today() ? '<span class="pill" style="background:#fde8e8;color:#b42318">Overdue</span>' : '<span class="pill">Awaiting payment</span>');
    const xbox = XI.length ? `<div class="card" style="margin:0 0 10px;padding:10px;display:flex;gap:22px;flex-wrap:wrap"><div><div class="small muted">Checked in Xero (${XI.length} invoices)</div><b>${g0(xs('net'))} net</b> · VAT ${g0(xs('vat'))} · <b>${g0(xs('gross'))} gross</b></div><div><div class="small muted">Paid / still owed</div><b>${g0(xs('paid'))}</b> / <b>${g0(xs('amount_due'))}</b></div><div><div class="small muted">By Xero income account</div>Energy (201) <b>${g0(xs('net_energy'))}</b> · Waste &amp; industrial (202) <b>${g0(xs('net_waste'))}</b></div><div class="small muted" style="margin-left:auto;align-self:end">Xero read ${fd(XI[0].synced_at.slice(0, 10))}</div></div>` : '';
    p.innerHTML = `<div class="card" style="margin:0"><h3>Invoices in this period</h3><div class="hint">From MCS (read from MCS, all ${M.lines.length ? 'loaded' : 'not loaded yet'}) and portal invoice runs. Hire ${g0(byK('hire'))} · sales ${g0(byK('sale'))} · charges ${g0(byK('charge'))} · transport ${g0(byK('transport'))}${byK('credit') ? ' · credits ' + g0(byK('credit')) : ''}.</div>
      ${xbox}${tbl(['Date', 'Invoice', 'From', 'Customer', 'Units', '£ net', '£ gross', 'Xero'], list.map((x) => { const xi = xm.get(String(x.no)), off = xi && Math.abs(+xi.net - x.net) > 0.02; return `<tr><td>${fd(x.date)}</td><td><b>${esc(x.no)}</b></td><td class="small">${esc(x.src)}</td><td>${esc(x.cust || '')}</td><td class="small">${esc([...x.units].slice(0, 8).join(', '))}${x.units.size > 8 ? ' +' + (x.units.size - 8) : ''}</td><td class="n">${g0(x.net)}${off ? '<div class="small" style="color:#b42318">Xero ' + g0(xi.net) + '</div>' : ''}</td><td class="n">${xi ? g0(xi.gross) : ''}</td><td>${xpill(xi)}${xi && +xi.amount_due && xi.status !== 'Paid' ? '<div class="small muted">owes ' + g0(xi.amount_due) + '</div>' : ''}</td></tr>`; }), 'No invoices on record for this period.')}</div>`;
  }
  X.fleetReports = { crunch, earned, load: () => load(), model: () => M };
})();
