/* CUSTOMERS – the customer log behind the board pack's CRM slides:
   contract renewals with a status, rate-review dates, contacts, and a log of calls, meetings
   and service events (breakdowns, call-outs, complaints, late deliveries) that builds the service scorecard. */
(function () {
  const X = window.CT; if (!X || !X.routes) return;
  const { api, all, gbp, esc } = X;
  const $ = (id) => document.getElementById(id);
  const KINDS = ['Call', 'Meeting', 'Email', 'Note', 'Rate review', 'Breakdown', 'Call-out', 'Complaint', 'Late delivery/collection'];
  const SERVICE = ['Breakdown', 'Call-out', 'Complaint', 'Late delivery/collection'];
  const RSTAT = ['Not started', 'In talks', 'Renewed', 'Going rolling', 'Ending – off hire', 'Ending – customer buying'];
  const SECTORS = ['Energy', 'Waste & industrial', 'Other'];
  const today = () => new Date().toISOString().slice(0, 10);
  const addDays = (s, n) => { const d = new Date(s); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const fd = (s) => (s ? new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
  const key = (s) => String(s || '').trim().toUpperCase().replace(/\s+(LIMITED|LTD\.?|PLC)$/, '').replace(/[^A-Z0-9]/g, '');
  let CON = [], REV = [], CUS = [], PPL = [], EV = [], OPEN = null, Q = '', TASKS = [], APPS = [], STAFF = [], PIPE = [], ME = { email: '', name: '' }, TF = 'mine';
  const STATUS = ['Prospect', 'Applied', 'Active', 'On hold', 'Closed'], KINDP = ['Sales / orders', 'Accounts & invoices', 'Operations / site', 'Director', 'Other'];
  const TERMS = ['30 days end of month', '30 days from invoice', '14 days', '7 days', 'Pro forma – payment up front'];
  const whoName = (e) => { const s = STAFF.find((x) => x.email && e && x.email.toLowerCase() === String(e).toLowerCase()); return s ? s.name || s.email : e || ''; };
  const mine = (e) => !!e && (String(e).toLowerCase() === ME.email.toLowerCase() || (ME.name && String(e).toLowerCase() === ME.name.toLowerCase()));
  const accLink = (a) => location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '') + 'account/#' + a.token;

  async function load() {
    [CON, REV, CUS, PPL, EV, TASKS, APPS, STAFF, PIPE] = await Promise.all([all('contracts', 'end_date.asc.nullslast'), all('hire_customers', 'month.asc'), all('crm_customers', 'name.asc').catch(() => []), all('crm_contacts', 'name.asc').catch(() => []), all('crm_events', 'event_date.desc').catch(() => []),
      api('crm_tasks?select=*&order=due_date.asc.nullslast,id.asc').catch(() => []), api('customer_applications?select=id,token,customer,sent_to,payment_terms,credit_limit,status,data,signed_name,signed_position,signature,viewed_at,submitted_at,approved_at,approved_by,created_by,created_at&order=created_at.desc').catch(() => []),
      api('staff?select=name,email,role&order=name.asc').catch(() => []), api('pipeline?select=id,ref,customer,division,stage,owner,next_action,next_action_date&stage=not.in.(Won,Lost)&next_action_date=not.is.null').catch(() => [])]);
    try { const ss = await X.session(); const e = (ss && ss.user && ss.user.email) || ''; ME = { email: e, name: (STAFF.find((x) => x.email && x.email.toLowerCase() === e.toLowerCase()) || {}).name || '' }; } catch (e) { /* signed out */ }
  }
  // one row per customer, joining names that differ only by "Ltd"/case
  function customers() {
    const m = new Map(), get = (n) => { const k = key(n); if (!m.has(k)) m.set(k, { k, name: String(n).trim(), rev: {}, cons: [], ev: [], ppl: [] }); return m.get(k); };
    REV.forEach((r) => { const c = get(r.customer); c.rev[r.month] = (c.rev[r.month] || 0) + (+r.revenue || 0); });
    CON.filter((c) => c.active && c.customer).forEach((c) => get(c.customer).cons.push(c));
    CUS.forEach((c) => { const x = get(c.name); x.crm = c; x.name = c.name; });
    EV.forEach((e) => get(e.customer).ev.push(e)); PPL.forEach((p) => get(p.customer).ppl.push(p));
    m.forEach((c) => { c.tasks = []; c.apps = []; }); TASKS.filter((t) => t.customer).forEach((t) => { const c = get(t.customer); (c.tasks = c.tasks || []).push(t); }); APPS.filter((a) => a.customer).forEach((a) => { const c = get(a.customer); (c.apps = c.apps || []).push(a); });
    m.forEach((c) => { c.tasks = c.tasks || []; c.apps = c.apps || []; });
    return [...m.values()];
  }
  const svcStats = (evs, from, to) => { const r = evs.filter((e) => SERVICE.includes(e.kind) && e.event_date >= from && e.event_date < to), fix = r.filter((e) => e.hours_to_fix != null);
    return { n: r.length, by: Object.fromEntries(SERVICE.map((k) => [k, r.filter((e) => e.kind === k).length])), fix: fix.length ? fix.reduce((t, e) => t + +e.hours_to_fix, 0) / fix.length : null }; };
  X.crm = { load, customers, svcStats, data: () => ({ CON, REV, EV }), SERVICE };   // used by the board pack

  X.routes['p-crm'] = async function (el) {
    el.innerHTML = X.head('Customers', 'Renewals, rate reviews, contacts and the service log') + '<div class="empty">Loading…</div>';
    try { await load(); } catch (e) { el.innerHTML = X.head('Customers', '') + `<div class="card"><div class="hint">Could not load: ${esc(e.message)}</div></div>`; return; }
    draw(el);
  };

  function draw(el) {
    const C = customers(), months = [...new Set(REV.map((r) => r.month))].sort(), L = months[months.length - 1], P = months[months.length - 2];
    const totL = C.reduce((t, c) => t + (c.rev[L] || 0), 0), t = today(), in90 = addDays(t, 90), in183 = addDays(t, 183), ago31 = addDays(t, -31);
    const ren = CON.filter((c) => c.active && !c.rolling && c.end_date && c.end_date <= in183 && (c.end_date >= ago31 || !['Renewed', 'Ending – off hire', 'Ending – customer buying', 'Going rolling'].includes(c.renewal_status || '')) && c.end_date >= addDays(t, -120));
    const due90 = ren.filter((c) => c.end_date <= in90 && c.end_date >= t), notStarted = ren.filter((c) => !c.renewal_status || c.renewal_status === 'Not started');
    const m0 = t.slice(0, 7) + '-01', pm = (() => { const d = new Date(m0); d.setMonth(d.getMonth() - 1); return d.toISOString().slice(0, 10); })();
    const sNow = svcStats(EV, m0, '9999'), sPrev = svcStats(EV, pm, m0), openIssues = EV.filter((e) => SERVICE.includes(e.kind) && !e.resolved);
    const reviews = CUS.filter((c) => c.rate_review_date && c.rate_review_date <= in90);
    let rows = C.filter((c) => c.rev[L] || c.rev[P] || c.cons.length || c.crm || c.tasks.length || c.ppl.length || c.apps.length);
    if (Q) rows = rows.filter((c) => c.name.toLowerCase().includes(Q.toLowerCase()));
    rows.sort((a, b) => (b.rev[L] || 0) - (a.rev[L] || 0));

    el.innerHTML = X.head('Customers', 'Renewals, rate reviews, contacts and the service log. Revenue is hire revenue from MCS.') +
      X.tiles([
        (() => { const L2 = allFollow().filter((x) => mine(x.who) && x.due && x.due <= t); return { l: 'My follow-ups due', v: L2.length, s: 'today or earlier', c: L2.length ? 'o' : '' }; })(),
        (() => { const L2 = allFollow().filter((x) => x.due && x.due < t); return { l: 'Overdue follow-ups', v: L2.length, s: 'everyone', c: L2.length ? 'r' : '' }; })(),
        { l: 'Account forms', v: APPS.filter((a) => a.status === 'Submitted').length, s: APPS.filter((a) => a.status === 'Sent').length + ' sent, waiting for the customer', c: APPS.some((a) => a.status === 'Submitted') ? 'o' : '' },
        { l: 'Customers billed ' + (L ? new Date(L + '-01').toLocaleDateString('en-GB', { month: 'short' }) : ''), v: C.filter((c) => c.rev[L]).length, s: gbp(totL) + ' hire revenue' },
        { l: 'Contracts ending in 90 days', v: due90.length, s: gbp(due90.reduce((x, c) => x + +c.monthly_rate, 0)) + ' a month', c: due90.length ? 'o' : '' },
        { l: 'Renewals not started', v: notStarted.length, s: 'ending within 6 months', c: notStarted.length ? 'r' : '' },
        { l: 'Rate reviews due', v: reviews.length, s: 'in the next 90 days' },
        { l: 'Service events this month', v: sNow.n, s: 'last month ' + sPrev.n + (sNow.fix != null ? ' · avg fix ' + sNow.fix.toFixed(1) + 'h' : '') },
        { l: 'Open service issues', v: openIssues.length, s: 'not marked resolved', c: openIssues.length ? 'r' : '' }]) +
      followUps() + appsCard() +
      `<div class="card"><h3>Contract renewals</h3><div class="hint">Contracts ending in the next 6 months, plus any that ended in the last month without a decision. Start talks at least 3 months before the end.</div>
      <div class="box2"><table><thead><tr><th>Customer</th><th>Unit</th><th>Ends</th><th class="n">£ a month</th><th>Status</th><th>Notes</th></tr></thead><tbody>
      ${ren.length ? ren.map((c) => { const late = c.end_date < in90 && (!c.renewal_status || c.renewal_status === 'Not started');
        return `<tr><td><a href="#" data-open="${esc(key(c.customer))}">${esc(c.customer)}</a></td><td>${esc(c.unit)}</td><td style="${c.end_date < t ? 'color:#b3261e;font-weight:600' : late ? 'color:#B8470F;font-weight:600' : ''}">${fd(c.end_date)}</td><td class="n">${gbp(+c.monthly_rate)}</td>
        <td><select data-rs="${c.id}"><option value=""></option>${RSTAT.map((s) => `<option ${s === c.renewal_status ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
        <td><input data-rn="${c.id}" value="${esc(c.renewal_notes || '')}" style="width:100%" placeholder="e.g. Quote sent 12 Dec"></td></tr>`; }).join('') : '<tr><td colspan="6" class="empty">No contracts ending in the next 6 months.</td></tr>'}
      </tbody></table></div><span id="cr_rmsg" class="small"></span></div>
      <div class="card"><h3>Service scorecard</h3><div class="hint">Counted from the service events logged against customers below.</div>
      <div class="box2"><table><thead><tr><th></th>${SERVICE.map((k) => `<th class="n">${k}</th>`).join('')}<th class="n">Average time to fix</th></tr></thead><tbody>
      <tr><td>This month</td>${SERVICE.map((k) => `<td class="n">${sNow.by[k]}</td>`).join('')}<td class="n">${sNow.fix != null ? sNow.fix.toFixed(1) + ' hours' : '–'}</td></tr>
      <tr><td>Last month</td>${SERVICE.map((k) => `<td class="n">${sPrev.by[k]}</td>`).join('')}<td class="n">${sPrev.fix != null ? sPrev.fix.toFixed(1) + ' hours' : '–'}</td></tr></tbody></table></div>
      ${openIssues.length ? `<div style="margin-top:8px"><b>Open issues:</b> ${openIssues.map((e) => `${esc(e.customer)} – ${esc(e.kind)}${e.unit ? ' (' + esc(e.unit) + ')' : ''}, ${fd(e.event_date)}`).join(' · ')}</div>` : ''}</div>
      <div class="card"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><h3 style="margin:0">Customers</h3><input id="cr_q" placeholder="Search…" value="${esc(Q)}" style="max-width:220px"><button class="mini" id="cr_new">+ Add a customer</button><span id="cr_msg" class="small"></span></div>
      <div id="cr_panel"></div>
      <div class="box2" style="margin-top:8px"><table><thead><tr><th>Customer</th><th class="n">${L ? new Date(L + '-01').toLocaleDateString('en-GB', { month: 'short' }) : ''}</th><th class="n">${P ? new Date(P + '-01').toLocaleDateString('en-GB', { month: 'short' }) : ''}</th><th class="n">Change</th><th class="n">Share</th><th class="n">Contracts</th><th>Next end</th><th>Owner</th><th>Next follow-up</th><th>Last contact</th><th class="n">Open issues</th><th>Rate review</th></tr></thead><tbody>
      ${rows.map((c) => { const l = c.rev[L] || 0, p = c.rev[P] || 0, d = l - p, next = c.cons.filter((x) => x.end_date && x.end_date >= t).sort((a, b) => a.end_date < b.end_date ? -1 : 1)[0], last = c.ev.filter((e) => !SERVICE.includes(e.kind))[0], oi = c.ev.filter((e) => SERVICE.includes(e.kind) && !e.resolved).length;
        return `<tr><td><a href="#" data-open="${esc(c.k)}"><b>${esc(c.name)}</b></a>${c.crm && c.crm.sector ? `<div class="small muted">${esc(c.crm.sector)}</div>` : ''}</td><td class="n">${l ? gbp(l) : '–'}</td><td class="n">${p ? gbp(p) : '–'}</td>
          <td class="n" style="color:${d > 0 ? '#1b7f4b' : d < 0 ? '#b3261e' : 'inherit'}">${d ? (d > 0 ? '+' : '') + gbp(d) : ''}</td><td class="n">${totL && l ? (l / totL * 100).toFixed(1) + '%' : ''}</td><td class="n">${c.cons.length || ''}</td>
          <td>${next ? fd(next.end_date) : ''}</td><td class="small">${esc((c.crm && c.crm.account_manager) || '')}${c.crm && c.crm.status && c.crm.status !== 'Active' ? ` <span class="pill ${c.crm.status === 'Prospect' || c.crm.status === 'Applied' ? 'a' : ''}">${esc(c.crm.status)}</span>` : ''}</td>
          <td class="small">${(() => { const nt = c.tasks.filter((x) => x.status === 'Open')[0]; return nt ? `<span style="${nt.due_date && nt.due_date < t ? 'color:#b3261e;font-weight:600' : ''}">${nt.due_date ? fd(nt.due_date) : 'no date'}</span> · ${esc(nt.title).slice(0, 40)}` : ''; })()}</td><td>${last ? fd(last.event_date) + ' <span class="small muted">' + esc(last.kind) + '</span>' : '<span class="muted">–</span>'}</td><td class="n" style="${oi ? 'color:#b3261e;font-weight:600' : ''}">${oi || ''}</td>
          <td>${c.crm && c.crm.rate_review_date ? fd(c.crm.rate_review_date) : ''}</td></tr>`; }).join('')}
      </tbody></table></div></div>`;
    wire(el, C); wireFollow(el, C);
    if (OPEN) panel(el, C.find((c) => c.k === OPEN));
  }

  // ---- follow-ups: tasks given to people, plus every quote / deal follow-up date from the pipelines ----
  function allFollow() {
    return [...TASKS.filter((x) => x.status === 'Open').map((x) => ({ kind: 'task', id: x.id, due: x.due_date, customer: x.customer || '', what: x.title, notes: x.notes, who: x.assigned_to, from: x.created_by === 'Account form' ? 'Account form' : 'Follow-up' })),
      ...PIPE.map((d) => ({ kind: 'pipe', id: d.id, due: d.next_action_date, customer: d.customer || '', what: (d.next_action || 'Follow up') , ref: d.ref, who: d.owner, from: d.division === 'sales' ? 'Sales pipeline' : d.division === 'parking' ? 'Parking' : 'Hire pipeline', div: d.division }))]
      .sort((a, b) => (a.due || '9999') < (b.due || '9999') ? -1 : 1); }
  function followUps() {
    const t = today(), wk = addDays(t, 7), F = allFollow(), sel = F.filter((x) => TF === 'mine' ? mine(x.who) || (!x.who && x.kind === 'task') : TF === 'overdue' ? x.due && x.due < t : TF === 'week' ? x.due && x.due <= wk : true);
    const btn = (k, l, n) => `<button class="mini ${TF === k ? 'pri2' : ''}" data-tf="${k}">${l}${n != null ? ' (' + n + ')' : ''}</button>`;
    const custs = [...new Set([...CUS.map((c) => c.name), ...CON.map((c) => c.customer), ...PPL.map((c) => c.customer)].filter(Boolean))].sort();
    return `<div class="card" id="cr_fu"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><h3 style="margin:0">Follow-ups</h3>${btn('mine', 'Mine', F.filter((x) => mine(x.who) || (!x.who && x.kind === 'task')).length)}${btn('overdue', 'Overdue', F.filter((x) => x.due && x.due < t).length)}${btn('week', 'Next 7 days')}${btn('all', 'Everyone', F.length)}</div>
      <div class="hint" style="margin-top:6px">Calls, chases and jobs given to someone, plus the follow-up date on every open quote and deal in the pipelines. Tick them off when done.</div>
      <div class="form" style="margin-top:8px;grid-template-columns:1.3fr 2fr .9fr 1.1fr auto;align-items:end"><div><label>Customer</label><input id="fu_c" list="fu_cl" placeholder="Customer"><datalist id="fu_cl">${custs.map((c) => `<option value="${esc(c)}">`).join('')}</datalist></div>
        <div><label>What needs doing</label><input id="fu_t" placeholder="e.g. Chase signed hire agreement"></div><div><label>By</label><input id="fu_d" type="date" value="${addDays(t, 1)}"></div>
        <div><label>Who</label><select id="fu_w">${STAFF.map((x) => `<option value="${esc(x.email || x.name)}" ${mine(x.email) ? 'selected' : ''}>${esc(x.name || x.email)}</option>`).join('') || `<option value="${esc(ME.email)}">Me</option>`}</select></div><div><button class="mini pri2" id="fu_add">Add</button></div></div>
      <div class="box2" style="margin-top:8px"><table><thead><tr><th>Due</th><th>Customer</th><th>What</th><th>Who</th><th>From</th><th></th></tr></thead><tbody>
      ${sel.length ? sel.slice(0, 80).map((x) => `<tr><td style="white-space:nowrap;${x.due && x.due < t ? 'color:#b3261e;font-weight:600' : x.due === t ? 'color:#B8470F;font-weight:600' : ''}">${x.due ? fd(x.due) : '–'}${x.due && x.due < t ? '<div class="small">overdue</div>' : x.due === t ? '<div class="small">today</div>' : ''}</td>
        <td>${x.customer ? `<a href="#" data-open="${esc(key(x.customer))}">${esc(x.customer)}</a>` : ''}</td><td>${esc(x.what)}${x.ref ? ` <a class="small" href="#/p-pipeline${x.div === 'sales' ? '?div=sales' : ''}">${esc(x.ref)}</a>` : ''}${x.notes ? `<div class="small muted">${esc(x.notes)}</div>` : ''}</td>
        <td class="small">${esc(whoName(x.who)) || '<span class="muted">anyone</span>'}</td><td class="small muted">${esc(x.from)}</td>
        <td style="white-space:nowrap">${x.kind === 'task' ? `<button class="mini" data-fdone="${x.id}">✓ Done</button> <button class="mini" data-fsnooze="${x.id}" title="Move it on a week">+1 week</button>` : `<a class="mini" style="text-decoration:none" href="#/p-pipeline${x.div === 'sales' ? '?div=sales' : ''}">Open</a>`}</td></tr>`).join('') : `<tr><td colspan="6" class="empty">${TF === 'mine' ? 'Nothing for you to follow up.' : 'Nothing here.'}</td></tr>`}
      </tbody></table></div><span id="fu_m" class="small"></span></div>`; }
  function appsCard() {
    const L2 = APPS.filter((a) => ['Sent', 'Submitted'].includes(a.status)); if (!L2.length) return '';
    return `<div class="card"><h3>Account applications</h3><div class="hint">Account forms sent to customers. When one comes back, open the customer to check it and approve the account.</div>
      <div class="box2"><table><thead><tr><th>Customer</th><th>Sent</th><th>Status</th><th>Terms</th><th></th></tr></thead><tbody>${L2.map((a) => `<tr><td><a href="#" data-open="${esc(key(a.customer))}">${esc(a.customer || '')}</a>${a.sent_to ? `<div class="small muted">${esc(a.sent_to)}</div>` : ''}</td><td>${fd(a.created_at)}</td>
        <td>${a.status === 'Submitted' ? `<b style="color:#B8470F">Filled in ${fd(a.submitted_at)} – check and approve</b>` : a.viewed_at ? 'Opened ' + fd(a.viewed_at) : '<span class="muted">Not opened yet</span>'}</td><td class="small">${esc(a.payment_terms)}</td>
        <td><button class="mini" data-acopy="${a.id}">Copy link</button></td></tr>`).join('')}</tbody></table></div></div>`; }
  function wireFollow(el, C) {
    const m = (t, ok) => { const x = $('fu_m'); if (x) x.innerHTML = `<span style="color:${ok ? '#1b7f4b' : '#b3261e'}">${esc(t)}</span>`; };
    const re = async () => { await load(); draw(el); };
    el.querySelectorAll('[data-tf]').forEach((b) => (b.onclick = () => { TF = b.dataset.tf; draw(el); }));
    if ($('fu_add')) $('fu_add').onclick = async () => { const tt = $('fu_t').value.trim(); if (!tt) { m('Say what needs doing.'); return; }
      try { await api('crm_tasks', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ customer: $('fu_c').value.trim() || null, title: tt, due_date: $('fu_d').value || null, assigned_to: $('fu_w').value || ME.email || null, created_by: ME.email || null }) }); await re(); } catch (e) { m('Could not add: ' + e.message); } };
    el.querySelectorAll('[data-fdone]').forEach((b) => (b.onclick = async () => { try { await api('crm_tasks?id=eq.' + b.dataset.fdone, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'Done', done_at: new Date().toISOString(), done_by: ME.email || null }) }); await re(); } catch (e) { m(e.message); } }));
    el.querySelectorAll('[data-fsnooze]').forEach((b) => (b.onclick = async () => { const x = TASKS.find((y) => y.id === +b.dataset.fsnooze); try { await api('crm_tasks?id=eq.' + x.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ due_date: addDays(x.due_date && x.due_date > today() ? x.due_date : today(), 7) }) }); await re(); } catch (e) { m(e.message); } }));
    el.querySelectorAll('[data-acopy]').forEach((b) => (b.onclick = () => { const a = APPS.find((x) => x.id === +b.dataset.acopy), u = accLink(a); (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => { b.textContent = 'Copied ✓'; }, () => prompt('Copy this link', u)); }));
    el.querySelectorAll('#cr_fu [data-open], .card [data-open]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); OPEN = a.dataset.open; panel(el, C.find((c) => c.k === OPEN) || { k: OPEN, name: a.textContent, rev: {}, cons: [], ev: [], ppl: [], tasks: [], apps: [] }); const p = $('cr_panel'); if (p) p.scrollIntoView({ behavior: 'smooth' }); })); }

  function wire(el, C) {
    const say = (id, t, ok) => { const m = $(id); if (m) m.innerHTML = `<span style="color:${ok ? '#1b7f4b' : '#b3261e'}">${esc(t)}</span>`; };
    $('cr_q').oninput = (e) => { Q = e.target.value; clearTimeout(window.__crq); window.__crq = setTimeout(() => { draw(el); const i = $('cr_q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); };
    el.querySelectorAll('[data-open]').forEach((a) => a.onclick = (e) => { e.preventDefault(); OPEN = a.dataset.open; panel(el, C.find((c) => c.k === OPEN)); });
    el.querySelectorAll('[data-rs]').forEach((s) => s.onchange = async () => { try { await api('contracts?id=eq.' + s.dataset.rs, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ renewal_status: s.value || null }) }); say('cr_rmsg', 'Saved ✓', 1); await load(); } catch (e) { say('cr_rmsg', 'Could not save: ' + e.message); } });
    el.querySelectorAll('[data-rn]').forEach((i) => i.onchange = async () => { try { await api('contracts?id=eq.' + i.dataset.rn, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ renewal_notes: i.value.trim() || null }) }); say('cr_rmsg', 'Saved ✓', 1); await load(); } catch (e) { say('cr_rmsg', 'Could not save: ' + e.message); } });
    $('cr_new').onclick = async () => { const n = (prompt('Customer name, as on their invoices') || '').trim(); if (!n) return; try { await api('crm_customers', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ name: n }) }); OPEN = key(n); await load(); draw(el); } catch (e) { say('cr_msg', 'Could not add: ' + e.message); } };
  }

  // ---- credit account: send the form, see it come back, approve it into the customer record ----
  const LBL = { company_name: 'Registered name', trading_name: 'Trading name', company_type: 'Business type', company_no: 'Company no.', vat_no: 'VAT no.', established: 'Established', phone: 'Phone', email: 'Email', website: 'Website', reg_address: 'Registered address', trading_address: 'Trading / site address',
    invoice_email: 'Email invoices to', po_required: 'PO number needed', monthly_spend: 'Expected spend a month £', credit_requested: 'Credit limit asked for £', bank_name: 'Bank', bank_branch: 'Branch', ins_insurer: 'Insurer', ins_policy: 'Policy no.', ins_cover: 'Cover', ins_limit: 'Limit of cover £', ins_expiry: 'Insurance renewal' };
  const PEOPLE = [['c_main', 'Main contact', 'Sales / orders'], ['c_acc', 'Accounts', 'Accounts & invoices'], ['c_ops', 'Operations / site', 'Operations / site'], ['c_dir', 'Director / owner', 'Director']];
  // an address as five lines: line 1, line 2, town, county, postcode
  const PCRE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;
  const split5 = (t) => { const L = String(t || '').split(/\n|,\s*/).map((x) => x.trim()).filter(Boolean), o = ['', '', '', '', '']; if (L.length && PCRE.test(L[L.length - 1])) o[4] = L.pop().toUpperCase();
    if (L.length >= 4) { o[0] = L[0]; o[1] = L.slice(1, L.length - 2).join(', '); o[2] = L[L.length - 2]; o[3] = L[L.length - 1]; } else if (L.length === 3) { o[0] = L[0]; o[1] = L[1]; o[2] = L[2]; } else if (L.length === 2) { o[0] = L[0]; o[2] = L[1]; } else if (L.length) o[0] = L[0]; return o; };
  const addrBoxes = (id, t) => { const a = split5(t); return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">${['Address line 1', 'Address line 2', 'Town / city', 'County', 'Postcode'].map((l, i) => `<input id="${id}${i}" value="${esc(a[i])}" placeholder="${l}"${i === 4 ? ' style="text-transform:uppercase"' : ''}>`).join('')}</div>`; };
  const addrRead = (id) => [0, 1, 2, 3, 4].map((i) => { const e = $(id + i); return e ? (i === 4 ? e.value.trim().toUpperCase() : e.value.trim()) : ''; }).filter(Boolean).join('\n') || null;
  function appDetails(a) { const d = a.data || {}, kv = (k, v) => (v ? `<div class="kv"><span>${esc(k)}</span><b style="white-space:pre-wrap;text-align:right">${esc(v)}</b></div>` : '');
    return `<div style="margin-top:6px;font-size:13px">${Object.keys(LBL).map((k) => kv(LBL[k], d[k])).join('')}${kv('Using it for', (d.uses || []).join(', '))}${(d.ins_files || []).length ? `<div class="kv"><span>Insurance certificate</span><b>${d.ins_files.map((x, i) => `<a href="#" data-afile="${esc(x.path)}">📄 ${esc(x.name || 'certificate ' + (i + 1))}</a>`).join('<br>')}</b></div>` : ''}
      ${PEOPLE.map(([k, t]) => (d[k + '_name'] ? kv(t, [d[k + '_name'], d[k + '_position'], d[k + '_email'], d[k + '_phone']].filter(Boolean).join(' · ')) : '')).join('')}
      ${[1, 2].map((i) => (d['ref' + i + '_company'] ? kv('Trade reference ' + i, [d['ref' + i + '_company'], d['ref' + i + '_contact'], d['ref' + i + '_email'], d['ref' + i + '_phone']].filter(Boolean).join(' · ')) : '')).join('')}
      ${a.signed_name ? kv('Signed by', a.signed_name + (a.signed_position ? ', ' + a.signed_position : '') + (a.submitted_at ? ' – ' + fd(a.submitted_at) : '')) : ''}${a.signature ? `<img src="${a.signature}" style="max-height:60px;margin-top:4px;background:#fff;border:1px solid #E3E7EE;border-radius:6px;padding:4px">` : ''}</div>`; }
  function appBlock(c) {
    const a = (c.apps || [])[0], cr = c.crm || {}, mainEmail = ((c.ppl || []).find((x) => x.kind === 'Accounts & invoices') || (c.ppl || [])[0] || {}).email || cr.email || '';
    const sendForm = `<div class="form" style="grid-template-columns:1.4fr 1.4fr auto;align-items:end;margin-top:6px"><div><label>Send to (email)</label><input id="ap_to" value="${esc(mainEmail)}" placeholder="customer@company.co.uk"></div><div><label>Payment terms offered</label><input id="ap_pt" list="cp_ptl" value="${esc(cr.payment_terms || '30 days end of month')}"></div><div><button class="mini pri2" id="ap_new">Create account form</button></div></div>`;
    if (!a) return `<div class="hint">No account form sent yet. Create a link, send it to the customer and they fill in their company details, contacts, invoice details, references and insurance, and sign.</div>${sendForm}`;
    const link = accLink(a);
    if (a.status === 'Sent') return `<div><span class="pill a">Sent ${fd(a.created_at)}</span> ${a.viewed_at ? '<span class="small">opened ' + fd(a.viewed_at) + '</span>' : '<span class="small muted">not opened yet</span>'} · terms ${esc(a.payment_terms)}</div>
      <div style="display:flex;gap:6px;margin-top:6px"><input readonly value="${esc(link)}" style="flex:1;font-size:12px"><button class="mini" id="ap_copy">Copy link</button><a class="mini" style="text-decoration:none" href="mailto:${esc(a.sent_to || '')}?subject=${encodeURIComponent('Open an account with Compton Tankers')}&body=${encodeURIComponent('Hello,\n\nTo open your account with Compton Tankers, please fill in this short form – it takes about five minutes:\n\n' + link + '\n\nOur payment terms are ' + a.payment_terms + ', subject to approval.\n\nMany thanks,\n' + (ME.name || 'Compton Tankers') + '\nCompton Tankers · 01525 371 707')}">Email it</a></div>
      <div style="margin-top:6px"><a href="#" class="small" id="ap_cancel" style="color:#b3261e">Cancel this form</a></div>`;
    if (a.status === 'Submitted') { const d = a.data || {}, lim = String(d.credit_requested || '').replace(/[^\d.]/g, '');
      return `<div><span class="pill" style="background:#FFEDD5;color:#9A3412">Filled in ${fd(a.submitted_at)}</span> by ${esc(a.signed_name || '')}</div>${appDetails(a)}
        <div class="form" style="grid-template-columns:1.4fr 1fr auto auto;align-items:end;margin-top:8px"><div><label>Approve on terms</label><input id="ap_apt" list="cp_ptl" value="${esc(a.payment_terms)}"></div><div><label>Credit limit £</label><input id="ap_lim" type="number" step="500" value="${esc(lim)}"></div><div><button class="mini pri2" id="ap_ok">Approve account</button></div><div><button class="mini" id="ap_no" style="color:#b3261e">Decline</button></div></div>
        <div class="small muted" style="margin-top:4px">Approving copies the company details, addresses, invoice email and contacts into this customer and sets a task to set the account up in Xero.</div>`; }
    if (a.status === 'Approved') return `<div><span class="pill g">Approved ${fd(a.approved_at)}</span> · ${esc(a.payment_terms)}${a.credit_limit != null ? ' · limit £' + (+a.credit_limit).toLocaleString('en-GB') : ''} <span class="small muted">by ${esc(whoName(a.approved_by))}</span></div><details style="margin-top:4px"><summary class="small">The form they filled in</summary>${appDetails(a)}</details><details style="margin-top:4px"><summary class="small">Send a new form</summary>${sendForm}</details>`;
    return `<div class="small muted">${esc(a.status)} ${fd(a.approved_at || a.created_at)}</div>${sendForm}`; }
  function wireApp(c, el, say, re) {
    const a = (c.apps || [])[0];
    document.querySelectorAll('#cp_app [data-afile]').forEach((x) => (x.onclick = async (e) => { e.preventDefault(); const w = window.open('', '_blank');   // opened first so the browser doesn't block it
      try { const ss = await X.session(), cfg = window.SUPABASE_CONFIG, r = await fetch(cfg.url + '/storage/v1/object/authenticated/inspections/' + x.dataset.afile, { headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token } });
        if (!r.ok) throw new Error('not found'); const u = URL.createObjectURL(await r.blob()); if (w) w.location.href = u; else window.open(u, '_blank'); } catch (er) { if (w) w.close(); say('Could not open the file.'); } }));
    if ($('ap_new')) $('ap_new').onclick = async () => { const to = $('ap_to').value.trim(), pt = $('ap_pt').value.trim() || '30 days end of month';
      try { await api('customer_applications', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ customer: c.name, sent_to: to || null, payment_terms: pt, created_by: ME.email || null }) });
        if (!c.crm || !c.crm.status || c.crm.status === 'Prospect') await api('crm_customers?on_conflict=name', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ name: c.name, status: 'Applied', updated_at: new Date().toISOString() }) });
        await re(); } catch (e) { say('Could not create the form: ' + e.message); } };
    if ($('ap_copy')) $('ap_copy').onclick = () => { const u = accLink(a); (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => { $('ap_copy').textContent = 'Copied ✓'; }, () => prompt('Copy this link', u)); };
    if ($('ap_cancel')) $('ap_cancel').onclick = async (e) => { e.preventDefault(); if (!confirm('Cancel this account form? The link will stop working.')) return; try { await api('customer_applications?id=eq.' + a.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'Cancelled', updated_at: new Date().toISOString() }) }); await re(); } catch (er) { say(er.message); } };
    if ($('ap_no')) $('ap_no').onclick = async () => { const why = prompt('Why is the account declined? (kept on the record)'); if (why === null) return;
      try { await api('customer_applications?id=eq.' + a.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'Declined', decision_notes: why || null, approved_at: new Date().toISOString(), approved_by: ME.email || null }) }); await closeRecv(); await re(); } catch (er) { say(er.message); } };
    const closeRecv = () => api('crm_tasks?status=eq.Open&created_by=eq.' + encodeURIComponent('Account form') + '&customer=in.(' + [c.name, (a && a.data && a.data.company_name) || c.name].map((n) => '"' + String(n).replace(/"/g, '') + '"').join(',') + ')', { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'Done', done_at: new Date().toISOString(), done_by: ME.email || null }) }).catch(() => {});
    if ($('ap_ok')) $('ap_ok').onclick = async () => { const d = a.data || {}, pt = $('ap_apt').value.trim() || a.payment_terms, lim = $('ap_lim').value === '' ? null : +$('ap_lim').value, now = new Date().toISOString(), cr = c.crm || {};
      try {
        const notes = [cr.notes, d.company_name && d.company_name.toLowerCase() !== c.name.toLowerCase() ? 'Registered name: ' + d.company_name : '', d.trading_name ? 'Trading as: ' + d.trading_name : '', d.po_required === 'Yes' ? 'Needs a PO number on invoices' : '', d.ins_insurer || (d.ins_files || []).length ? 'Insurance: ' + [d.ins_insurer, d.ins_policy, d.ins_cover, d.ins_expiry ? 'renews ' + fd(d.ins_expiry) : '', (d.ins_files || []).length ? 'certificate on the account form' : ''].filter(Boolean).join(', ') : ''].filter(Boolean).join(' · ');
        await api('crm_customers?on_conflict=name', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ name: c.name, address: d.reg_address || cr.address || null, trading_address: d.trading_address || cr.trading_address || null, company_no: d.company_no || cr.company_no || null, vat_no: d.vat_no || cr.vat_no || null,
          phone: d.phone || cr.phone || null, email: d.email || cr.email || null, invoice_email: d.invoice_email || cr.invoice_email || null, payment_terms: pt, credit_limit: lim, status: 'Active', notes: notes || null, sector: cr.sector || null, account_manager: cr.account_manager || ME.name || null, rate_review_date: cr.rate_review_date || null, updated_at: now }) });
        const have = new Set((c.ppl || []).map((x) => String(x.name).trim().toLowerCase()));
        for (const [k, , kind] of PEOPLE) { const n = (d[k + '_name'] || '').trim(); if (!n || have.has(n.toLowerCase())) continue; have.add(n.toLowerCase());
          await api('crm_contacts', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ customer: c.name, name: n, kind, role: d[k + '_position'] || null, email: d[k + '_email'] || null, phone: d[k + '_phone'] || null }) }); }
        await api('customer_applications?id=eq.' + a.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'Approved', payment_terms: pt, credit_limit: lim, approved_at: now, approved_by: ME.email || null, updated_at: now }) });
        await closeRecv();
        await api('crm_tasks', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ customer: c.name, title: 'Set the account up in Xero – ' + pt + (lim != null ? ', limit £' + lim.toLocaleString('en-GB') : ''), due_date: today(), assigned_to: ME.email || null, created_by: ME.email || null }) });
        await re(); } catch (er) { say('Could not approve: ' + er.message); } };
  }

  // one customer: details, contacts, contracts and the log
  async function panel(el, c) {
    const p = $('cr_panel'); if (!c) { p.innerHTML = ''; return; }
    const who = await X.session().then((s) => s && s.user && (s.user.user_metadata?.name || s.user.email)).catch(() => null);
    const cr = c.crm || {};
    p.innerHTML = `<div class="card" style="margin-top:10px;border:2px solid #164698"><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">${esc(c.name)}</h3><button class="mini" id="cp_close">Close</button></div>
      <div class="form" style="margin-top:8px"><div><label>Sector</label><select id="cp_sector"><option value=""></option>${SECTORS.map((s) => `<option ${s === cr.sector ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
        <div><label>Account owner <span class="small muted">– our end</span></label><select id="cp_am"><option value=""></option>${[...new Set([...STAFF.map((x) => x.name || x.email), cr.account_manager].filter(Boolean))].map((n) => `<option ${n === cr.account_manager ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
        <div><label>Account status</label><select id="cp_st">${STATUS.map((x) => `<option ${x === (cr.status || 'Active') ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div><label>Payment terms</label><input id="cp_pt" list="cp_ptl" value="${esc(cr.payment_terms || '')}" placeholder="e.g. 30 days end of month"><datalist id="cp_ptl">${TERMS.map((x) => `<option value="${x}">`).join('')}</datalist></div>
        <div><label>Credit limit £</label><input id="cp_cl" type="number" step="500" value="${cr.credit_limit ?? ''}"></div><div><label>VAT no.</label><input id="cp_vat" value="${esc(cr.vat_no || '')}"></div><div><label>Next rate review</label><input id="cp_rr" type="date" value="${esc(cr.rate_review_date || '')}"></div>
        <div style="grid-column:span 2"><label>Address <span class="small muted">– used on quotes, hire agreements and invoices</span></label>${addrBoxes('cp_addr', cr.address)}</div>
        <div style="grid-column:span 2"><label>Trading / site address <span class="small muted">– if different</span></label>${addrBoxes('cp_taddr', cr.trading_address)}</div>
        <div><label>Company no.</label><input id="cp_co" value="${esc(cr.company_no || '')}"></div><div><label>Main phone</label><input id="cp_ph" value="${esc(cr.phone || '')}"></div><div><label>Main email</label><input id="cp_em" value="${esc(cr.email || '')}"></div><div><label>Invoices to (email)</label><input id="cp_ie" value="${esc(cr.invoice_email || '')}"></div>
        <div style="grid-column:span 2"><label>Notes</label><input id="cp_notes" value="${esc(cr.notes || '')}"></div><div><button class="mini pri2" id="cp_save">Save details</button></div></div>
      <div class="grid2" style="margin-top:12px"><div><h4>Contacts</h4>${c.ppl.length ? `<table><tbody>${c.ppl.map((x) => `<tr><td><b>${esc(x.name)}</b>${x.role ? ' · ' + esc(x.role) : ''}${x.kind ? `<div><span class="pill ${x.kind === 'Accounts & invoices' ? 'g' : ''}">${esc(x.kind)}</span></div>` : ''}</td><td>${x.email ? `<a href="mailto:${esc(x.email)}">${esc(x.email)}</a>` : ''}</td><td>${esc(x.phone || '')}</td><td><button class="mini" data-delp="${x.id}">✕</button></td></tr>`).join('')}</tbody></table>` : '<div class="hint">No contacts yet.</div>'}
        <div class="form" style="margin-top:6px"><div><label>Deals with</label><select id="cn_kind"><option value=""></option>${KINDP.map((x) => `<option>${x}</option>`).join('')}</select></div><div><label>Name</label><input id="cn_name"></div><div><label>Role</label><input id="cn_role"></div><div><label>Email</label><input id="cn_email"></div><div><label>Phone</label><input id="cn_phone"></div><div><button class="mini" id="cn_add">Add contact</button></div></div></div>
      <div><h4>Contracts</h4>${c.cons.length ? `<table><thead><tr><th>Unit</th><th>Ends</th><th class="n">£/month</th></tr></thead><tbody>${c.cons.map((x) => `<tr><td>${esc(x.unit)}</td><td>${x.rolling || !x.end_date ? 'Rolling' : fd(x.end_date)}</td><td class="n">${gbp(+x.monthly_rate)}</td></tr>`).join('')}</tbody>
        <tfoot><tr style="border-top:2px solid #082956"><td colspan="2"><b>Total a month</b> <span class="small muted">· ${c.cons.length} unit${c.cons.length === 1 ? '' : 's'} on hire</span></td><td class="n"><b style="font-size:15px">${gbp(c.cons.reduce((t, x) => t + (+x.monthly_rate || 0), 0))}</b></td></tr>
        <tr><td colspan="2" class="small muted">A year at this rate</td><td class="n small muted">${gbp(c.cons.reduce((t, x) => t + (+x.monthly_rate || 0), 0) * 12)}</td></tr></tfoot></table>` : '<div class="hint">No active contracts.</div>'}</div></div>
      <div class="grid2" style="margin-top:12px"><div><h4>Follow-ups</h4>${c.tasks.filter((x) => x.status === 'Open').map((x) => `<div style="display:flex;gap:8px;align-items:center;padding:4px 0;border-bottom:1px solid #EEF0F4"><span class="small" style="min-width:84px;${x.due_date && x.due_date < today() ? 'color:#b3261e;font-weight:600' : ''}">${x.due_date ? fd(x.due_date) : 'no date'}</span><span style="flex:1">${esc(x.title)} <span class="small muted">· ${esc(whoName(x.assigned_to))}</span></span><button class="mini" data-cdone="${x.id}">✓</button></div>`).join('') || '<div class="hint">Nothing to follow up.</div>'}
          <div class="form" style="margin-top:6px;grid-template-columns:2fr 1fr 1.2fr auto;align-items:end"><div><label>New follow-up</label><input id="ct_t" placeholder="e.g. Call about rate review"></div><div><label>By</label><input id="ct_d" type="date" value="${addDays(today(), 1)}"></div><div><label>Who</label><select id="ct_w">${STAFF.map((x) => `<option value="${esc(x.email || x.name)}" ${mine(x.email) ? 'selected' : ''}>${esc(x.name || x.email)}</option>`).join('') || `<option value="${esc(ME.email)}">Me</option>`}</select></div><div><button class="mini pri2" id="ct_add">Add</button></div></div>
          ${c.tasks.some((x) => x.status === 'Done') ? `<details style="margin-top:6px"><summary class="small">Done (${c.tasks.filter((x) => x.status === 'Done').length})</summary>${c.tasks.filter((x) => x.status === 'Done').map((x) => `<div class="small muted">✓ ${esc(x.title)} – ${x.done_at ? fd(x.done_at) : ''} ${esc(whoName(x.done_by))}</div>`).join('')}</details>` : ''}</div>
        <div><h4>Credit account</h4><div id="cp_app">${appBlock(c)}</div></div></div>
      <h4 style="margin-top:12px">Hire agreements and signed documents</h4><div id="cp_docs" class="small muted">Loading…</div>
      <h4 style="margin-top:12px">Log</h4>
      <div class="form"><div><label>Date</label><input id="ce_date" type="date" value="${today()}"></div><div><label>What</label><select id="ce_kind">${KINDS.map((k) => `<option>${k}</option>`).join('')}</select></div><div><label>Unit (if any)</label><input id="ce_unit"></div>
        <div style="grid-column:span 2"><label>Notes</label><input id="ce_notes"></div><div><label>Hours to fix</label><input id="ce_fix" type="number" step="0.5" title="Breakdowns and call-outs"></div><div><button class="mini pri2" id="ce_add">Add to log</button></div></div>
      <div class="box2" style="margin-top:8px"><table><thead><tr><th>Date</th><th>What</th><th>Unit</th><th>Notes</th><th>By</th><th></th></tr></thead><tbody>
      ${c.ev.length ? c.ev.map((e) => `<tr><td>${fd(e.event_date)}</td><td>${SERVICE.includes(e.kind) ? `<b style="color:#B8470F">${esc(e.kind)}</b>` : esc(e.kind)}</td><td>${esc(e.unit || '')}</td><td>${esc(e.notes || '')}${e.hours_to_fix != null ? ` <span class="small muted">(${e.hours_to_fix}h to fix)</span>` : ''}</td><td class="small">${esc(e.logged_by || '')}</td>
        <td>${SERVICE.includes(e.kind) ? (e.resolved ? `<span class="small" style="color:#1b7f4b">Resolved ${fd(e.resolved_at)}</span>` : `<button class="mini" data-res="${e.id}">Mark resolved</button>`) : ''} <button class="mini" data-dele="${e.id}">✕</button></td></tr>`).join('') : '<tr><td colspan="6" class="empty">Nothing logged yet.</td></tr>'}
      </tbody></table></div><span id="cp_msg" class="small"></span></div>`;
    api('hire_agreements?select=id,ref,status,signed_at,signed_name,start_date,units&customer=ilike.' + encodeURIComponent(c.name.replace(/[%*,()]/g, ' ').trim()) + '&order=id.desc').then((D) => { const b = $('cp_docs'); if (!b) return;
      b.className = ''; b.innerHTML = D.length ? `<table><thead><tr><th>Agreement</th><th>Units</th><th>Start</th><th>Status</th><th>Signed</th></tr></thead><tbody>${D.map((d) => `<tr><td><a href="#/p-agreements?a=${d.id}"><b>${esc(d.ref)}</b></a></td><td>${esc((d.units || []).map((u) => u.unit || 'TBC').join(', '))}</td><td>${fd(d.start_date)}</td><td>${esc(d.status)}</td><td>${d.signed_at ? fd(d.signed_at) + ' by ' + esc(d.signed_name || '') : '–'}</td></tr>`).join('')}</tbody></table>` : '<div class="hint">No hire agreements yet.</div>'; }).catch(() => { const b = $('cp_docs'); if (b) b.textContent = 'Could not load agreements.'; });
    const say = (t, ok) => { $('cp_msg').innerHTML = `<span style="color:${ok ? '#1b7f4b' : '#b3261e'}">${esc(t)}</span>`; };
    const re = async () => { await load(); draw(el); };
    $('cp_close').onclick = () => { OPEN = null; p.innerHTML = ''; };
    $('ct_add').onclick = async () => { const tt = $('ct_t').value.trim(); if (!tt) { say('Say what needs doing.'); return; } try { await api('crm_tasks', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ customer: c.name, title: tt, due_date: $('ct_d').value || null, assigned_to: $('ct_w').value || ME.email || null, created_by: ME.email || null }) }); await re(); } catch (e) { say('Could not add: ' + e.message); } };
    p.querySelectorAll('[data-cdone]').forEach((b) => (b.onclick = async () => { try { await api('crm_tasks?id=eq.' + b.dataset.cdone, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'Done', done_at: new Date().toISOString(), done_by: ME.email || null }) }); await re(); } catch (e) { say(e.message); } }));
    wireApp(c, el, say, re);
    $('cp_save').onclick = async () => { try { await api('crm_customers?on_conflict=name', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ name: c.name, sector: $('cp_sector').value || null, account_manager: $('cp_am').value.trim() || null, rate_review_date: $('cp_rr').value || null, notes: $('cp_notes').value.trim() || null, address: addrRead('cp_addr'), trading_address: addrRead('cp_taddr'), status: $('cp_st').value || null, payment_terms: $('cp_pt').value.trim() || null, credit_limit: $('cp_cl').value === '' ? null : +$('cp_cl').value, vat_no: $('cp_vat').value.trim() || null, company_no: $('cp_co').value.trim() || null, phone: $('cp_ph').value.trim() || null, email: $('cp_em').value.trim() || null, invoice_email: $('cp_ie').value.trim() || null, updated_at: new Date().toISOString() }) }); await re(); } catch (e) { say('Could not save: ' + e.message); } };
    $('cn_add').onclick = async () => { const n = $('cn_name').value.trim(); if (!n) { say('Enter a name.'); return; } try { await api('crm_contacts', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ customer: c.name, name: n, kind: $('cn_kind').value || null, role: $('cn_role').value.trim() || null, email: $('cn_email').value.trim() || null, phone: $('cn_phone').value.trim() || null }) }); await re(); } catch (e) { say('Could not add: ' + e.message); } };
    $('ce_add').onclick = async () => { try { await api('crm_events', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ customer: c.name, event_date: $('ce_date').value || today(), kind: $('ce_kind').value, unit: $('ce_unit').value.trim() || null, notes: $('ce_notes').value.trim() || null, hours_to_fix: $('ce_fix').value === '' ? null : +$('ce_fix').value, logged_by: who }) }); await re(); } catch (e) { say('Could not add: ' + e.message); } };
    p.querySelectorAll('[data-res]').forEach((b) => b.onclick = async () => { try { await api('crm_events?id=eq.' + b.dataset.res, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ resolved: true, resolved_at: today() }) }); await re(); } catch (e) { say(e.message); } });
    p.querySelectorAll('[data-dele]').forEach((b) => b.onclick = async () => { if (!confirm('Delete this log entry?')) return; try { await api('crm_events?id=eq.' + b.dataset.dele, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); await re(); } catch (e) { say(e.message); } });
    p.querySelectorAll('[data-delp]').forEach((b) => b.onclick = async () => { if (!confirm('Delete this contact?')) return; try { await api('crm_contacts?id=eq.' + b.dataset.delp, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); await re(); } catch (e) { say(e.message); } });
  }
})();
