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
  let PAGE = null, PTAB = 'overview', PALL = [], DOCS = [], CON = [], REV = [], CUS = [], PPL = [], EV = [], OPEN = null, Q = '', TASKS = [], APPS = [], STAFF = [], PIPE = [], ME = { email: '', name: '' }, TF = 'mine';
  const STATUS = ['Prospect', 'Applied', 'Active', 'On hold', 'Closed'], KINDP = ['Sales / orders', 'Accounts & invoices', 'Operations / site', 'Director', 'Other'];
  const TERMS = ['30 days end of month', '30 days from invoice', '14 days', '7 days', 'Pro forma – payment up front'];
  const whoName = (e) => { const s = STAFF.find((x) => x.email && e && x.email.toLowerCase() === String(e).toLowerCase()); return s ? s.name || s.email : e || ''; };
  const mine = (e) => !!e && (String(e).toLowerCase() === ME.email.toLowerCase() || (ME.name && String(e).toLowerCase() === ME.name.toLowerCase()));
  const accLink = (a) => location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '') + 'account/#' + a.token;

  async function load() {
    [CON, REV, CUS, PPL, EV, TASKS, APPS, STAFF, PIPE] = await Promise.all([all('contracts', 'end_date.asc.nullslast'), all('hire_customers', 'month.asc'), all('crm_customers', 'name.asc').catch(() => []), all('crm_contacts', 'name.asc').catch(() => []), all('crm_events', 'event_date.desc').catch(() => []),
      api('crm_tasks?select=*&order=due_date.asc.nullslast,id.asc').catch(() => []), api('customer_applications?select=id,token,customer,sent_to,payment_terms,credit_limit,status,data,signed_name,signed_position,signature,viewed_at,submitted_at,approved_at,approved_by,created_by,created_at&order=created_at.desc').catch(() => []),
      api('staff?select=name,email,role&order=name.asc').catch(() => []), api('pipeline?select=id,ref,customer,division,stage,owner,next_action,next_action_date&stage=not.in.(Won,Lost)&next_action_date=not.is.null').catch(() => [])]);
    [PALL, DOCS] = await Promise.all([api('pipeline?select=id,customer,division,stage,owner,qty,weekly_rate,sale_value,won_at,lost_at,created_at').catch(() => []), api('crm_documents?select=id,customer,kind,name,expires&expires=not.is.null&order=expires.asc').catch(() => [])]);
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
    const ck = new URLSearchParams(location.hash.split('?')[1] || '').get('c');
    PAGE = ck || null; if (PAGE) { await cpage(el, PAGE); return; }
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
      '<div style="margin:-4px 0 10px"><a class="mini" style="text-decoration:none" href="#/p-xerosync">⇩ Bring in invoicing details from Xero</a></div>' +
      X.tiles([
        (() => { const L2 = allFollow().filter((x) => mine(x.who) && x.due && x.due <= t); return { l: 'My follow-ups due', v: L2.length, s: 'today or earlier', c: L2.length ? 'o' : '' }; })(),
        (() => { const L2 = allFollow().filter((x) => x.due && x.due < t); return { l: 'Overdue follow-ups', v: L2.length, s: 'everyone', c: L2.length ? 'r' : '' }; })(),
        { l: 'Account forms', v: APPS.filter((a) => a.status === 'Submitted').length, s: APPS.filter((a) => a.status === 'Sent').length + ' sent, waiting for the customer', c: APPS.some((a) => a.status === 'Submitted') ? 'o' : '' },
        { l: 'Customers billed ' + (L ? new Date(L + '-01').toLocaleDateString('en-GB', { month: 'short' }) : ''), v: C.filter((c) => c.rev[L]).length, s: gbp(totL) + ' hire revenue' },
        { l: 'Contracts ending in 90 days', v: due90.length, s: gbp(due90.reduce((x, c) => x + +c.monthly_rate, 0)) + ' a month', c: due90.length ? 'o' : '' },
        { l: 'Renewals not started', v: notStarted.length, s: 'ending within 6 months', c: notStarted.length ? 'r' : '' },
        { l: 'Rate reviews due', v: reviews.length, s: 'in the next 90 days' },
        { l: 'Service events this month', v: sNow.n, s: 'last month ' + sPrev.n + (sNow.fix != null ? ' · avg fix ' + sNow.fix.toFixed(1) + 'h' : '') },
        { l: 'Open service issues', v: openIssues.length, s: 'not marked resolved', c: openIssues.length ? 'r' : '' },
        (() => { const L2 = DOCS.filter((d) => d.expires <= addDays(t, 30)); return { l: 'Documents expiring', v: L2.length, s: L2.length ? L2.slice(0, 2).map((d) => esc(d.customer) + ' – ' + esc(d.kind || d.name)).join(', ') : 'none in the next 30 days', c: L2.some((d) => d.expires < t) ? 'r' : L2.length ? 'o' : '' }; })()]) +
      followUps() + appsCard() + reportCard() +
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
    el.querySelectorAll('#cr_fu [data-open], .card [data-open]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); openCust(a.dataset.open, a.textContent); })); }

  function wire(el, C) {
    const say = (id, t, ok) => { const m = $(id); if (m) m.innerHTML = `<span style="color:${ok ? '#1b7f4b' : '#b3261e'}">${esc(t)}</span>`; };
    $('cr_q').oninput = (e) => { Q = e.target.value; clearTimeout(window.__crq); window.__crq = setTimeout(() => { draw(el); const i = $('cr_q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); };
    el.querySelectorAll('[data-open]').forEach((a) => a.onclick = (e) => { e.preventDefault(); openCust(a.dataset.open, a.textContent); });
    el.querySelectorAll('[data-rs]').forEach((s) => s.onchange = async () => { try { await api('contracts?id=eq.' + s.dataset.rs, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ renewal_status: s.value || null }) }); say('cr_rmsg', 'Saved ✓', 1); await load(); } catch (e) { say('cr_rmsg', 'Could not save: ' + e.message); } });
    el.querySelectorAll('[data-rn]').forEach((i) => i.onchange = async () => { try { await api('contracts?id=eq.' + i.dataset.rn, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ renewal_notes: i.value.trim() || null }) }); say('cr_rmsg', 'Saved ✓', 1); await load(); } catch (e) { say('cr_rmsg', 'Could not save: ' + e.message); } });
    $('cr_new').onclick = async () => { const n = (prompt('Customer name, as on their invoices') || '').trim(); if (!n) return; try { await api('crm_customers', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ name: n }) }); openCust(key(n), n); } catch (e) { say('cr_msg', 'Could not add: ' + e.message); } };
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
    p.innerHTML = `<div class="card" style="margin-top:10px;${PAGE ? '' : 'border:2px solid #164698'}"><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">${PAGE ? 'Account details, contacts, credit account and service log' : esc(c.name)}</h3>${PAGE ? '' : '<button class="mini" id="cp_close">Close</button>'}</div>
      <div class="form" style="margin-top:8px"><div><label>Sector</label><select id="cp_sector"><option value=""></option>${SECTORS.map((s) => `<option ${s === cr.sector ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
        <div><label>Account owner <span class="small muted">– our end</span></label><select id="cp_am"><option value=""></option>${[...new Set([...STAFF.map((x) => x.name || x.email), cr.account_manager].filter(Boolean))].map((n) => `<option ${n === cr.account_manager ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
        <div><label>Account status</label><select id="cp_st">${STATUS.map((x) => `<option ${x === (cr.status || 'Active') ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div><label>Payment terms</label><input id="cp_pt" list="cp_ptl" value="${esc(cr.payment_terms || '')}" placeholder="e.g. 30 days end of month"><datalist id="cp_ptl">${TERMS.map((x) => `<option value="${x}">`).join('')}</datalist></div>
        <div><label>Credit limit £</label><input id="cp_cl" type="number" step="500" value="${cr.credit_limit ?? ''}"></div><div><label>VAT no.</label><input id="cp_vat" value="${esc(cr.vat_no || '')}"></div><div><label>Next rate review</label><input id="cp_rr" type="date" value="${esc(cr.rate_review_date || '')}"></div>
        <div><label>Hire invoices</label><select id="cp_hg">${[['customer', 'One invoice for all their hires'], ['contract', 'One invoice per contract'], ['unit', 'One invoice per unit']].map(([k, t]) => `<option value="${k}" ${k === (cr.hire_invoice_grouping || 'customer') ? 'selected' : ''}>${t}</option>`).join('')}</select></div><div><label>PO no. for invoices</label><input id="cp_po" value="${esc(cr.po_number || '')}"></div>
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
    const re = async () => { await load(); if (PAGE) await cpage(el, PAGE); else draw(el); };
    if ($('cp_close')) $('cp_close').onclick = () => { OPEN = null; p.innerHTML = ''; };
    $('ct_add').onclick = async () => { const tt = $('ct_t').value.trim(); if (!tt) { say('Say what needs doing.'); return; } try { await api('crm_tasks', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ customer: c.name, title: tt, due_date: $('ct_d').value || null, assigned_to: $('ct_w').value || ME.email || null, created_by: ME.email || null }) }); await re(); } catch (e) { say('Could not add: ' + e.message); } };
    p.querySelectorAll('[data-cdone]').forEach((b) => (b.onclick = async () => { try { await api('crm_tasks?id=eq.' + b.dataset.cdone, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'Done', done_at: new Date().toISOString(), done_by: ME.email || null }) }); await re(); } catch (e) { say(e.message); } }));
    wireApp(c, el, say, re);
    $('cp_save').onclick = async () => { try { await api('crm_customers?on_conflict=name', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ name: c.name, sector: $('cp_sector').value || null, account_manager: $('cp_am').value.trim() || null, rate_review_date: $('cp_rr').value || null, notes: $('cp_notes').value.trim() || null, address: addrRead('cp_addr'), trading_address: addrRead('cp_taddr'), status: $('cp_st').value || null, payment_terms: $('cp_pt').value.trim() || null, credit_limit: $('cp_cl').value === '' ? null : +$('cp_cl').value, vat_no: $('cp_vat').value.trim() || null, company_no: $('cp_co').value.trim() || null, phone: $('cp_ph').value.trim() || null, email: $('cp_em').value.trim() || null, invoice_email: $('cp_ie').value.trim() || null, hire_invoice_grouping: $('cp_hg').value, po_number: $('cp_po').value.trim() || null, updated_at: new Date().toISOString() }) }); await re(); } catch (e) { say('Could not save: ' + e.message); } };
    $('cn_add').onclick = async () => { const n = $('cn_name').value.trim(); if (!n) { say('Enter a name.'); return; } try { await api('crm_contacts', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ customer: c.name, name: n, kind: $('cn_kind').value || null, role: $('cn_role').value.trim() || null, email: $('cn_email').value.trim() || null, phone: $('cn_phone').value.trim() || null }) }); await re(); } catch (e) { say('Could not add: ' + e.message); } };
    $('ce_add').onclick = async () => { try { await api('crm_events', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ customer: c.name, event_date: $('ce_date').value || today(), kind: $('ce_kind').value, unit: $('ce_unit').value.trim() || null, notes: $('ce_notes').value.trim() || null, hours_to_fix: $('ce_fix').value === '' ? null : +$('ce_fix').value, logged_by: who }) }); await re(); } catch (e) { say('Could not add: ' + e.message); } };
    p.querySelectorAll('[data-res]').forEach((b) => b.onclick = async () => { try { await api('crm_events?id=eq.' + b.dataset.res, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ resolved: true, resolved_at: today() }) }); await re(); } catch (e) { say(e.message); } });
    p.querySelectorAll('[data-dele]').forEach((b) => b.onclick = async () => { if (!confirm('Delete this log entry?')) return; try { await api('crm_events?id=eq.' + b.dataset.dele, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); await re(); } catch (e) { say(e.message); } });
    p.querySelectorAll('[data-delp]').forEach((b) => b.onclick = async () => { if (!confirm('Delete this contact?')) return; try { await api('crm_contacts?id=eq.' + b.dataset.delp, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); await re(); } catch (e) { say(e.message); } });
  }

  // =====================================================================================
  // THE CUSTOMER PAGE – everything about one customer in one place: what they have on hire, what they've
  // been quoted, what they owe, every call / email / meeting, their documents, and the account details.
  // =====================================================================================
  const openCust = (k, name) => { const h = '#/p-crm?c=' + encodeURIComponent(k); if (name) sessionStorage.setItem('ct_cname_' + k, String(name).trim()); if (location.hash === h) X.routes['p-crm']($('main')); else location.hash = h; };
  const ACT = ['Call', 'Email', 'Meeting', 'Site visit', 'Note', 'Rate review'];
  const DOCK = ['Motor insurance', 'Insurance certificate', 'O-licence', 'Signed hire agreement', 'Credit application', 'Terms of business', 'Purchase order', 'Other'];
  let PX = { k: null };   // the extra data for the open customer page
  const xeroCall = async (action, body) => { const s = await X.session(), cfg = window.SUPABASE_CONFIG;
    const r = await fetch(cfg.url + '/functions/v1/xero', { method: 'POST', headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ action }, body || {})) });
    const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(j.error || 'Xero ' + r.status); return j; };
  const fileOpen = async (path) => { const w = window.open('', '_blank');
    try { const ss = await X.session(), cfg = window.SUPABASE_CONFIG, r = await fetch(cfg.url + '/storage/v1/object/authenticated/inspections/' + path, { headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token } });
      if (!r.ok) throw new Error('not found'); const u = URL.createObjectURL(await r.blob()); if (w) w.location.href = u; else window.open(u, '_blank'); } catch (e) { if (w) w.close(); alert('Could not open the file.'); } };
  const qVal = (q) => { const t = q.totals || {}; return q.division === 'sales' ? { s: +t.sale || 0, m: 0, txt: gbp(+t.sale || 0) } : { s: 0, m: +t.monthly || 0, c: +t.contract || 0, txt: gbp(+t.weekly || 0) + ' a week' + (t.contract ? ' · ' + gbp(+t.contract) + ' contract' : '') }; };
  const QOPEN = ['Draft', 'Sent', 'Viewed'], qWon = (q) => ['Accepted', 'Signed', 'Won', 'Invoiced', 'Paid'].includes(q.status) || !!q.signed_at || !!q.accepted_at;

  async function loadPage(c) {
    const nm = c.name, k = c.k, by = (rows) => rows.filter((x) => key(x.customer) === k);
    const [qs, pl, inv, docs, ags] = await Promise.all([
      api('quotes?select=id,ref,version,status,division,customer,contact_name,quote_date,valid_until,totals,linked_id,sent_at,accepted_at,signed_at,signed_name,pipeline_id,created_at&order=id.desc').catch(() => []),
      api('pipeline?select=id,ref,customer,division,stage,owner,kit,qty,weekly_rate,term_months,sale_value,next_action,next_action_date,won_at,lost_at,lost_reason,created_at&order=id.desc').catch(() => []),
      api('invoices?select=id,number,reference,status,issue_date,due_date,total,amount_due,customer,kind&order=issue_date.desc').catch(() => []),
      api('crm_documents?select=*&order=created_at.desc').catch(() => []),
      api('hire_agreements?select=id,ref,status,signed_at,signed_name,start_date,units,customer&order=id.desc').catch(() => [])]);
    const [hl, xi] = await Promise.all([api('hire_invoice_lines?select=invoice_no,invoice_date,customer,unit,kind,net&order=invoice_date.desc').catch(() => []), api('xero_invoices?select=number,gross,amount_due,status,due_date').catch(() => [])]);
    const hm = new Map(); by(hl).forEach((l) => { const x = hm.get(l.invoice_no) || { no: l.invoice_no, date: l.invoice_date, net: 0, units: new Set() }; x.net += +l.net || 0; if (l.unit) x.units.add(l.unit); hm.set(l.invoice_no, x); });
    const xm = new Map(xi.map((x) => [String(x.number), x]));
    const hinv = [...hm.values()].sort((a, b) => (a.date < b.date ? 1 : -1)).map((x) => Object.assign(x, { xero: xm.get(String(x.no)) || null }));
    PX = { k, q: by(qs), pl: by(pl), inv: by(inv), docs: by(docs), ags: by(ags), hinv, xero: PX.k === k ? PX.xero : undefined, name: nm };
  }

  async function cpage(el, k) {
    const C = customers(); let c = C.find((x) => x.k === k);
    if (!c) c = { k, name: sessionStorage.getItem('ct_cname_' + k) || k, rev: {}, cons: [], ev: [], ppl: [], tasks: [], apps: [] };
    if (PX.k !== k) PTAB = 'overview';
    el.innerHTML = X.head(esc(c.name), 'Customer') + '<div class="empty">Loading…</div>';
    await loadPage(c);
    const t = today(), cr = c.crm || {}, months = [...new Set(REV.map((r) => r.month))].sort().slice(-12), rev12 = months.reduce((a, m) => a + (c.rev[m] || 0), 0);
    const onHire = c.cons.reduce((a, x) => a + (+x.monthly_rate || 0), 0), openQ = PX.q.filter((q) => QOPEN.includes(q.status) && (!q.valid_until || q.valid_until >= t));
    const openM = openQ.filter((q) => q.division !== 'sales').reduce((a, q) => a + qVal(q).m, 0), openS = openQ.filter((q) => q.division === 'sales').reduce((a, q) => a + qVal(q).s, 0);
    const nextT = c.tasks.filter((x) => x.status === 'Open').sort((a, b) => (a.due_date || '9999') < (b.due_date || '9999') ? -1 : 1)[0];
    const lastC = c.ev.filter((e) => !SERVICE.includes(e.kind))[0];
    const hx = (PX.hinv || []).map((i) => i.xero).filter((x) => x && x.status !== 'Paid'), owedP = PX.inv.reduce((a, x) => a + (+x.amount_due || 0), 0) + hx.reduce((a, x) => a + (+x.amount_due || 0), 0), overP = PX.inv.filter((x) => +x.amount_due > 0 && x.due_date && x.due_date < t).reduce((a, x) => a + (+x.amount_due || 0), 0) + hx.filter((x) => x.due_date && x.due_date < t).reduce((a, x) => a + (+x.amount_due || 0), 0);
    const expDocs = PX.docs.filter((d) => d.expires && d.expires <= addDays(t, 30));
    const pill = cr.status ? `<span class="pill ${cr.status === 'Active' ? 'g' : cr.status === 'Prospect' || cr.status === 'Applied' ? 'a' : ''}">${esc(cr.status)}</span>` : '';
    const tl = [
      { l: 'On hire now', v: gbp(onHire), s: c.cons.length ? c.cons.length + ' unit' + (c.cons.length === 1 ? '' : 's') + ' · ' + gbp(onHire * 12) + ' a year' : 'nothing on hire', c: onHire ? 'g' : '' },
      { l: 'Hire revenue, 12 months', v: gbp(rev12), s: months.length ? 'from hire invoices, ' + new Date(months[0] + '-01').toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }) + ' on' : 'no billing yet' },
      { l: 'Open quotes', v: openQ.length, s: [openM ? gbp(openM) + ' a month hire' : '', openS ? gbp(openS) + ' sales' : ''].filter(Boolean).join(' · ') || 'none open', c: openQ.length ? 'o' : '' },
      { l: 'Owed to us', v: PX.xero && PX.xero.contact ? gbp(+PX.xero.outstanding || 0) : gbp(owedP), s: (() => { const o = PX.xero && PX.xero.contact ? +PX.xero.overdue || 0 : overP; return o ? gbp(o) + ' overdue' : PX.xero && PX.xero.contact ? 'from Xero, nothing overdue' : 'nothing overdue'; })(), c: (PX.xero && PX.xero.contact ? +PX.xero.overdue : overP) ? 'r' : '' },
      { l: 'Next follow-up', v: nextT ? (nextT.due_date ? fd(nextT.due_date) : 'No date') : '–', s: nextT ? esc(nextT.title).slice(0, 44) : 'nothing booked', c: nextT && nextT.due_date && nextT.due_date < t ? 'r' : '' },
      { l: 'Last contact', v: lastC ? fd(lastC.event_date) : '–', s: lastC ? esc(lastC.kind) + (lastC.contact ? ' with ' + esc(lastC.contact) : '') : 'nothing logged', c: !lastC || lastC.event_date < addDays(t, -60) ? 'o' : '' }];
    el.innerHTML = `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:4px"><a href="#/p-crm" class="mini" style="text-decoration:none">← Customers</a></div>` +
      X.head(esc(c.name) + ' ' + pill, [cr.sector, cr.account_manager ? 'Account owner: ' + cr.account_manager : 'No account owner set', cr.payment_terms, cr.credit_limit != null ? 'credit limit ' + gbp(+cr.credit_limit) : ''].filter(Boolean).map(esc).join(' · ')) +
      `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 10px"><a class="mini pri2" style="text-decoration:none" href="#/p-quotes?div=hire&cust=${encodeURIComponent(c.name)}">+ Hire quote</a><a class="mini pri2" style="text-decoration:none" href="#/p-quotes?div=sales&cust=${encodeURIComponent(c.name)}">+ Sales quote</a>
        <button class="mini" id="cx_log">+ Log a call, email or meeting</button><button class="mini" id="cx_mail">✉ Email</button><button class="mini" id="cx_task">+ Follow-up</button><button class="mini" id="cx_doc">+ Document</button></div>` +
      X.tiles(tl) + (expDocs.length ? `<div class="card" style="border-left:4px solid #F15C16"><b>Documents expiring:</b> ${expDocs.map((d) => `${esc(d.kind || d.name)} – ${d.expires < t ? '<b style="color:#b3261e">expired ' + fd(d.expires) + '</b>' : 'expires ' + fd(d.expires)}`).join(' · ')}</div>` : '') +
      `<div id="cx_ins"></div><div id="cx_box"></div><div id="cx_tabs"></div>`;
    const tabs = [['overview', 'Overview'], ['activity', 'Activity (' + timeline(c).length + ')'], ['quotes', 'Quotes & deals (' + PX.q.length + ')'], ['hire', 'Contracts & agreements'], ['money', 'Invoices & balance'], ['docs', 'Documents (' + PX.docs.length + ')'], ['details', 'Details & contacts']];
    const R = { overview: tabOverview, activity: tabActivity, quotes: tabQuotes, hire: tabHire, money: tabMoney, docs: tabDocs, details: (p) => { p.innerHTML = '<div id="cr_panel"></div>'; panel(el, c); } };
    const host = $('cx_tabs'), draw2 = () => { host.innerHTML = `<div class="pv-tabs">${tabs.map(([id, l]) => `<button data-t="${id}" class="${id === PTAB ? 'on' : ''}">${l}</button>`).join('')}</div><div class="pv-pane" id="cx_pane"></div>`;
      host.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { PTAB = b.dataset.t; draw2(); })); try { R[PTAB]($('cx_pane'), c, el); } catch (e) { $('cx_pane').innerHTML = '<div class="hint">Could not draw this tab: ' + esc(e.message) + '</div>'; } };
    draw2();
    const re = async () => { await load(); await cpage(el, k); };
    if (X.insurance) X.insurance.card($('cx_ins'), c.name, re);
    $('cx_log').onclick = () => logBox(c, re); $('cx_mail').onclick = () => mailBox(c, re, null); $('cx_task').onclick = () => taskBox(c, re); $('cx_doc').onclick = () => { PTAB = 'docs'; draw2(); setTimeout(() => { const f = $('dc_file'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 50); };
    if (PX.xero === undefined) { PX.xero = null; xeroCall('customer', { name: c.name }).then((x) => { PX.xero = x; if (PAGE === k && x.connected && x.contact) cpage(el, k); }).catch(() => { PX.xero = { connected: false, error: true }; }); }
  }

  // ---- quick boxes above the tabs: log an activity, write an email, book a follow-up ----
  const boxCard = (title, inner) => `<div class="card" style="border:2px solid #164698"><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">${title}</h3><button class="mini" id="bx_x">Close</button></div>${inner}<span id="bx_m" class="small"></span></div>`;
  const contactOpts = (c, sel) => `<option value=""></option>${c.ppl.map((x) => `<option ${x.name === sel ? 'selected' : ''} value="${esc(x.name)}">${esc(x.name)}${x.kind ? ' – ' + esc(x.kind) : ''}</option>`).join('')}`;
  const staffOpts = () => STAFF.map((x) => `<option value="${esc(x.email || x.name)}" ${mine(x.email) ? 'selected' : ''}>${esc(x.name || x.email)}</option>`).join('') || `<option value="${esc(ME.email)}">Me</option>`;
  const bxSay = (t) => { const m = $('bx_m'); if (m) m.innerHTML = `<span style="color:#b3261e">${esc(t)}</span>`; };
  const meWho = () => ME.name || ME.email || '';
  function logBox(c, re, kind) {
    const b = $('cx_box'); b.innerHTML = boxCard('Log a call, email or meeting', `<div class="form" style="margin-top:8px;grid-template-columns:1fr .9fr 1.3fr 1fr">
      <div><label>What</label><select id="lg_k">${ACT.map((k) => `<option ${k === (kind || 'Call') ? 'selected' : ''}>${k}</option>`).join('')}</select></div><div><label>In or out</label><select id="lg_d"><option value="out">We contacted them</option><option value="in">They contacted us</option></select></div>
      <div><label>With</label><select id="lg_c">${contactOpts(c)}</select></div><div><label>Date</label><input id="lg_dt" type="date" value="${today()}"></div>
      <div style="grid-column:span 4"><label>Subject</label><input id="lg_s" placeholder="e.g. Bitumen tanker for July – pricing"></div>
      <div style="grid-column:span 4"><label>What was said</label><textarea id="lg_n" rows="3" style="width:100%"></textarea></div>
      <div style="grid-column:span 2"><label>Outcome</label><input id="lg_o" placeholder="e.g. Wants a revised quote on 12 months"></div><div><label>Follow up on <span class="small muted">(optional)</span></label><input id="lg_f" type="date"></div><div><label>Who follows up</label><select id="lg_w">${staffOpts()}</select></div>
      <div><button class="mini pri2" id="lg_save">Save to activity</button></div></div>`);
    $('bx_x').onclick = () => { b.innerHTML = ''; }; b.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('lg_save').onclick = async () => { const n = $('lg_n').value.trim(), s = $('lg_s').value.trim(); if (!n && !s) { bxSay('Add a subject or what was said.'); return; }
      try { await api('crm_events', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ customer: c.name, event_date: $('lg_dt').value || today(), kind: $('lg_k').value, direction: $('lg_d').value, contact: $('lg_c').value || null, subject: s || null, notes: n || null, outcome: $('lg_o').value.trim() || null, logged_by: meWho() }) });
        if ($('lg_f').value) await api('crm_tasks', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ customer: c.name, title: $('lg_o').value.trim() || ('Follow up: ' + (s || $('lg_k').value)), due_date: $('lg_f').value, assigned_to: $('lg_w').value || ME.email || null, created_by: ME.email || null }) });
        PTAB = 'activity'; await re(); } catch (e) { bxSay('Could not save: ' + e.message); } };
  }
  function mailBox(c, re, who) {
    const P = who ? c.ppl.find((x) => x.name === who) : c.ppl.find((x) => x.email && x.kind === 'Sales / orders') || c.ppl.find((x) => x.email), cr = c.crm || {};
    const b = $('cx_box'); b.innerHTML = boxCard('Email ' + esc(c.name), `<div class="form" style="margin-top:8px;grid-template-columns:1.2fr 1.6fr">
      <div><label>To</label><select id="ml_c">${c.ppl.filter((x) => x.email).map((x) => `<option value="${esc(x.email)}" data-n="${esc(x.name)}" ${P && x.name === P.name ? 'selected' : ''}>${esc(x.name)} – ${esc(x.email)}</option>`).join('')}${cr.email ? `<option value="${esc(cr.email)}" data-n="">${esc(cr.email)} (main)</option>` : ''}${cr.invoice_email ? `<option value="${esc(cr.invoice_email)}" data-n="">${esc(cr.invoice_email)} (invoices)</option>` : ''}<option value="">Someone else…</option></select></div>
      <div><label>Email address</label><input id="ml_to" placeholder="name@company.co.uk"></div>
      <div style="grid-column:span 2"><label>Subject</label><input id="ml_s"></div><div style="grid-column:span 2"><label>Message</label><textarea id="ml_b" rows="7" style="width:100%">Hello${P ? ' ' + esc(String(P.name).split(' ')[0]) : ''},\n\n\n\nKind regards,\n${esc(ME.name || '')}\nCompton Tankers · 01525 371 707</textarea></div>
      <div style="grid-column:span 2;display:flex;gap:8px;align-items:center"><button class="mini pri2" id="ml_go">Open in Outlook and log it</button><span class="small muted">Opens the email in your mail program to send, and saves a copy to this customer's activity.</span></div></div>`);
    const sync = () => { const o = $('ml_c').selectedOptions[0]; $('ml_to').value = o ? o.value : ''; $('ml_to').parentElement.style.display = o && !o.value ? '' : 'none'; };
    $('ml_c').onchange = sync; sync(); $('bx_x').onclick = () => { b.innerHTML = ''; }; b.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('ml_go').onclick = async () => { const to = $('ml_to').value.trim(), s = $('ml_s').value.trim(), body = $('ml_b').value; if (!to) { bxSay('Who is it to?'); return; } if (!s) { bxSay('Add a subject.'); return; }
      const o = $('ml_c').selectedOptions[0], nm = (o && o.dataset.n) || to;
      location.href = 'mailto:' + encodeURIComponent(to).replace(/%40/g, '@') + '?subject=' + encodeURIComponent(s) + '&body=' + encodeURIComponent(body);
      try { await api('crm_events', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ customer: c.name, event_date: today(), kind: 'Email', direction: 'out', contact: nm, subject: s, notes: body.slice(0, 4000), logged_by: meWho() }) }); PTAB = 'activity'; await re(); } catch (e) { bxSay('The email opened but could not be logged: ' + e.message); } };
  }
  function taskBox(c, re) {
    const b = $('cx_box'); b.innerHTML = boxCard('New follow-up', `<div class="form" style="margin-top:8px;grid-template-columns:2fr 1fr 1.2fr auto;align-items:end"><div><label>What needs doing</label><input id="tk_t" placeholder="e.g. Call about rate review"></div><div><label>By</label><input id="tk_d" type="date" value="${addDays(today(), 1)}"></div><div><label>Who</label><select id="tk_w">${staffOpts()}</select></div><div><button class="mini pri2" id="tk_add">Add</button></div></div>`);
    $('bx_x').onclick = () => { b.innerHTML = ''; };
    $('tk_add').onclick = async () => { const tt = $('tk_t').value.trim(); if (!tt) { bxSay('Say what needs doing.'); return; } try { await api('crm_tasks', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ customer: c.name, title: tt, due_date: $('tk_d').value || null, assigned_to: $('tk_w').value || ME.email || null, created_by: ME.email || null }) }); await re(); } catch (e) { bxSay('Could not add: ' + e.message); } };
  }

  // ---- everything that has happened with the customer, newest first ----
  function timeline(c) {
    const L = [];
    c.ev.forEach((e) => L.push({ d: e.event_date, ts: e.created_at, ic: { Call: '📞', Email: '✉', Meeting: '🤝', 'Site visit': '📍', Note: '📝', 'Rate review': '💷' }[e.kind] || (SERVICE.includes(e.kind) ? '⚠' : '•'), what: esc(e.kind) + (e.contact ? (/^(Call|Email)$/.test(e.kind) ? (e.direction === 'in' ? ' from ' : ' to ') : ' with ') + esc(e.contact) : e.direction === 'in' && /^(Call|Email)$/.test(e.kind) ? ' received' : ''), sub: e.subject, body: e.notes, out: e.outcome, by: e.logged_by, svc: SERVICE.includes(e.kind), ev: e }));
    PX.q.forEach((q) => { const v = qVal(q).txt, r = `<a href="#/p-quotes?q=${q.id}">${esc(q.ref)}${q.version > 1 ? ' v' + q.version : ''}</a>`;
      L.push({ d: (q.created_at || q.quote_date || '').slice(0, 10), ic: '📄', what: (q.division === 'sales' ? 'Sales' : 'Hire') + ' quote ' + r + ' drafted', sub: v });
      if (q.sent_at) L.push({ d: q.sent_at.slice(0, 10), ic: '📤', what: 'Quote ' + r + ' sent', sub: v + (q.contact_name ? ' – to ' + q.contact_name : '') });
      if (q.signed_at || q.accepted_at) L.push({ d: (q.signed_at || q.accepted_at).slice(0, 10), ic: '✅', what: 'Quote ' + r + ' accepted', sub: v + (q.signed_name ? ' – signed by ' + q.signed_name : ''), good: true }); });
    c.tasks.forEach((x) => { if (x.status === 'Done' && x.done_at) L.push({ d: x.done_at.slice(0, 10), ic: '☑', what: 'Follow-up done', sub: x.title, by: whoName(x.done_by) }); });
    PX.ags.forEach((a) => { if (a.signed_at) L.push({ d: a.signed_at.slice(0, 10), ic: '✍', what: `Hire agreement <a href="#/p-agreements?a=${a.id}">${esc(a.ref)}</a> signed`, sub: a.signed_name ? 'by ' + a.signed_name : '', good: true }); });
    c.apps.forEach((a) => { if (a.submitted_at) L.push({ d: a.submitted_at.slice(0, 10), ic: '🏦', what: 'Credit account form filled in', sub: a.signed_name || '' }); if (a.approved_at && a.status === 'Approved') L.push({ d: a.approved_at.slice(0, 10), ic: '🏦', what: 'Credit account approved', sub: a.payment_terms + (a.credit_limit != null ? ', limit ' + gbp(+a.credit_limit) : ''), good: true }); });
    PX.docs.forEach((d) => L.push({ d: d.created_at.slice(0, 10), ic: '📎', what: 'Document added – ' + esc(d.kind || 'Other'), sub: d.name, by: d.uploaded_by }));
    return L.filter((x) => x.d).sort((a, b) => (a.d === b.d ? String(b.ts || '').localeCompare(String(a.ts || '')) : a.d < b.d ? 1 : -1));
  }
  const tlRow = (x) => `<div style="display:flex;gap:10px;padding:8px 0;border-bottom:1px solid #EEF0F4"><div style="width:84px;flex:none" class="small muted">${fd(x.d)}</div><div style="width:22px;flex:none;text-align:center">${x.ic}</div>
    <div style="flex:1;min-width:0"><b style="${x.svc ? 'color:#B8470F' : x.good ? 'color:#1b7f4b' : ''}">${x.what}</b>${x.sub ? ` <span>– ${esc(x.sub)}</span>` : ''}${x.body ? `<div class="small" style="white-space:pre-wrap;color:#44516A;margin-top:2px">${esc(String(x.body).length > 400 ? String(x.body).slice(0, 400) + '…' : x.body)}</div>` : ''}${x.out ? `<div class="small" style="margin-top:2px"><b>Outcome:</b> ${esc(x.out)}</div>` : ''}</div>
    <div class="small muted" style="flex:none;text-align:right">${esc(x.by || '')}${x.ev ? ` <a href="#" data-tdel="${x.ev.id}" title="Delete" style="color:#b3261e;margin-left:6px">✕</a>` : ''}</div></div>`;

  function tabOverview(p, c, el) {
    const t = today(), months = [...new Set(REV.map((r) => r.month))].sort().slice(-12), TL = timeline(c).slice(0, 8), open = c.tasks.filter((x) => x.status === 'Open');
    p.innerHTML = `<div class="grid2"><div class="card" style="margin:0"><h3>Hire revenue by month</h3><div class="hint">Invoiced hire from MCS.</div><div id="cx_rev" style="min-height:200px"></div></div>
      <div class="card" style="margin:0"><h3>Contacts</h3>${c.ppl.length ? c.ppl.map((x) => `<div style="display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid #EEF0F4"><div style="flex:1"><b>${esc(x.name)}</b>${x.role ? ' <span class="small muted">· ' + esc(x.role) + '</span>' : ''}${x.kind ? ` <span class="pill ${x.kind === 'Accounts & invoices' ? 'g' : ''}">${esc(x.kind)}</span>` : ''}<div class="small">${x.phone ? `<a href="tel:${esc(x.phone)}">${esc(x.phone)}</a>` : ''}${x.phone && x.email ? ' · ' : ''}${x.email ? esc(x.email) : ''}</div></div>
        ${x.email ? `<button class="mini" data-pmail="${esc(x.name)}">✉ Email</button>` : ''}${x.phone ? `<button class="mini" data-pcall="${esc(x.name)}">📞 Log call</button>` : ''}</div>`).join('') : '<div class="hint">No contacts yet – add them under Details & contacts.</div>'}</div></div>
      <div class="grid2" style="margin-top:12px"><div class="card" style="margin:0"><h3>Follow-ups</h3>${open.map((x) => `<div style="display:flex;gap:8px;align-items:center;padding:5px 0;border-bottom:1px solid #EEF0F4"><span class="small" style="min-width:84px;${x.due_date && x.due_date < t ? 'color:#b3261e;font-weight:600' : ''}">${x.due_date ? fd(x.due_date) : 'no date'}</span><span style="flex:1">${esc(x.title)} <span class="small muted">· ${esc(whoName(x.assigned_to))}</span></span><button class="mini" data-xdone="${x.id}">✓ Done</button></div>`).join('') || '<div class="hint">Nothing booked.</div>'}
        ${PX.pl.filter((d) => !['Won', 'Lost'].includes(d.stage) && d.next_action_date).map((d) => `<div style="display:flex;gap:8px;padding:5px 0;border-bottom:1px solid #EEF0F4"><span class="small" style="min-width:84px;${d.next_action_date < t ? 'color:#b3261e;font-weight:600' : ''}">${fd(d.next_action_date)}</span><span style="flex:1">${esc(d.next_action || 'Follow up')} <span class="small muted">· ${esc(d.ref || '')} ${esc(d.division === 'sales' ? 'sales' : 'hire')} deal</span></span></div>`).join('')}</div>
        <div class="card" style="margin:0"><h3>Recent activity</h3>${TL.length ? TL.map(tlRow).join('') : '<div class="hint">Nothing yet. Log calls, emails and meetings with the buttons above.</div>'}${TL.length ? '<a href="#" id="cx_all" class="small">See all activity →</a>' : ''}</div></div>`;
    const box = $('cx_rev');
    if (months.length && X.pv && X.pv.barChart && window.d3) X.pv.barChart(box, { labels: months.map((m) => new Date(m + '-01').toLocaleDateString('en-GB', { month: 'short' })), series: [{ name: 'Hire revenue', color: '#164698', vals: months.map((m) => c.rev[m] || 0) }], h: 200 });
    else box.innerHTML = months.some((m) => c.rev[m]) ? `<table><tbody>${months.map((m) => `<tr><td>${new Date(m + '-01').toLocaleDateString('en-GB', { month: 'short', year: '2-digit' })}</td><td class="n">${gbp(c.rev[m] || 0)}</td></tr>`).join('')}</tbody></table>` : '<div class="hint">No hire billed in the last 12 months.</div>';
    const re = async () => { await load(); await cpage(el, c.k); };
    p.querySelectorAll('[data-pmail]').forEach((b) => (b.onclick = () => mailBox(c, re, b.dataset.pmail)));
    p.querySelectorAll('[data-pcall]').forEach((b) => (b.onclick = () => { logBox(c, re, 'Call'); $('lg_c').value = b.dataset.pcall; }));
    p.querySelectorAll('[data-xdone]').forEach((b) => (b.onclick = async () => { await api('crm_tasks?id=eq.' + b.dataset.xdone, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'Done', done_at: new Date().toISOString(), done_by: ME.email || null }) }); await re(); }));
    wireTl(p, c, el); if ($('cx_all')) $('cx_all').onclick = (e) => { e.preventDefault(); PTAB = 'activity'; cpage(el, c.k); };
  }
  function wireTl(p, c, el) { p.querySelectorAll('[data-tdel]').forEach((a) => (a.onclick = async (e) => { e.preventDefault(); if (!confirm('Delete this entry?')) return; await api('crm_events?id=eq.' + a.dataset.tdel, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); await load(); await cpage(el, c.k); })); }
  let TLF = 'all';
  function tabActivity(p, c, el) {
    const F = { all: () => true, contact: (x) => !!x.ev && !x.svc, quotes: (x) => /quote/i.test(x.what), service: (x) => x.svc };
    const L = timeline(c), sel = L.filter(F[TLF] || F.all), b = (k, l) => `<button class="mini ${TLF === k ? 'pri2' : ''}" data-tlf="${k}">${l}</button>`;
    p.innerHTML = `<div class="card" style="margin:0"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${b('all', 'Everything')}${b('contact', 'Calls, emails & meetings')}${b('quotes', 'Quotes')}${b('service', 'Service issues')}</div>
      <div style="margin-top:8px">${sel.length ? sel.map(tlRow).join('') : '<div class="hint">Nothing here yet.</div>'}</div></div>`;
    p.querySelectorAll('[data-tlf]').forEach((x) => (x.onclick = () => { TLF = x.dataset.tlf; tabActivity(p, c, el); })); wireTl(p, c, el);
  }
  function tabQuotes(p, c) {
    const t = today(), D = PX.pl, won = D.filter((d) => d.stage === 'Won').length, lost = D.filter((d) => d.stage === 'Lost').length;
    const qWonN = PX.q.filter(qWon).length, qDone = PX.q.filter((q) => qWon(q) || ['Lost', 'Declined', 'Expired'].includes(q.status) || (QOPEN.includes(q.status) && q.valid_until && q.valid_until < t)).length;
    const st = (q) => qWon(q) ? '<span class="pill g">Accepted</span>' : QOPEN.includes(q.status) && q.valid_until && q.valid_until < t ? '<span class="pill">Expired</span>' : `<span class="pill ${q.status === 'Sent' ? 'a' : ''}">${esc(q.status)}</span>`;
    p.innerHTML = `<div class="card" style="margin:0"><div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><h3 style="margin:0">Quotes</h3><span class="small">${qDone ? `Won ${qWonN} of ${qDone} decided quotes (${Math.round(qWonN / qDone * 100)}%)` : ''}</span></div>
      <div class="box2" style="margin-top:8px"><table><thead><tr><th>Quote</th><th>Date</th><th>Type</th><th>Value</th><th>Status</th><th>Valid until</th></tr></thead><tbody>
      ${PX.q.length ? PX.q.map((q) => `<tr><td><a href="#/p-quotes?q=${q.id}"><b>${esc(q.ref || 'Draft')}</b>${q.version > 1 ? ' v' + q.version : ''}</a>${q.linked_id ? ' <span class="small muted">buy or hire</span>' : ''}</td><td>${fd(q.quote_date)}</td><td>${q.division === 'sales' ? 'Sale' : 'Hire'}</td><td>${qVal(q).txt}</td><td>${st(q)}</td><td>${fd(q.valid_until)}</td></tr>`).join('') : '<tr><td colspan="6" class="empty">No quotes yet.</td></tr>'}</tbody></table></div></div>
      <div class="card" style="margin-top:12px"><div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><h3 style="margin:0">Deals in the pipelines</h3><span class="small">${won + lost ? `Won ${won}, lost ${lost}` : ''}</span></div>
      <div class="box2" style="margin-top:8px"><table><thead><tr><th>Deal</th><th>What</th><th>Stage</th><th>Value</th><th>Owner</th><th>Next action</th></tr></thead><tbody>
      ${D.length ? D.map((d) => `<tr><td><a href="#/p-pipeline${d.division === 'sales' ? '?div=sales' : ''}">${esc(d.ref || '#' + d.id)}</a> <span class="small muted">${d.division === 'sales' ? 'sales' : 'hire'}</span></td><td>${esc(d.kit || '')}${d.qty > 1 ? ' × ' + d.qty : ''}</td><td>${d.stage === 'Won' ? '<span class="pill g">Won</span>' : d.stage === 'Lost' ? `<span class="pill">Lost</span>${d.lost_reason ? '<div class="small muted">' + esc(d.lost_reason) + '</div>' : ''}` : esc(d.stage)}</td>
        <td>${d.division === 'sales' ? (d.sale_value ? gbp(+d.sale_value) : '') : d.weekly_rate ? gbp(+d.weekly_rate * (d.qty || 1)) + ' a week' : ''}</td><td class="small">${esc(whoName(d.owner))}</td><td class="small">${d.next_action_date ? fd(d.next_action_date) + ' · ' : ''}${esc(d.next_action || '')}</td></tr>`).join('') : '<tr><td colspan="6" class="empty">No deals.</td></tr>'}</tbody></table></div></div>`;
  }
  function tabHire(p, c) {
    const tot = c.cons.reduce((t, x) => t + (+x.monthly_rate || 0), 0), t = today();
    p.innerHTML = `<div class="card" style="margin:0"><h3>On hire now</h3>${c.cons.length ? `<div class="box2"><table><thead><tr><th>Unit</th><th>Started</th><th>Ends</th><th>Renewal</th><th class="n">£ a month</th></tr></thead><tbody>${c.cons.map((x) => `<tr style="cursor:pointer" onclick="if(!event.target.closest('a'))location.hash='#/p-contract?ref=${encodeURIComponent(x.external_ref || '')}'"><td><b>${esc(x.unit)}</b>${x.external_ref ? ` <a class="small" href="#/p-contract?ref=${encodeURIComponent(x.external_ref)}">${esc(x.external_ref)} ›</a>` : ''}</td><td>${fd(x.start_date)}</td><td style="${x.end_date && x.end_date < addDays(t, 90) && !x.rolling ? 'color:#B8470F;font-weight:600' : ''}">${x.rolling || !x.end_date ? 'Rolling' : fd(x.end_date)}</td><td class="small">${esc(x.renewal_status || '')}${x.renewal_notes ? ' – ' + esc(x.renewal_notes) : ''}</td><td class="n">${gbp(+x.monthly_rate)}</td></tr>`).join('')}</tbody>
      <tfoot><tr style="border-top:2px solid #082956"><td colspan="4"><b>Total a month</b> <span class="small muted">· ${c.cons.length} unit${c.cons.length === 1 ? '' : 's'}</span></td><td class="n"><b style="font-size:15px">${gbp(tot)}</b></td></tr><tr><td colspan="4" class="small muted">A year at this rate</td><td class="n small muted">${gbp(tot * 12)}</td></tr></tfoot></table></div>` : '<div class="hint">Nothing on hire.</div>'}</div>
      <div class="card" style="margin-top:12px"><h3>Hire agreements</h3>${PX.ags.length ? `<div class="box2"><table><thead><tr><th>Agreement</th><th>Units</th><th>Start</th><th>Status</th><th>Signed</th></tr></thead><tbody>${PX.ags.map((d) => `<tr><td><a href="${['Signed', 'On hire', 'Ended'].includes(d.status) ? '#/p-contract?ref=' + encodeURIComponent(d.ref) : '#/p-agreements?a=' + d.id}"><b>${esc(d.ref)}</b></a></td><td>${esc((d.units || []).map((u) => u.unit || 'TBC').join(', '))}</td><td>${fd(d.start_date)}</td><td>${esc(d.status)}</td><td>${d.signed_at ? fd(d.signed_at) + ' by ' + esc(d.signed_name || '') : '–'}</td></tr>`).join('')}</tbody></table></div>` : '<div class="hint">No hire agreements yet.</div>'}</div>`;
  }
  function tabMoney(p, c) {
    const X0 = PX.xero, t = today();
    const xb = X0 === null || X0 === undefined ? '<div class="hint">Checking Xero…</div>' : !X0.connected ? `<div class="hint">${X0.error ? 'Could not reach Xero just now.' : 'Xero is not connected yet. Once it is connected on the <a href="#/p-invoices">Invoices page</a>, this shows what the customer owes, what is overdue and their recent invoices, straight from Xero.'}</div>`
      : !X0.contact ? `<div class="hint">No contact called “${esc(c.name)}” found in Xero. If they are under a different name in Xero, rename the customer to match.</div>`
      : `<div style="display:flex;gap:18px;flex-wrap:wrap;margin:6px 0 10px"><div><div class="small muted">Outstanding</div><b style="font-size:20px">${gbp(+X0.outstanding || 0)}</b></div><div><div class="small muted">Overdue</div><b style="font-size:20px;color:${+X0.overdue ? '#b3261e' : '#1b7f4b'}">${gbp(+X0.overdue || 0)}</b></div><div><div class="small muted">Xero contact</div><b>${esc(X0.contact.name)}</b></div></div>
        <div class="box2"><table><thead><tr><th>Invoice</th><th>Reference</th><th>Date</th><th>Due</th><th class="n">Total</th><th class="n">Still owed</th></tr></thead><tbody>${(X0.invoices || []).map((i) => `<tr><td>${esc(i.number || '')}</td><td class="small">${esc(i.ref || '')}</td><td>${fd(i.date)}</td><td style="${i.due_amt > 0 && i.due && i.due < t ? 'color:#b3261e;font-weight:600' : ''}">${fd(i.due)}</td><td class="n">${gbp(+i.total)}</td><td class="n">${+i.due_amt ? gbp(+i.due_amt) : '<span style="color:#1b7f4b">Paid</span>'}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">No invoices.</td></tr>'}</tbody></table></div>`;
    p.innerHTML = `<div class="card" style="margin:0"><h3>Balance in Xero</h3>${xb}</div>
      <div class="card" style="margin-top:12px"><h3>Hire invoices</h3><div class="hint">Every hire invoice on record for this customer (MCS billing runs), with payment status where it has been checked in Xero.</div>${(PX.hinv || []).length ? `<div class="box2"><table><thead><tr><th>Invoice</th><th>Date</th><th>Units</th><th class="n">£ net</th><th class="n">£ gross</th><th>Xero</th></tr></thead><tbody>${PX.hinv.slice(0, 36).map((i) => { const x = i.xero; return `<tr><td><b>${esc(i.no)}</b></td><td>${fd(i.date)}</td><td class="small">${esc([...i.units].slice(0, 6).join(', '))}${i.units.size > 6 ? ' +' + (i.units.size - 6) : ''}</td><td class="n">${gbp(i.net)}</td><td class="n">${x ? gbp(+x.gross) : ''}</td><td>${!x ? '<span class="small muted">not checked</span>' : x.status === 'Paid' ? '<span class="pill g">Paid</span>' : x.due_date && x.due_date < t ? '<span class="pill r">Overdue</span> <span class="small">' + gbp(+x.amount_due) + '</span>' : '<span class="pill">Owed</span> <span class="small">' + gbp(+x.amount_due) + '</span>'}</td></tr>`; }).join('')}</tbody></table></div>` : '<div class="hint">No hire invoices on record.</div>'}</div>
      <div class="card" style="margin-top:12px"><h3>Invoices raised from the portal</h3>${PX.inv.length ? `<div class="box2"><table><thead><tr><th>Invoice</th><th>Date</th><th>Due</th><th>Status</th><th class="n">Total</th><th class="n">Owed</th></tr></thead><tbody>${PX.inv.map((i) => `<tr><td><a href="#/p-invoices">${esc(i.number || 'Draft')}</a> <span class="small muted">${esc(i.reference || '')}</span></td><td>${fd(i.issue_date)}</td><td>${fd(i.due_date)}</td><td>${esc(i.status || '')}</td><td class="n">${gbp(+i.total || 0)}</td><td class="n">${+i.amount_due ? gbp(+i.amount_due) : ''}</td></tr>`).join('')}</tbody></table></div>` : '<div class="hint">None yet.</div>'}</div>`;
  }
  function tabDocs(p, c, el) {
    const t = today(), appFiles = c.apps.flatMap((a) => ((a.data || {}).ins_files || []).map((f) => ({ name: f.name || 'Insurance certificate', path: f.path, kind: 'Insurance certificate', from: 'Account form ' + fd(a.submitted_at), expires: (a.data || {}).ins_expiry || null })));
    p.innerHTML = `<div class="card" style="margin:0"><h3>Add a document</h3><div class="form" style="grid-template-columns:1.1fr 1.6fr .9fr 1.4fr auto;align-items:end;margin-top:6px"><div><label>Type</label><select id="dc_k">${DOCK.map((k) => `<option>${k}</option>`).join('')}</select></div>
      <div><label>File</label><input id="dc_file" type="file"></div><div><label>Expires <span class="small muted">(if it does)</span></label><input id="dc_exp" type="date"></div><div><label>Notes</label><input id="dc_n" placeholder="e.g. Policy 12345, £5m cover"></div><div><button class="mini pri2" id="dc_up">Upload</button></div></div><span id="dc_m" class="small"></span>
      <div class="small muted" style="margin-top:4px">Documents with an expiry date show on the customer page 30 days before they run out, and on the Customers page.</div></div>
      <div class="card" style="margin-top:12px"><h3>Documents</h3><div class="box2"><table><thead><tr><th>Type</th><th>Document</th><th>Expires</th><th>Added</th><th></th></tr></thead><tbody>
      ${[...PX.docs, ...appFiles].length ? [...PX.docs.map((d) => ({ ...d, from: fd(d.created_at) + (d.uploaded_by ? ' · ' + d.uploaded_by : '') })), ...appFiles].map((d) => `<tr><td>${esc(d.kind || '')}</td><td><a href="#" data-dopen="${esc(d.path || '')}">📄 ${esc(d.name)}</a>${d.notes ? `<div class="small muted">${esc(d.notes)}</div>` : ''}</td>
        <td style="${d.expires && d.expires < t ? 'color:#b3261e;font-weight:600' : d.expires && d.expires <= addDays(t, 30) ? 'color:#B8470F;font-weight:600' : ''}">${d.expires ? fd(d.expires) + (d.expires < t ? ' – expired' : '') : '–'}</td><td class="small muted">${esc(d.from || '')}</td><td>${d.id ? `<button class="mini" data-ddel="${d.id}">✕</button>` : ''}</td></tr>`).join('') : '<tr><td colspan="5" class="empty">No documents yet.</td></tr>'}</tbody></table></div></div>`;
    const re = async () => { await load(); await cpage(el, c.k); };
    p.querySelectorAll('[data-dopen]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); if (a.dataset.dopen) fileOpen(a.dataset.dopen); }));
    p.querySelectorAll('[data-ddel]').forEach((b) => (b.onclick = async () => { if (!confirm('Delete this document from the customer?')) return; const d = PX.docs.find((x) => x.id === +b.dataset.ddel);
      try { await api('crm_documents?id=eq.' + d.id, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); if (d.path) { const ss = await X.session(), cfg = window.SUPABASE_CONFIG; fetch(cfg.url + '/storage/v1/object/inspections/' + d.path, { method: 'DELETE', headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token } }).catch(() => {}); } await re(); } catch (e) { alert(e.message); } }));
    $('dc_up').onclick = async () => { const f = $('dc_file').files[0], m = $('dc_m'); if (!f) { m.innerHTML = '<span style="color:#b3261e">Choose a file.</span>'; return; } if (f.size > 20e6) { m.innerHTML = '<span style="color:#b3261e">That file is over 20 MB.</span>'; return; }
      m.textContent = 'Uploading…';
      try { const ss = await X.session(), cfg = window.SUPABASE_CONFIG, path = 'customers/' + (c.k || 'X').slice(0, 40) + '/' + Date.now() + '_' + f.name.replace(/[^\w.-]+/g, '_').slice(-80);
        const r = await fetch(cfg.url + '/storage/v1/object/inspections/' + path, { method: 'POST', headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': f.type || 'application/octet-stream' }, body: f });
        if (!r.ok) throw new Error('upload failed (' + r.status + ')');
        await api('crm_documents', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ customer: c.name, kind: $('dc_k').value, name: f.name, path, expires: $('dc_exp').value || null, notes: $('dc_n').value.trim() || null, uploaded_by: meWho() }) });
        await re(); } catch (e) { m.innerHTML = `<span style="color:#b3261e">Could not upload: ${esc(e.message)}</span>`; } };
  }

  // ---- the Customers page report: open pipeline by stage and owner, win rates, revenue at risk ----
  function reportCard() {
    const t = today(), y1 = addDays(t, -365), D = PALL, openD = D.filter((d) => !['Won', 'Lost'].includes(d.stage) && d.division !== 'parking');
    const mo = (d) => d.division === 'sales' ? 0 : Math.round((+d.weekly_rate || 0) * (d.qty || 1) * 52 / 12), sv = (d) => d.division === 'sales' ? +d.sale_value || 0 : 0;
    const wr = (div) => { const w = D.filter((d) => d.division === div && d.stage === 'Won' && (d.won_at || d.created_at || '').slice(0, 10) >= y1).length, l = D.filter((d) => d.division === div && d.stage === 'Lost' && (d.lost_at || d.created_at || '').slice(0, 10) >= y1).length; return { w, l, p: w + l ? Math.round(w / (w + l) * 100) : null }; };
    const H = wr('hire'), S = wr('sales'), risk = CON.filter((c) => c.active && !c.rolling && c.end_date && c.end_date >= t && c.end_date <= addDays(t, 90) && !['Renewed', 'Going rolling'].includes(c.renewal_status || ''));
    const stages = [...new Set(openD.map((d) => d.stage))].sort((a, b) => ['Enquiry', 'Quoted', 'Agreed', 'On hold'].indexOf(a) - ['Enquiry', 'Quoted', 'Agreed', 'On hold'].indexOf(b));
    const grp = (f) => { const m = new Map(); openD.forEach((d) => { const k = f(d) || '–'; if (!m.has(k)) m.set(k, []); m.get(k).push(d); }); return [...m.entries()]; };
    const row = (k, L, link) => `<tr><td>${link ? `<a href="#" data-open="${esc(key(k))}">${esc(k)}</a>` : esc(k)}</td><td class="n">${L.filter((d) => d.division !== 'sales').length || ''}</td><td class="n">${L.some((d) => d.division !== 'sales') ? gbp(L.reduce((a, d) => a + mo(d), 0)) : ''}</td><td class="n">${L.filter((d) => d.division === 'sales').length || ''}</td><td class="n">${L.some((d) => d.division === 'sales') ? gbp(L.reduce((a, d) => a + sv(d), 0)) : ''}</td></tr>`;
    const th = (l) => `<thead><tr><th>${l}</th><th class="n">Hire deals</th><th class="n">Hire £ a month</th><th class="n">Sales deals</th><th class="n">Sales £</th></tr></thead>`;
    const top = grp((d) => d.customer).sort((a, b) => (b[1].reduce((s, d) => s + mo(d) * 12 + sv(d), 0)) - (a[1].reduce((s, d) => s + mo(d) * 12 + sv(d), 0))).slice(0, 8);
    return `<div class="card"><h3>Pipeline and reporting</h3><div class="hint">Open hire and sales deals from the pipelines, win rates over the last 12 months, and hire income at risk from contracts ending without a renewal.</div>
      ${X.tiles([{ l: 'Open hire pipeline', v: gbp(openD.reduce((a, d) => a + mo(d), 0)), s: openD.filter((d) => d.division !== 'sales').length + ' deals · £ a month' }, { l: 'Open sales pipeline', v: gbp(openD.reduce((a, d) => a + sv(d), 0)), s: openD.filter((d) => d.division === 'sales').length + ' deals' },
        { l: 'Hire win rate, 12 months', v: H.p == null ? '–' : H.p + '%', s: H.w + ' won · ' + H.l + ' lost' }, { l: 'Sales win rate, 12 months', v: S.p == null ? '–' : S.p + '%', s: S.w + ' won · ' + S.l + ' lost' },
        { l: 'Hire income at risk', v: gbp(risk.reduce((a, c) => a + +c.monthly_rate, 0)), s: risk.length + ' contract' + (risk.length === 1 ? '' : 's') + ' ending in 90 days, not renewed', c: risk.length ? 'r' : '' }])}
      <div class="grid2" style="margin-top:8px"><div><h4>By stage</h4><div class="box2"><table>${th('Stage')}<tbody>${stages.map((s) => row(s, openD.filter((d) => d.stage === s))).join('') || '<tr><td colspan="5" class="empty">No open deals.</td></tr>'}</tbody></table></div>
        <h4 style="margin-top:10px">By owner</h4><div class="box2"><table>${th('Owner')}<tbody>${grp((d) => whoName(d.owner)).map(([k, L]) => row(k, L)).join('') || '<tr><td colspan="5" class="empty">–</td></tr>'}</tbody></table></div></div>
        <div><h4>Biggest open opportunities by customer</h4><div class="box2"><table>${th('Customer')}<tbody>${top.map(([k, L]) => row(k, L, true)).join('') || '<tr><td colspan="5" class="empty">–</td></tr>'}</tbody></table></div>
        ${risk.length ? `<h4 style="margin-top:10px">Income at risk</h4><div class="box2"><table><thead><tr><th>Customer</th><th>Unit</th><th>Ends</th><th>Status</th><th class="n">£ a month</th></tr></thead><tbody>${risk.map((c) => `<tr><td><a href="#" data-open="${esc(key(c.customer))}">${esc(c.customer)}</a></td><td>${esc(c.unit)}</td><td>${fd(c.end_date)}</td><td class="small">${esc(c.renewal_status || 'Not started')}</td><td class="n">${gbp(+c.monthly_rate)}</td></tr>`).join('')}</tbody></table></div>` : ''}</div></div></div>`;
  }

})();
