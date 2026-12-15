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
  let P = [], EV = [], TK = [], ME = '', F = { seg: '', pri: '', st: '', q: '', view: 'list' };

  async function load() {
    [P, EV, TK] = await Promise.all([api('crm_customers?select=*&or=(lifecycle.eq.Target,source.eq.Research,prospect_status.not.is.null)&order=name.asc'),
      api('crm_events?select=id,customer,event_date,kind,subject,outcome,logged_by&order=event_date.desc,id.desc').catch(() => []), api('crm_tasks?select=id,customer,title,due_date,status&status=eq.Open').catch(() => [])]);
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
    const sel = P.filter((p) => (!F.seg || p.segment === F.seg) && (!F.pri || p.priority === F.pri) && (!F.st || status(p) === F.st) &&
      (!F.q || [p.name, p.subsector, p.region, p.why_fit].join(' ').toLowerCase().includes(F.q.toLowerCase())));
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
        <input id="pr_q" placeholder="Search name, region, why…" value="${esc(F.q)}" style="width:200px">
        <span style="margin-left:auto;display:flex;gap:6px"><button class="mini ${F.view === 'list' ? 'pri2' : ''}" data-v="list">List</button><button class="mini ${F.view === 'board' ? 'pri2' : ''}" data-v="board">Board</button><button class="mini pri2" id="pr_add">+ Add a target</button></span></div>
      <div id="pr_form"></div><div id="pr_body"></div>`;
    el.querySelectorAll('[data-seg]').forEach((b) => (b.onclick = () => { F.seg = b.dataset.seg; draw(el); }));
    el.querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => { F.view = b.dataset.v; draw(el); }));
    $('pr_pri').onchange = () => { F.pri = $('pr_pri').value; draw(el); };
    $('pr_st').onchange = () => { F.st = $('pr_st').value; draw(el); };
    $('pr_q').oninput = () => { F.q = $('pr_q').value; clearTimeout(window.__prq); window.__prq = setTimeout(() => { draw(el); const i = $('pr_q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); };
    $('pr_add').onclick = () => addForm(el);
    (F.view === 'board' ? board : list)($('pr_body'), sel, el);
  }

  const priPill = (p) => p.priority ? `<span class="pill" style="background:${PRI[p.priority][0]}1a;color:${PRI[p.priority][0]};font-weight:700">${p.priority}</span>` : '';
  const stSel = (p) => `<select data-st="${esc(p.name)}" style="width:auto;font-size:12px;padding:3px 6px;border-left:4px solid ${SCOL[status(p)]}">${STATUS.map((s) => `<option ${s === status(p) ? 'selected' : ''}>${s}</option>`).join('')}</select>`;
  const openLink = (p) => `<a href="#/p-crm?c=${encodeURIComponent(key(p.name))}" data-cn="${esc(p.name)}"><b>${esc(p.name)}</b></a>`;

  function list(box, sel, el) {
    const t = today();
    box.innerHTML = `<div class="card"><div class="box2"><table><thead><tr><th>Company</th><th>Pri</th><th>Sector</th><th>Region</th><th>Why they fit</th><th>Last contact</th><th>Next step</th><th>Status</th><th></th></tr></thead><tbody>
      ${sel.map((p) => { const e = lastEv(p), k = nextTask(p); return `<tr><td>${openLink(p)}${p.website ? `<div class="small"><a href="https://${esc(p.website)}" target="_blank" rel="noopener">${esc(p.website)}</a></div>` : ''}</td><td>${priPill(p)}</td>
        <td class="small">${esc(p.segment || '')}<div class="muted">${esc(p.subsector || '')}</div></td><td class="small">${esc(p.region || '')}</td><td class="small" style="max-width:340px">${esc(p.why_fit || '')}</td>
        <td class="small">${e ? fd(e.event_date) + ' · ' + esc(e.kind || '') + (e.outcome ? '<div class="muted">' + esc(e.outcome).slice(0, 60) + '</div>' : '') : '<span class="muted">never</span>'}</td>
        <td class="small" style="${k && k.due_date && k.due_date < t ? 'color:#B91C1C;font-weight:600' : ''}">${k ? fd(k.due_date) + ' – ' + esc(k.title) : ''}</td><td>${stSel(p)}</td>
        <td style="white-space:nowrap"><button class="mini" data-log="${esc(p.name)}">Log call</button> ${status(p) !== 'Converted' ? `<button class="mini" data-deal="${esc(p.name)}">→ Deal</button>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="9" class="empty">No targets match.</td></tr>'}</tbody></table></div></div>`;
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
    box.querySelectorAll('[data-cn]').forEach((a) => (a.onclick = () => sessionStorage.setItem('ct_cname_' + key(a.dataset.cn), a.dataset.cn)));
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
})();
