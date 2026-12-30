/* CRM – PROSPECTS: target companies to win, split Waste & industrial / Fuel & energy.
   List or board by status, filters, log a call with a next follow-up, turn a target into a deal (pipeline Enquiry). */
(function () {
  const X = window.CT; if (!X || !X.routes) return;
  const { api, esc } = X;
  const $ = (id) => document.getElementById(id);
  const key = (s) => String(s || '').trim().toUpperCase().replace(/\s+(LIMITED|LTD\.?|PLC)$/, '').replace(/[^A-Z0-9]/g, '');
  const today = () => new Date().toISOString().slice(0, 10);
  const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const fd = (s) => (s ? new Date(String(s).slice(0, 10) + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '');
  const post = (t, b, rep) => api(t, { method: 'POST', headers: { Prefer: rep ? 'return=representation' : 'return=minimal' }, body: JSON.stringify(b) });
  const patch = (t, b) => api(t, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(b) });
  const STATUS = ['Not contacted', 'Researching', 'Contacted', 'Interested', 'Meeting booked', 'Not interested', 'Converted'];
  const SCOL = { 'Not contacted': '#64748B', Researching: '#7C3AED', Contacted: '#164698', Interested: '#0E9F6E', 'Meeting booked': '#F15C16', 'Not interested': '#9CA3AF', Converted: '#15803D' };
  const SEGS = ['Waste & industrial', 'Fuel & energy'];
  const PRI = { A: ['#B91C1C', 'A – go now'], B: ['#B45309', 'B – this quarter'], C: ['#64748B', 'C – later'] };
  let P = [], EV = [], TK = [], CT = [], LISTS = [], MEM = [], ME = '', F = { seg: '', pri: '', st: '', grp: '', q: '', view: 'list', sort: 'pri' };

  async function load() {
    [P, EV, TK] = await Promise.all([X.apiAll('crm_customers?select=*&or=(lifecycle.eq.Target,source.eq.Research,prospect_status.not.is.null)&order=name.asc'),
      api('crm_events?select=id,customer,event_date,kind,subject,outcome,logged_by&order=event_date.desc,id.desc').catch(() => []), api('crm_tasks?select=id,customer,title,due_date,status&status=eq.Open').catch(() => [])]);
    [CT, LISTS, MEM] = await Promise.all([X.apiAll('crm_contacts?select=*&order=name.asc').catch(() => []), api('crm_lists?select=*&order=name.asc').catch(() => []), api('crm_list_members?select=*').catch(() => [])]);
    try { const s = await X.session(), st = s && s.user ? await api('staff?select=name&user_id=eq.' + s.user.id) : []; ME = (st[0] && st[0].name) || (s && s.user && s.user.email) || ''; } catch (e) { ME = ''; }
  }
  const lastEv = (p) => EV.find((e) => key(e.customer) === key(p.name));
  const nextTask = (p) => TK.filter((t) => key(t.customer) === key(p.name)).sort((a, b) => ((a.due_date || '9') < (b.due_date || '9') ? -1 : 1))[0];
  const status = (p) => p.prospect_status || 'Not contacted';

  X.routes['p-prospects'] = async function (el) {
    el.innerHTML = X.head('Prospects', '') + '<div class="empty">Loading…</div>';
    try { await load(); } catch (e) { el.innerHTML = X.head('Prospects', '') + `<div class="card"><div class="hint">Could not load: ${esc(e.message)}</div></div>`; return; }
    draw(el);
  };

  function draw(el) {
    const t = today(), mStart = t.slice(0, 8) + '01';
    const sel = P.filter((p) => (!F.seg || p.segment === F.seg) && (!F.pri || p.priority === F.pri) && (!F.st || status(p) === F.st) && (!F.grp || (F.grp === 'g' ? !!p.group_name : F.grp === 's' ? isSmall(p) : !p.group_name)) &&
      (!F.q || [p.name, p.subsector, p.region, p.why_fit, p.activity, p.group_name].join(' ').toLowerCase().includes(F.q.toLowerCase())));
    const SO = { pri: (a, b) => (a.priority || 'Z').localeCompare(b.priority || 'Z') || (+b.turnover_k || 0) - (+a.turnover_k || 0),
      turn: (a, b) => (+b.turnover_k || -1) - (+a.turnover_k || -1), staff: (a, b) => (+b.employees || -1) - (+a.employees || -1),
      fixed: (a, b) => (+b.fixed_assets_k || -1) - (+a.fixed_assets_k || -1), fleet: (a, b) => (+b.vol_vehicles || -1) - (+a.vol_vehicles || -1), name: (a, b) => a.name.localeCompare(b.name) };
    sel.sort(SO[F.sort] || SO.pri);
    const n = (f) => P.filter(f).length;
    el.innerHTML = X.head('Prospects', 'Companies we want to win – researched targets in waste & industrial and fuel & energy. Work them from here: call, log it, set the next step, and turn them into a deal when they’re interested.') +
      X.tiles([{ l: 'Targets', v: P.length, s: SEGS.map((s) => n((p) => p.segment === s) + ' ' + s.split(' ')[0].toLowerCase()).join(' · ') },
        { l: 'A-priority not contacted', v: n((p) => p.priority === 'A' && status(p) === 'Not contacted'), s: 'start here', c: 'a' },
        { l: 'In conversation', v: n((p) => ['Contacted', 'Interested', 'Meeting booked'].includes(status(p))), s: n((p) => status(p) === 'Meeting booked') + ' meetings booked' },
        { l: 'Calls logged this month', v: EV.filter((e) => e.event_date >= mStart && P.some((p) => key(p.name) === key(e.customer))).length, s: 'against targets' },
        { l: 'Converted to deals', v: n((p) => status(p) === 'Converted'), s: 'now in the pipeline', c: 'g' }]) +
      `<div class="card" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <div class="pv-tabs" style="margin:0">${[['', 'All'], ...SEGS.map((s) => [s, s])].map(([k, l]) => `<button data-seg="${esc(k)}" class="${F.seg === k ? 'on' : ''}">${l} (${k ? n((p) => p.segment === k) : P.length})</button>`).join('')}</div>
        <select id="pr_pri" style="width:auto"><option value="">Any priority</option>${Object.entries(PRI).map(([k, [, l]]) => `<option value="${k}" ${F.pri === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <select id="pr_st" style="width:auto"><option value="">Any status</option>${STATUS.map((s) => `<option ${F.st === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
        <select id="pr_grp" style="width:auto"><option value="">Any size / group</option><option value="s" ${F.grp === 's' ? 'selected' : ''}>Small fleet – prime targets</option><option value="g" ${F.grp === 'g' ? 'selected' : ''}>Part of a group</option><option value="i" ${F.grp === 'i' ? 'selected' : ''}>Independent only</option></select>
        <select id="pr_so" style="width:auto">${[['pri', 'Sort: priority'], ['fleet', 'Sort: fleet size'], ['turn', 'Sort: turnover'], ['staff', 'Sort: staff'], ['fixed', 'Sort: fixed assets'], ['name', 'Sort: name']].map(([k, l]) => `<option value="${k}" ${F.sort === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <input id="pr_q" placeholder="Search name, region, why…" value="${esc(F.q)}" style="width:200px">
        <span style="margin-left:auto;display:flex;gap:6px"><button class="mini ${F.view === 'list' ? 'pri2' : ''}" data-v="list">List</button><button class="mini ${F.view === 'board' ? 'pri2' : ''}" data-v="board">Board</button><button class="mini ${F.view === 'lists' ? 'pri2' : ''}" data-v="lists">Mailing lists (${LISTS.length})</button><button class="mini pri2" id="pr_add">+ Add a target</button></span></div>
      <div id="pr_form"></div><div id="pr_body"></div>`;
    el.querySelectorAll('[data-seg]').forEach((b) => (b.onclick = () => { F.seg = b.dataset.seg; draw(el); }));
    el.querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => { F.view = b.dataset.v; draw(el); }));
    $('pr_grp').onchange = () => { F.grp = $('pr_grp').value; draw(el); };
    $('pr_pri').onchange = () => { F.pri = $('pr_pri').value; draw(el); };
    $('pr_st').onchange = () => { F.st = $('pr_st').value; draw(el); };
    $('pr_so').onchange = () => { F.sort = $('pr_so').value; draw(el); };
    $('pr_q').oninput = () => { F.q = $('pr_q').value; clearTimeout(window.__prq); window.__prq = setTimeout(() => { draw(el); const i = $('pr_q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); };
    $('pr_add').onclick = () => addForm(el);
    if (F.view === 'lists') return listsView($('pr_body'), el);
    $('pr_body').insertAdjacentHTML('beforebegin', `<div class="small" style="margin:-4px 0 8px;display:flex;gap:6px;align-items:center">Add these ${sel.length} companies to a mailing list: <select id="pr_bl" style="width:auto">${listOpts()}</select><button class="mini" id="pr_bg">Add</button><span id="pr_bm"></span></div>`);
    $('pr_bg').onclick = async () => { const id = await pickList($('pr_bl').value); if (!id) return; let n = 0; for (const p of sel) if (!MEM.some((m) => m.list_id === id && m.customer === p.name && !m.contact_id)) { await post('crm_list_members', { list_id: id, customer: p.name, added_by: ME || null }); n++; } await load(); $('pr_bm').textContent = n + ' added ✓'; };
    (F.view === 'board' ? board : list)($('pr_body'), sel, el);
  }

  const gbp = (k) => k == null || k === '' ? '' : Math.abs(+k) >= 1000 ? '£' + (+k / 1000).toFixed(1).replace(/\.0$/, '') + 'm' : '£' + Math.round(+k) + 'k';
  const priPill = (p) => p.priority ? `<span class="pill" style="background:${PRI[p.priority][0]}1a;color:${PRI[p.priority][0]};font-weight:700">${p.priority}</span>` : '';
  const stSel = (p) => `<select data-st="${esc(p.name)}" style="width:auto;font-size:12px;padding:3px 6px;border-left:4px solid ${SCOL[status(p)]}">${STATUS.map((s) => `<option ${s === status(p) ? 'selected' : ''}>${s}</option>`).join('')}</select>`;
  const openLink = (p) => `<a href="#" data-rec="${esc(p.name)}"><b>${esc(p.name)}</b></a>`;
  const people = (p) => CT.filter((c) => key(c.customer) === key(p.name));

  function list(box, sel, el) {
    const t = today();
    box.innerHTML = `<div class="card"><div class="box2"><table><thead><tr><th>Company</th><th>Pri</th><th>Sector</th><th>Region</th><th>Size</th><th>Fleet</th><th>People</th><th>Why they fit</th><th>Last contact</th><th>Next step</th><th>Status</th><th></th></tr></thead><tbody>
      ${sel.map((p) => { const e = lastEv(p), k = nextTask(p); return `<tr><td>${openLink(p)}${grpPill(p)}${smallPill(p)}${p.website ? `<div class="small"><a href="https://${esc(p.website)}" target="_blank" rel="noopener">${esc(p.website)}</a></div>` : ''}</td><td>${priPill(p)}</td>
        <td class="small">${esc(p.segment || '')}<div class="muted">${esc(p.subsector || '')}</div></td><td class="small">${esc(p.region || '')}</td><td class="small" style="white-space:nowrap">${p.turnover_k != null ? '<b>' + gbp(p.turnover_k) + '</b>' + (p.turnover_estimated ? ' <span class="muted">est.</span>' : '') : (p.vol_vehicles ? '' : '<span class="muted">–</span>')}${p.employees ? '<div class="muted">' + p.employees + ' staff</div>' : ''}${p.vol_vehicles ? '<div title="Goods vehicles / trailers authorised on their operator licence">🚛 ' + p.vol_vehicles + (p.vol_trailers ? ' + ' + p.vol_trailers + ' trl' : '') + '</div>' : ''}</td><td class="small">${esc(p.est_fleet || '')}</td><td class="small">${people(p).length ? people(p).length + ' ' + (people(p).length === 1 ? 'person' : 'people') : '<span class="muted">–</span>'}${p.phone ? '<div>' + esc(p.phone) + '</div>' : ''}</td><td class="small" style="max-width:300px">${esc(p.why_fit || '')}</td>
        <td class="small">${e ? fd(e.event_date) + ' · ' + esc(e.kind || '') + (e.outcome ? '<div class="muted">' + esc(e.outcome).slice(0, 60) + '</div>' : '') : '<span class="muted">never</span>'}</td>
        <td class="small" style="${k && k.due_date && k.due_date < t ? 'color:#B91C1C;font-weight:600' : ''}">${k ? fd(k.due_date) + ' – ' + esc(k.title) : ''}</td><td>${stSel(p)}</td>
        <td style="white-space:nowrap"><button class="mini" data-log="${esc(p.name)}">Log call</button> ${status(p) !== 'Converted' ? `<button class="mini" data-deal="${esc(p.name)}">→ Deal</button>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="11" class="empty">No targets match.</td></tr>'}</tbody></table></div></div>`;
    wire(box, el);
  }

  function board(box, sel, el) {
    box.innerHTML = `<div style="display:grid;grid-template-columns:repeat(${STATUS.length},minmax(190px,1fr));gap:10px;overflow-x:auto;padding-bottom:8px">${STATUS.map((s) => { const L = sel.filter((p) => status(p) === s);
      return `<div data-col="${esc(s)}" style="background:#F3F5F8;border-radius:10px;padding:8px;min-height:200px"><div style="font-weight:700;font-size:13px;border-bottom:3px solid ${SCOL[s]};padding-bottom:4px;margin-bottom:8px">${s} <span class="muted">${L.length}</span></div>
        ${L.map((p) => `<div draggable="true" data-card="${esc(p.name)}" style="background:#fff;border-radius:8px;padding:8px;margin-bottom:8px;box-shadow:0 1px 3px rgba(8,41,86,.12);cursor:grab">
          <div style="display:flex;gap:6px;align-items:start">${priPill(p)}<div style="font-size:13px">${openLink(p)}<div class="small muted">${esc(p.subsector || p.segment || '')}${p.region ? ' · ' + esc(p.region) : ''}</div></div></div>
          ${(() => { const k = nextTask(p); return k ? `<div class="small" style="margin-top:4px;${k.due_date && k.due_date < today() ? 'color:#B91C1C' : ''}">▶ ${fd(k.due_date)} ${esc(k.title)}</div>` : ''; })()}
          <div style="margin-top:6px;display:flex;gap:4px"><button class="mini" data-log="${esc(p.name)}">Log call</button>${s !== 'Converted' ? `<button class="mini" data-deal="${esc(p.name)}">→ Deal</button>` : ''}</div></div>`).join('')}</div>`; }).join('')}</div>`;
    box.querySelectorAll('[data-card]').forEach((c) => (c.ondragstart = (e) => e.dataTransfer.setData('text/plain', c.dataset.card)));
    box.querySelectorAll('[data-col]').forEach((col) => { col.ondragover = (e) => { e.preventDefault(); col.style.outline = '2px dashed #164698'; }; col.ondragleave = () => (col.style.outline = '');
      col.ondrop = async (e) => { e.preventDefault(); col.style.outline = ''; const name = e.dataTransfer.getData('text/plain'); await setStatus(name, col.dataset.col); draw(el); }; });
    wire(box, el);
  }

  async function setStatus(name, s) { const p = P.find((x) => x.name === name); if (!p) return; p.prospect_status = s; await patch('crm_customers?name=eq.' + encodeURIComponent(name), { prospect_status: s, updated_at: new Date().toISOString() }); }

  function wire(box, el) {
    box.querySelectorAll('[data-st]').forEach((s) => (s.onchange = async () => { await setStatus(s.dataset.st, s.value); draw(el); }));
    box.querySelectorAll('[data-rec]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); record(el, P.find((p) => p.name === a.dataset.rec)); }));
    box.querySelectorAll('[data-log]').forEach((b) => (b.onclick = () => logForm(el, P.find((p) => p.name === b.dataset.log))));
    box.querySelectorAll('[data-deal]').forEach((b) => (b.onclick = () => dealForm(el, P.find((p) => p.name === b.dataset.deal))));
  }

  function logForm(el, p) {
    const f = $('pr_form');
    f.innerHTML = `<div class="card" style="border-left:4px solid #164698"><h3 style="margin-top:0">Log a call – ${esc(p.name)}</h3><div class="form" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));align-items:end">
      <div><label>Type</label><select id="lg_k"><option>Call</option><option>Email</option><option>Meeting</option><option>LinkedIn</option><option>Note</option></select></div>
      <div><label>Spoke to</label><input id="lg_c" placeholder="Name, role"></div><div><label>Date</label><input id="lg_d" type="date" value="${today()}"></div>
      <div><label>Status now</label><select id="lg_s">${STATUS.map((s) => `<option ${s === (status(p) === 'Not contacted' ? 'Contacted' : status(p)) ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      <div style="grid-column:1/-1"><label>What happened</label><textarea id="lg_o" rows="2" placeholder="e.g. Fleet manager – peak in Jan/Feb, send rates for 2 x 33m³ vac tankers"></textarea></div>
      <div><label>Next step</label><input id="lg_n" placeholder="e.g. Send rates"></div><div><label>By</label><input id="lg_f" type="date" value="${addDays(today(), 7)}"></div></div>
      <div style="display:flex;gap:8px;margin-top:8px"><button class="pri2" id="lg_go">Save</button><button id="lg_x">Cancel</button><span id="lg_m" class="small"></span></div></div>`;
    f.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('lg_x').onclick = () => (f.innerHTML = '');
    $('lg_go').onclick = async () => {
      try {
        await post('crm_events', { customer: p.name, event_date: $('lg_d').value || today(), kind: $('lg_k').value, contact: $('lg_c').value.trim() || null, subject: $('lg_k').value + ' – prospecting', outcome: $('lg_o').value.trim() || null, notes: $('lg_o').value.trim() || null, direction: 'Out', logged_by: ME || null });
        if ($('lg_n').value.trim()) await post('crm_tasks', { customer: p.name, title: $('lg_n').value.trim(), due_date: $('lg_f').value || null, status: 'Open', kind: 'Call', created_by: ME || null });
        await setStatus(p.name, $('lg_s').value); await load(); draw(el);
      } catch (e) { $('lg_m').textContent = 'Could not save: ' + e.message; }
    };
  }

  function dealForm(el, p) {
    const f = $('pr_form'), fuel = p.segment === 'Fuel & energy';
    f.innerHTML = `<div class="card" style="border-left:4px solid #15803D"><h3 style="margin-top:0">Turn ${esc(p.name)} into a deal</h3><div class="form" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));align-items:end">
      <div><label>Pipeline</label><select id="dl_div"><option value="hire">Hire</option><option value="sales">Sales</option></select></div>
      <div><label>What they want</label><input id="dl_k" placeholder="${fuel ? 'e.g. 2 x 36,000 L fuel tankers' : 'e.g. 2 x 33m³ vacuum tankers'}"></div>
      <div><label>Qty</label><input id="dl_q" type="number" value="1"></div><div><label>£ a week each (hire)</label><input id="dl_r" type="number" step="5"></div>
      <div><label>Contact name</label><input id="dl_cn"></div><div><label>Contact email</label><input id="dl_ce" type="email"></div>
      <div><label>Next action</label><input id="dl_n" value="Send quote"></div><div><label>By</label><input id="dl_d" type="date" value="${addDays(today(), 2)}"></div></div>
      <div style="display:flex;gap:8px;margin-top:8px"><button class="pri2" id="dl_go">Create the deal</button><button id="dl_x">Cancel</button><span id="dl_m" class="small"></span></div></div>`;
    f.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('dl_x').onclick = () => (f.innerHTML = '');
    $('dl_go').onclick = async () => {
      try {
        const div = $('dl_div').value;
        await post('pipeline', { customer: p.name, division: div, stage: 'Enquiry', probability: 20, kit: $('dl_k').value.trim() || null, qty: +$('dl_q').value || 1, weekly_rate: +$('dl_r').value || null,
          contact_name: $('dl_cn').value.trim() || null, contact_email: $('dl_ce').value.trim() || null, sector: p.segment, next_action: $('dl_n').value.trim() || 'Follow up', next_action_date: $('dl_d').value || null, source: 'Prospecting', owner: ME || null });
        await patch('crm_customers?name=eq.' + encodeURIComponent(p.name), { prospect_status: 'Converted', lifecycle: 'Lead' });
        location.hash = '#/p-pipeline' + (div === 'sales' ? '?div=sales' : '');
      } catch (e) { $('dl_m').textContent = 'Could not create: ' + e.message; }
    };
  }

  function addForm(el) {
    const f = $('pr_form');
    f.innerHTML = `<div class="card" style="border-left:4px solid #F15C16"><h3 style="margin-top:0">Add a target company</h3><div class="form" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));align-items:end">
      <div><label>Company name</label><input id="ad_n"></div><div><label>Sector</label><select id="ad_s">${SEGS.map((s) => `<option>${s}</option>`).join('')}</select></div>
      <div><label>Type of business</label><input id="ad_ss" placeholder="e.g. Drainage / tankering"></div><div><label>Region</label><input id="ad_r"></div><div><label>Website</label><input id="ad_w"></div>
      <div><label>Priority</label><select id="ad_p">${Object.entries(PRI).map(([k, [, l]]) => `<option value="${k}">${l}</option>`).join('')}</select></div>
      <div style="grid-column:1/-1"><label>Why they fit</label><input id="ad_y"></div></div>
      <div style="display:flex;gap:8px;margin-top:8px"><button class="pri2" id="ad_go">Add</button><button id="ad_x">Cancel</button><span id="ad_m" class="small"></span></div></div>`;
    $('ad_x').onclick = () => (f.innerHTML = '');
    $('ad_go').onclick = async () => {
      const n = $('ad_n').value.trim(); if (!n) { $('ad_m').textContent = 'Add the company name.'; return; }
      try { await api('crm_customers', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ name: n, lifecycle: 'Target', source: 'Manual', segment: $('ad_s').value, sector: $('ad_s').value, subsector: $('ad_ss').value.trim() || null,
        region: $('ad_r').value.trim() || null, website: $('ad_w').value.trim().replace(/^https?:\/\//, '') || null, priority: $('ad_p').value, why_fit: $('ad_y').value.trim() || null, prospect_status: 'Not contacted' }) }); await load(); draw(el); }
      catch (e) { $('ad_m').textContent = 'Could not add: ' + e.message; }
    };
  }

  // ---------------- mailing lists ----------------
  const listOpts = () => LISTS.map((l) => `<option value="${l.id}">${esc(l.name)}</option>`).join('') + '<option value="new">+ New list…</option>';
  async function pickList(v) {
    if (v !== 'new') return +v;
    const n = (prompt('Name of the new mailing list') || '').trim(); if (!n) return null;
    const [r] = await post('crm_lists', { name: n, created_by: ME || null }, true); LISTS.push(r); return r.id;
  }
  const memRows = (l) => MEM.filter((m) => m.list_id === l.id);
  // how sure we are of an email: estimated from the company's pattern, or a plain guess
  const isSmall = (p) => (p.tags || []).some((t) => /^Small fleet/.test(t));
  const grpPill = (p) => (p.group_name ? ` <span class="pill" style="background:#e8eefb;color:#082956" title="Shares directors / ownership with ${(p.group_size || 2) - 1} other compan${(p.group_size || 2) > 2 ? 'ies' : 'y'} on file">🏢 ${esc(p.group_name)}${p.group_size > 1 ? ' (' + p.group_size + ')' : ''}</span>` : '');
  const smallPill = (p) => (isSmall(p) ? ' <span class="pill" style="background:#fff1e3;color:#b45309" title="1–19 vehicles: owner-run, quick decisions – prime target">★ small fleet</span>' : '');
  const emPill = (c) => { const s = c && c.email && c.email_status; if (!s || /Published|Entered/.test(s)) return '';
    const [bg, fg, t] = /high/.test(s) ? ['#DCFCE7', '#166534', 'est. – likely'] : /medium/.test(s) ? ['#FEF3C7', '#92400E', 'est. – check'] : ['#F1F5F9', '#64748B', 'guess'];
    return ` <span class="pill" title="${esc(s)} – worked out from the company's email pattern, not confirmed" style="background:${bg};color:${fg};font-size:10px">${t}</span>`; };
  const isGuess = (c) => c && /Guess/.test(c.email_status || '');
  function listPeople(l) {   // every reachable person on the list: named people, or the company's general email
    const out = [];
    for (const m of memRows(l)) {
      const p = P.find((x) => x.name === m.customer) || { name: m.customer };
      if (m.contact_id) { const c = CT.find((x) => x.id === m.contact_id); if (c) out.push({ p, c }); continue; }
      const ppl = people(p).filter((c) => c.email);
      if (ppl.length) ppl.forEach((c) => out.push({ p, c })); else out.push({ p, c: null });
    }
    return out;
  }
  function listsView(box, el) {
    box.innerHTML = `<div class="card"><h3 style="margin-top:0">Mailing lists</h3><div class="hint">Add companies or people to lists from the Prospects list, the board or a company’s record. Export gives everyone with an email, leaving out anyone marked unsubscribed. For marketing emails to businesses, always include an unsubscribe line and honour it here.</div>
      <div class="box2" style="margin-top:8px"><table><thead><tr><th>List</th><th class="n">Companies</th><th class="n">People with email</th><th class="n">Company emails only</th><th></th></tr></thead><tbody>
      ${LISTS.map((l) => { const lp = listPeople(l), comp = new Set(memRows(l).map((m) => m.customer)); return `<tr><td><b>${esc(l.name)}</b>${l.description ? '<div class="small muted">' + esc(l.description) + '</div>' : ''}</td><td class="n">${comp.size}</td>
        <td class="n">${lp.filter((x) => x.c && x.c.email && !x.c.unsubscribed).length}</td><td class="n">${lp.filter((x) => !x.c && x.p.email).length}</td>
        <td style="white-space:nowrap"><button class="mini" data-lv="${l.id}">View</button> <button class="mini" data-lx="${l.id}">Export CSV</button> <button class="mini" data-ld="${l.id}">Delete</button></td></tr>`; }).join('') || '<tr><td colspan="5" class="empty">No lists yet.</td></tr>'}</tbody></table></div>
      <div style="display:flex;gap:6px;margin-top:8px"><input id="ls_n" placeholder="New list name, e.g. Fuel distributors – January mailer" style="max-width:360px"><button class="mini pri2" id="ls_add">Create list</button></div><div id="ls_view"></div></div>`;
    $('ls_add').onclick = async () => { const n = $('ls_n').value.trim(); if (!n) return; await post('crm_lists', { name: n, created_by: ME || null }); await load(); listsView(box, el); };
    box.querySelectorAll('[data-ld]').forEach((b) => (b.onclick = async () => { const l = LISTS.find((x) => x.id === +b.dataset.ld); if (!confirm('Delete the list “' + l.name + '”? The companies and people stay in the CRM.')) return; await api('crm_lists?id=eq.' + l.id, { method: 'DELETE' }); await load(); listsView(box, el); }));
    box.querySelectorAll('[data-lx]').forEach((b) => (b.onclick = () => { const l = LISTS.find((x) => x.id === +b.dataset.lx);
      const lp = listPeople(l), ng = lp.filter((x) => isGuess(x.c) && !x.c.unsubscribed).length;
      const withGuess = ng ? confirm(ng + ' of the email addresses on this list are unresearched guesses (firstname@company), and some will bounce.\n\nOK = include them (marked in the Email confidence column)\nCancel = leave them out') : false;
      const rows = [['List', 'Company', 'Name', 'Job title', 'Email', 'Email confidence', 'Phone', 'Sector', 'Region', 'Priority', 'Status']];
      lp.forEach(({ p, c }) => { if (c && c.unsubscribed) return; if (isGuess(c) && !withGuess) return; const em = c ? c.email : p.email; if (!em) return; rows.push([l.name, p.name, c ? c.name : '', c ? c.job_title || c.role || '' : '', em, c ? c.email_status || 'Published' : 'Company email', (c && (c.phone || c.mobile)) || p.phone || '', p.segment || '', p.region || '', p.priority || '', status(p)]); });
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + rows.map((r) => r.map((v) => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('\r\n')], { type: 'text/csv' })); a.download = l.name + '.csv'; a.click(); }));
    box.querySelectorAll('[data-lv]').forEach((b) => (b.onclick = () => { const l = LISTS.find((x) => x.id === +b.dataset.lv), lp = listPeople(l);
      $('ls_view').innerHTML = `<h4 style="margin-top:14px">${esc(l.name)}</h4><div class="box2"><table><thead><tr><th>Company</th><th>Person</th><th>Email</th><th>Phone</th><th></th></tr></thead><tbody>${lp.map(({ p, c }) => `<tr style="${c && c.unsubscribed ? 'opacity:.5' : ''}"><td><a href="#" data-rec="${esc(p.name)}">${esc(p.name)}</a></td><td>${c ? esc(c.name) + (c.job_title ? '<div class="small muted">' + esc(c.job_title) + '</div>' : '') : '<span class="muted">company</span>'}</td><td class="small">${esc((c ? c.email : p.email) || '')}${emPill(c)}${c && c.unsubscribed ? ' <span class="pill">unsubscribed</span>' : ''}</td><td class="small">${esc((c && (c.phone || c.mobile)) || p.phone || '')}</td>
        <td><a href="#" data-lrm="${esc(p.name)}|${c ? c.id : ''}" class="small">Remove</a></td></tr>`).join('') || '<tr><td colspan="5" class="empty">Empty.</td></tr>'}</tbody></table></div>`;
      $('ls_view').querySelectorAll('[data-rec]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); record(el, P.find((p) => p.name === a.dataset.rec)); }));
      $('ls_view').querySelectorAll('[data-lrm]').forEach((a) => (a.onclick = async (e) => { e.preventDefault(); const [cu, cid] = a.dataset.lrm.split('|');
        const m = MEM.find((x) => x.list_id === l.id && x.customer === cu && (cid ? x.contact_id === +cid : !x.contact_id)) || MEM.find((x) => x.list_id === l.id && x.customer === cu);
        if (m) await api('crm_list_members?id=eq.' + m.id, { method: 'DELETE' }); await load(); listsView(box, el); }));
    }));
  }

  // ---------------- the company record ----------------
  function record(el, p) {
    if (!p) return;
    let d = document.getElementById('pr_rec'); if (!d) { d = document.createElement('div'); d.id = 'pr_rec'; document.body.appendChild(d); }
    const ppl = people(p), evs = EV.filter((e) => key(e.customer) === key(p.name)), tks = TK.filter((t) => key(t.customer) === key(p.name)), lists = LISTS.filter((l) => MEM.some((m) => m.list_id === l.id && m.customer === p.name));
    const f = (k, l, ph, wide) => `<div ${wide ? 'style="grid-column:1/-1"' : ''}><label>${l}</label><input data-pf="${k}" value="${esc(p[k] || '')}" placeholder="${esc(ph || '')}"></div>`;
    d.innerHTML = `<div style="position:fixed;inset:0;background:rgba(8,41,86,.35);z-index:900" data-x></div><div style="position:fixed;top:0;right:0;bottom:0;width:min(820px,100vw);background:#fff;z-index:901;overflow:auto;box-shadow:-6px 0 24px rgba(8,41,86,.25);padding:18px 22px">
      <div style="display:flex;gap:10px;align-items:start"><div style="flex:1"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${priPill(p)}<h2 style="margin:0">${esc(p.name)}</h2>${grpPill(p)}${smallPill(p)}</div>
        <div class="small muted">${esc([p.segment, p.subsector, p.region].filter(Boolean).join(' · '))}</div></div><button class="mini" data-x>✕ Close</button></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:10px 0">${stSel(p)}<button class="mini" data-log="${esc(p.name)}">Log call</button>${status(p) !== 'Converted' ? `<button class="mini" data-deal="${esc(p.name)}">→ Deal</button>` : ''}
        ${p.website ? `<a class="mini" style="text-decoration:none" target="_blank" rel="noopener" href="https://${esc(p.website)}">Website ↗</a>` : ''}${p.company_no ? `<a class="mini" style="text-decoration:none" target="_blank" rel="noopener" href="https://find-and-update.company-information.service.gov.uk/company/${esc(p.company_no)}/officers">Companies House ↗</a>` : ''}
        <a class="mini" style="text-decoration:none" href="#/p-crm?c=${encodeURIComponent(key(p.name))}">Full customer page</a></div>
      <div class="tiles" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-bottom:10px">
        <div class="card" style="margin:0;padding:10px"><div class="small muted">Estimated fleet</div><b>${esc(p.est_fleet || '–')}</b></div>
        <div class="card" style="margin:0;padding:10px"><div class="small muted">Switchboard</div><b>${p.phone ? `<a href="tel:${esc(p.phone.replace(/\s/g, ''))}">${esc(p.phone)}</a>` : '–'}</b></div>
        <div class="card" style="margin:0;padding:10px"><div class="small muted">General email</div><b>${p.email ? `<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>` : '–'}</b></div>
        <div class="card" style="margin:0;padding:10px"><div class="small muted">People on file</div><b>${ppl.length}</b></div></div>
      ${p.group_name ? (() => { const sx = P.filter((o) => o.group_name === p.group_name && o.name !== p.name); return sx.length ? `<div class="card" style="margin:0 0 10px;padding:10px"><div class="small muted">Group: <b>${esc(p.group_name)}</b> – sister companies (shared directors / ownership). Approach as one account.</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">${sx.map((o) => `<a href="#" class="mini" style="text-decoration:none" data-rec="${esc(o.name)}">${esc(o.name)}${o.vol_vehicles ? ' · 🚛 ' + o.vol_vehicles : ''}</a>`).join('')}</div></div>` : ''; })() : ''}
      ${p.vol_vehicles ? `<div class="card" style="margin:0 0 10px;padding:10px;display:flex;gap:18px;flex-wrap:wrap;align-items:center"><div><div class="small muted">Operator licence fleet</div><b style="font-size:18px">${p.vol_vehicles} vehicles${p.vol_trailers ? ' · ' + p.vol_trailers + ' trailers' : ''}</b></div>
        <div class="small">${p.vol_licences ? esc(p.vol_licences) + ' licence' + (+p.vol_licences > 1 ? 's' : '') : ''}${p.vol_centres > 1 ? ' · ' + p.vol_centres + ' operating centres' : ''} · ${p.vol_standard ? 'standard licence (hauls for others)' : 'restricted licence (own goods)'}</div>
        <div class="small muted" style="margin-left:auto">DVSA register${p.vol_updated ? ', ' + fd(p.vol_updated) : ''}</div></div>` : ''}
      ${p.turnover_k != null || p.employees || p.fixed_assets_k != null ? `<div class="tiles" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-bottom:10px">
        <div class="card" style="margin:0;padding:10px"><div class="small muted">Turnover${p.turnover_estimated ? ' (estimated)' : ''}</div><b>${gbp(p.turnover_k) || '–'}</b></div>
        <div class="card" style="margin:0;padding:10px"><div class="small muted">Pre-tax profit</div><b style="${+p.pretax_k < 0 ? 'color:#B91C1C' : ''}">${gbp(p.pretax_k) || '–'}</b></div>
        <div class="card" style="margin:0;padding:10px"><div class="small muted">Fixed assets (vehicles/plant)</div><b>${gbp(p.fixed_assets_k) || '–'}</b></div>
        <div class="card" style="margin:0;padding:10px"><div class="small muted">Staff</div><b>${p.employees || '–'}</b>${p.accounts_to ? '<div class="small muted">accounts to ' + esc(p.accounts_to) + '</div>' : ''}</div></div>` : ''}
      ${p.activity || p.financials_source ? `<div class="small muted" style="margin:-4px 0 10px">${p.activity ? '<b>What they do:</b> ' + esc(p.activity) + '. ' : ''}${p.financials_source ? 'Figures: ' + esc(p.financials_source) + '.' : ''}</div>` : ''}
      <div class="card" style="margin:0 0 10px"><h3 style="margin-top:0">Why they fit</h3><div>${esc(p.why_fit || '–')}</div>${p.fleet_notes ? `<div class="small" style="margin-top:6px"><b>Fleet notes:</b> ${esc(p.fleet_notes)}</div>` : ''}
        ${p.research_sources ? `<div class="small muted" style="margin-top:6px">Sources: ${esc(p.research_sources)}${p.researched_at ? ' · researched ' + fd(p.researched_at) : ''}</div>` : ''}</div>
      <div class="card" style="margin:0 0 10px"><div style="display:flex;align-items:center;gap:8px"><h3 style="margin:0">People</h3><span class="small muted">directors, fleet and operations contacts</span><button class="mini" id="rp_padd" style="margin-left:auto">+ Add a person</button></div>
        ${p.email_format ? `<div class="small" style="margin-top:6px;padding:6px 8px;background:#F8FAFC;border-radius:6px"><b>Email pattern:</b> ${esc(p.email_format === 'first' ? 'firstname' : p.email_format === 'first.last' ? 'firstname.lastname' : p.email_format === 'f.last' ? 'f.lastname' : p.email_format === 'flast' ? 'flastname' : 'firstnamelastname')}@${esc(p.email_domain || '')}<div class="muted">${esc(p.email_format_evidence || '')}. Directors often go by a middle or shortened name, so check before a big send.</div></div>` : ''}
        <div id="rp_pform"></div><div class="box2" style="margin-top:6px"><table><thead><tr><th>Name</th><th>Role</th><th>Email</th><th>Phone</th><th>Source</th><th></th></tr></thead><tbody>
        ${ppl.map((c) => `<tr style="${c.unsubscribed ? 'opacity:.55' : ''}"><td><b>${esc(c.name || '')}</b>${c.linkedin ? ` <a href="${esc(c.linkedin)}" target="_blank" rel="noopener" class="small">in</a>` : ''}</td><td class="small">${esc(c.job_title || c.role || '')}</td>
          <td class="small">${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>${emPill(c)}` : '<span class="muted">–</span>'}${c.unsubscribed ? ' <span class="pill">unsubscribed</span>' : ''}</td><td class="small">${esc(c.phone || c.mobile || '')}</td><td class="small muted">${esc(c.info_source || c.source || '')}</td>
          <td style="white-space:nowrap"><button class="mini" data-pe="${c.id}">Edit</button> <select data-pl="${c.id}" style="width:auto;font-size:11px;padding:2px"><option value="">+ list…</option>${listOpts()}</select></td></tr>`).join('') || '<tr><td colspan="6" class="empty">No people yet – add the fleet manager, transport manager or director you speak to.</td></tr>'}</tbody></table></div></div>
      <div class="card" style="margin:0 0 10px"><h3 style="margin-top:0">Mailing lists</h3><div>${lists.map((l) => `<span class="pill" style="margin:0 4px 4px 0">${esc(l.name)}</span>`).join('') || '<span class="muted small">Not on any list.</span>'}</div>
        <div style="display:flex;gap:6px;margin-top:6px"><select id="rp_ls" style="width:auto">${listOpts()}</select><button class="mini" id="rp_lsg">Add company to list</button></div></div>
      <div class="card" style="margin:0 0 10px"><h3 style="margin-top:0">Activity</h3>${tks.map((t) => `<div class="small" style="padding:3px 0;${t.due_date && t.due_date < today() ? 'color:#B91C1C' : ''}">▶ <b>${fd(t.due_date)}</b> ${esc(t.title)} <span class="muted">(to do)</span></div>`).join('')}
        ${evs.map((e) => `<div style="padding:6px 0;border-top:1px solid #eef1f5"><div class="small"><b>${fd(e.event_date)} · ${esc(e.kind || '')}</b>${e.logged_by ? ' <span class="muted">by ' + esc(e.logged_by) + '</span>' : ''}</div><div>${esc(e.outcome || e.subject || '')}</div></div>`).join('') || '<div class="muted small">Nothing logged yet.</div>'}</div>
      <div class="card" style="margin:0 0 10px"><h3 style="margin-top:0">Company details</h3><div class="form" style="grid-template-columns:1fr 1fr">
        ${f('website', 'Website', 'example.co.uk')}${f('phone', 'Switchboard')}${f('email', 'General email')}${f('company_no', 'Company number')}${f('address', 'Address', '', 1)}${f('est_fleet', 'Estimated fleet', 'e.g. 40 vacuum tankers')}${f('depots', 'Depots')}${f('linkedin', 'LinkedIn page')}
        <div><label>Priority</label><select data-pf="priority">${Object.entries(PRI).map(([k, [, l]]) => `<option value="${k}" ${p.priority === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>${f('subsector', 'Type of business')}${f('region', 'Region')}
        <div style="grid-column:1/-1"><label>Why they fit</label><textarea data-pf="why_fit" rows="2">${esc(p.why_fit || '')}</textarea></div><div style="grid-column:1/-1"><label>Fleet notes</label><textarea data-pf="fleet_notes" rows="2">${esc(p.fleet_notes || '')}</textarea></div></div>
        <div style="display:flex;gap:8px;margin-top:8px"><button class="pri2" id="rp_save">Save details</button><span id="rp_m" class="small"></span></div></div></div>`;
    const close = () => { d.innerHTML = ''; };
    d.querySelectorAll('[data-x]').forEach((x) => (x.onclick = close));
    const reopen = async () => { await load(); draw(el); record(el, P.find((x) => x.name === p.name)); };
    d.querySelectorAll('[data-st]').forEach((s) => (s.onchange = async () => { await setStatus(p.name, s.value); await reopen(); }));
    d.querySelectorAll('[data-rec]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); const o = P.find((q) => q.name === a.dataset.rec); if (o) record(el, o); }));
    d.querySelectorAll('[data-log]').forEach((b) => (b.onclick = () => { close(); logForm(el, p); }));
    d.querySelectorAll('[data-deal]').forEach((b) => (b.onclick = () => { close(); dealForm(el, p); }));
    $('rp_save').onclick = async () => { const b = {}; d.querySelectorAll('[data-pf]').forEach((x) => (b[x.dataset.pf] = x.value.trim() || null)); if (b.website) b.website = b.website.replace(/^https?:\/\//, '').replace(/\/$/, '');
      try { await patch('crm_customers?name=eq.' + encodeURIComponent(p.name), Object.assign(b, { updated_at: new Date().toISOString() })); $('rp_m').textContent = 'Saved ✓'; await reopen(); } catch (e) { $('rp_m').textContent = 'Could not save: ' + e.message; } };
    $('rp_lsg').onclick = async () => { const id = await pickList($('rp_ls').value); if (!id) return; if (!MEM.some((m) => m.list_id === id && m.customer === p.name && !m.contact_id)) await post('crm_list_members', { list_id: id, customer: p.name, added_by: ME || null }); await reopen(); };
    d.querySelectorAll('[data-pl]').forEach((s) => (s.onchange = async () => { if (!s.value) return; const id = await pickList(s.value); if (!id) return; const cid = +s.dataset.pl;
      if (!MEM.some((m) => m.list_id === id && m.contact_id === cid)) await post('crm_list_members', { list_id: id, customer: p.name, contact_id: cid, email: (CT.find((c) => c.id === cid) || {}).email || null, added_by: ME || null }); await reopen(); }));
    const personForm = (c) => { c = c || {};
      $('rp_pform').innerHTML = `<div class="form" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));align-items:end;margin-top:8px;padding:10px;background:#F3F5F8;border-radius:8px">
        <div><label>Name</label><input id="pp_n" value="${esc(c.name || '')}"></div><div><label>Job title</label><input id="pp_t" value="${esc(c.job_title || '')}" placeholder="e.g. Fleet Manager"></div>
        <div><label>Type</label><select id="pp_r">${['Director', 'Fleet', 'Operations', 'Transport', 'Procurement', 'Accounts', 'Other'].map((r) => `<option ${r === c.role ? 'selected' : ''}>${r}</option>`).join('')}</select></div>
        <div><label>Email</label><input id="pp_e" type="email" value="${esc(c.email || '')}"></div><div><label>Phone</label><input id="pp_p" value="${esc(c.phone || '')}"></div><div><label>Mobile</label><input id="pp_m" value="${esc(c.mobile || '')}"></div>
        <div><label>LinkedIn</label><input id="pp_l" value="${esc(c.linkedin || '')}"></div><div><label>Where it came from</label><input id="pp_s" value="${esc(c.info_source || '')}" placeholder="e.g. met at show, their website"></div>
        <div><label class="small" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="pp_u" ${c.unsubscribed ? 'checked' : ''} style="width:auto"> Unsubscribed / do not email</label></div>
        <div style="grid-column:1/-1;display:flex;gap:6px"><button class="mini pri2" id="pp_go">Save person</button>${c.id ? '<button class="mini" id="pp_del">Delete</button>' : ''}<button class="mini" id="pp_x">Cancel</button><span id="pp_msg" class="small"></span></div></div>`;
      $('pp_x').onclick = () => ($('rp_pform').innerHTML = '');
      if ($('pp_del')) $('pp_del').onclick = async () => { if (!confirm('Delete ' + (c.name || 'this person') + '?')) return; await api('crm_contacts?id=eq.' + c.id, { method: 'DELETE' }); await reopen(); };
      $('pp_go').onclick = async () => { const b = { customer: p.name, name: $('pp_n').value.trim() || null, job_title: $('pp_t').value.trim() || null, role: $('pp_r').value, email: $('pp_e').value.trim() || null, phone: $('pp_p').value.trim() || null, mobile: $('pp_m').value.trim() || null,
          linkedin: $('pp_l').value.trim() || null, info_source: $('pp_s').value.trim() || null, unsubscribed: $('pp_u').checked, unsubscribed_at: $('pp_u').checked ? (c.unsubscribed_at || new Date().toISOString()) : null };
        b.email_status = !b.email ? null : (b.email === c.email ? c.email_status || 'Entered' : 'Entered');
        if (!b.name && !b.email) { $('pp_msg').textContent = 'Add a name or email.'; return; }
        try { if (c.id) await patch('crm_contacts?id=eq.' + c.id, b); else await post('crm_contacts', Object.assign(b, { kind: 'Prospect', source: 'Manual' })); await reopen(); } catch (e) { $('pp_msg').textContent = 'Could not save: ' + e.message; } };
    };
    $('rp_padd').onclick = () => personForm(null);
    d.querySelectorAll('[data-pe]').forEach((b) => (b.onclick = () => personForm(CT.find((c) => c.id === +b.dataset.pe))));
  }
})();
