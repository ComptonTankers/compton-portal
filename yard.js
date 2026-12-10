/* YARD MAINTENANCE & COMPLIANCE – what has to be done on the yard and when: interceptor, septic tank, PAT testing, fire
   safety, gates, insurance and the rest. A calendar, what's overdue or due soon, a record of every job with its
   certificates and paperwork, and an Outlook calendar file with reminders. Page: p-yard. */
(function () {
  const X = window.CT; if (!X || !X.routes) return;
  const { api, esc, gbp } = X;
  const today = () => new Date().toISOString().slice(0, 10);
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
  const addFreq = (s, f) => { f = +f || 0; if (!s || !f) return null; if (f < 1) return addDays(s, Math.round(f * 28)); const d = new Date(s + 'T12:00:00'), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + Math.round(f)); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return iso(d); };
  const lastThu = (s) => { const d = new Date(s + 'T12:00:00'), e = new Date(d.getFullYear(), d.getMonth() + 1, 0, 12); e.setDate(e.getDate() - ((e.getDay() - 4 + 7) % 7)); return iso(e); };
  // next due after a job done on d: 'last-thu' = the last Thursday of the month (this month's if over 2 weeks away)
  const nextDue = (t, d) => { if (!d) return null; if (t && t.schedule === 'last-thu') { const l = lastThu(d); return days2(d, l) > 14 ? l : lastThu(addFreq(d, 1)); } return addFreq(d, t ? t.freq_months : 0); };
  const days2 = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  const fd = (s) => (s ? new Date(s + (s.length === 10 ? 'T12:00:00' : '')).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
  const days = (s) => Math.round((new Date(s + 'T12:00:00') - new Date(today() + 'T12:00:00')) / 864e5);
  const FREQ = [[0.25, 'Weekly'], [0.5, 'Every 2 weeks'], [1, 'Monthly'], [3, 'Every 3 months'], [6, 'Every 6 months'], [12, 'Yearly'], [24, 'Every 2 years'], [36, 'Every 3 years'], [60, 'Every 5 years'], [0, 'One-off / as needed']];
  const freqT = (t) => (t.schedule === 'last-thu' ? 'Last Thursday of every month' : freqL(t.freq_months));
  const freqL = (f) => { const m = FREQ.find((x) => +x[0] === +f); return m ? m[1] : f ? 'Every ' + f + ' months' : 'As needed'; };
  const CATS = ['Drainage & environment', 'Electrical & gas', 'Fire safety', 'Health & safety', 'Site & security', 'Insurance & admin', 'Other'];
  const OUT = ['Done – all OK', 'Done – actions needed', 'Failed', 'Not done'];
  let T = [], L = [], CH = [], SITES = [], SITE = 1, TAB = 'due', MON = today().slice(0, 7), Q = '';
  const cfg = () => window.SUPABASE_CONFIG;

  async function load() {
    [T, L, SITES, CH] = await Promise.all([api('yard_tasks?select=*&order=sort.asc,id.asc'), api('yard_logs?select=*&order=done_on.desc'), api('park_sites?select=id,name,status,plan&order=id'), api('yard_checks?select=*&order=created_at.desc').catch(() => [])]);
    if (!SITES.some((s) => s.id === SITE)) SITE = (SITES[0] || {}).id;
  }
  const mine = () => T.filter((t) => t.site_id === SITE || t.site_id == null);
  const state = (t) => { if (!t.active) return 'off'; if (!t.next_due) return 'unset'; const d = days(t.next_due); return d < 0 ? 'over' : d <= (t.remind_days ?? 30) ? 'soon' : 'ok'; };
  const pill = (t) => { const s = state(t), d = t.next_due ? days(t.next_due) : null;
    return s === 'over' ? `<span class="yd-p yd-r">Overdue ${-d} day${d === -1 ? '' : 's'}</span>` : s === 'soon' ? `<span class="yd-p yd-o">Due ${d === 0 ? 'today' : 'in ' + d + ' day' + (d === 1 ? '' : 's')}</span>` : s === 'unset' ? '<span class="yd-p yd-m">Date not set</span>' : s === 'off' ? '<span class="yd-p yd-m">Not used</span>' : `<span class="yd-p yd-g">OK</span>`; };
  function style() {
    if (document.getElementById('yd_css')) return; const s = document.createElement('style'); s.id = 'yd_css';
    s.textContent = `.yd-p{display:inline-block;border-radius:10px;padding:1px 8px;font-size:11px;font-weight:600;white-space:nowrap}.yd-g{background:#E7F6EC;color:#166534}.yd-o{background:#FEF3E2;color:#B45309}.yd-r{background:#FDECEC;color:#B3261E}.yd-m{background:#EEF0F3;color:#5B6472}.yd-l{background:#E8EEF9;color:#1E3A8A}
      .yd-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}.yd-tabs button.on{background:#082956;color:#fff;border-color:#082956}
      .yd-cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border:1px solid #E6E9EE;border-radius:10px;overflow:hidden}.yd-cal .h{background:#F6F8FB;font-size:11px;font-weight:600;padding:6px;text-align:center;color:#5B6472}
      .yd-cal .d{min-height:96px;border-top:1px solid #E6E9EE;border-left:1px solid #E6E9EE;padding:4px;font-size:11px}.yd-cal .d:nth-child(7n+1){border-left:0}.yd-cal .d.x{background:#FAFBFC;color:#AEB6C2}.yd-cal .d.t{background:#FFF7F2}.yd-cal .n{font-weight:600;margin-bottom:3px}
      .yd-ev{display:block;border-radius:5px;padding:2px 5px;margin-bottom:3px;cursor:pointer;line-height:1.3;text-decoration:none}.yd-ev.due{background:#E8EEF9;color:#1E3A8A}.yd-ev.over{background:#FDECEC;color:#B3261E}.yd-ev.soon{background:#FEF3E2;color:#B45309}.yd-ev.fut{background:#F1F5F9;color:#64748B}.yd-ev.done{background:#E7F6EC;color:#166534}
      .yd-modal{position:fixed;inset:0;background:rgba(8,41,86,.35);z-index:200;display:flex;justify-content:flex-end}.yd-modal>div{background:#fff;width:min(760px,100%);height:100%;overflow:auto;padding:18px 22px;box-shadow:-6px 0 24px rgba(0,0,0,.15)}
      .yd-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}@media(max-width:700px){.yd-grid{grid-template-columns:1fr}}.yd-doc{display:inline-flex;gap:4px;align-items:center;border:1px solid #E6E9EE;border-radius:6px;padding:2px 8px;margin:2px 4px 2px 0;font-size:12px;text-decoration:none}`;
    document.head.appendChild(s);
  }

  X.routes['p-yard'] = async function (el) {
    style(); el.innerHTML = X.head('Yard maintenance & compliance', '') + '<div class="empty">Loading…</div>';
    try { await load(); } catch (e) { el.innerHTML = X.head('Yard maintenance & compliance', '') + `<div class="card"><div class="hint">Could not load: ${esc(e.message)}</div></div>`; return; }
    draw(el);
    const id = new URLSearchParams((location.hash.split('?')[1]) || '').get('job'); if (id) openJob(el, T.find((t) => t.id === +id));
  };

  function draw(el) {
    const M = mine(), act = M.filter((t) => t.active), over = act.filter((t) => state(t) === 'over'), soon = act.filter((t) => state(t) === 'soon'), unset = act.filter((t) => state(t) === 'unset');
    const fy0 = (() => { const d = new Date(); return (d.getMonth() >= 4 ? d.getFullYear() : d.getFullYear() - 1) + '-05-01'; })(), ids = new Set(M.map((t) => t.id));
    const doneFY = L.filter((l) => ids.has(l.task_id) && l.done_on >= fy0), spend = doneFY.reduce((t, l) => t + (+l.cost || 0), 0);
    el.innerHTML = X.head('Yard maintenance & compliance', 'Everything that has to be checked, serviced, emptied or renewed on the yard, with the paperwork. Frequencies are typical – set them to what your contractor, insurer or the last report says.') +
      `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:10px">${SITES.length > 1 ? `<label class="small">Site <select id="yd_site">${SITES.map((s) => `<option value="${s.id}" ${s.id === SITE ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` : ''}
        <button class="pri2" id="yd_add">+ Add a job</button><button id="yd_ics" title="A calendar file with every due date and a reminder before each one. Open it to add them to Outlook; download it again after changes.">Add reminders to Outlook (.ics)</button></div>` +
      X.tiles([{ l: 'Overdue', v: over.length, s: over.length ? over.slice(0, 2).map((t) => esc(t.name)).join(', ') + (over.length > 2 ? '…' : '') : 'nothing overdue', c: over.length ? 'r' : 'g' },
        { l: 'Due soon', v: soon.length, s: 'within each job’s reminder period', c: soon.length ? 'o' : '' },
        { l: 'Dates not set', v: unset.length, s: unset.length ? 'record when each was last done' : 'all set up', c: unset.length ? 'o' : '' },
        { l: 'Done this financial year', v: doneFY.length, s: 'jobs recorded since ' + fd(fy0) },
        { l: 'Spend this financial year', v: gbp(spend), s: 'from recorded jobs, ex VAT' }]) +
      `<div class="yd-tabs">${[['due', 'Due & overdue'], ['cal', 'Calendar'], ['all', 'All jobs'], ['docs', 'Documents & records']].map(([k, t]) => `<button data-tab="${k}" class="${TAB === k ? 'on' : ''}">${t}</button>`).join('')}</div><div id="yd_body"></div>`;
    el.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { TAB = b.dataset.tab; draw(el); }));
    if (el.querySelector('#yd_site')) el.querySelector('#yd_site').onchange = (e) => { SITE = +e.target.value; draw(el); };
    el.querySelector('#yd_add').onclick = () => openJob(el, null);
    el.querySelector('#yd_ics').onclick = () => ics();
    const body = el.querySelector('#yd_body');
    ({ due: drawDue, cal: drawCal, all: drawAll, docs: drawDocs })[TAB](el, body);
  }
  const row = (t, extra) => `<tr><td><a href="#" data-job="${t.id}"><b>${esc(t.name)}</b></a>${t.legal ? ' <span class="yd-p yd-l" title="A legal requirement or a condition of insurance in most cases">Required</span>' : ''}<div class="small muted">${esc(t.category || '')}</div></td><td>${freqT(t)}</td><td>${fd(t.last_done) || '–'}</td><td>${fd(t.next_due) || '–'}</td><td>${pill(t)}</td><td class="small">${esc(t.contractor || '')}</td>${extra || ''}</tr>`;
  const head = '<thead><tr><th>Job</th><th>How often</th><th>Last done</th><th>Next due</th><th></th><th>Contractor</th></tr></thead>';
  function wireJobs(el, box) { box.querySelectorAll('[data-job]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); openJob(el, T.find((t) => t.id === +a.dataset.job)); })); }

  function drawDue(el, box) {
    const act = mine().filter((t) => t.active), by = (s) => act.filter((t) => state(t) === s).sort((a, b) => (a.next_due || '').localeCompare(b.next_due || ''));
    const next = act.filter((t) => state(t) === 'ok').sort((a, b) => a.next_due.localeCompare(b.next_due)).slice(0, 8);
    const sec = (title, list, hint) => list.length ? `<div class="card"><h3>${title}</h3>${hint ? `<div class="hint">${hint}</div>` : ''}<table>${head}<tbody>${list.map((t) => row(t)).join('')}</tbody></table></div>` : '';
    box.innerHTML = (sec('Overdue', by('over')) + sec('Due soon', by('soon')) +
      sec('Dates not set yet', by('unset'), 'Open each one and record when it was last done (attach the last certificate if you have it) – the next due date is worked out from that. Untick “We need to do this” for anything that doesn’t apply to the yard.') +
      sec('Coming up', next)) || '<div class="card"><div class="empty">Nothing due. </div></div>';
    wireJobs(el, box);
  }

  function drawCal(el, box) {
    const [y, m] = MON.split('-').map(Number), first = new Date(y, m - 1, 1), start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
    const end = new Date(y, m, 0), last = new Date(end); last.setDate(end.getDate() + (7 - ((end.getDay() + 6) % 7) - 1));
    const s0 = iso(start), s1 = iso(last), ev = {};
    const put = (d, h) => { (ev[d] = ev[d] || []).push(h); };
    mine().filter((t) => t.active && t.next_due).forEach((t) => {
      let d = t.next_due, n = 0; const st = state(t);
      if (d < today() && st === 'over' && s0 <= today() && today() <= s1) put(today(), `<a class="yd-ev over" data-job="${t.id}" title="Overdue since ${fd(t.next_due)}">⚠ ${esc(t.name)}</a>`);
      while (d && d <= s1 && n < 400) { if (d >= s0 && !(st === 'over' && d === t.next_due && d < today())) put(d, `<a class="yd-ev ${n === 0 ? (st === 'soon' ? 'soon' : 'due') : 'fut'}" data-job="${t.id}" title="${n ? 'Repeats – projected' : 'Next due'}">${esc(t.name)}</a>`); if (!(+t.freq_months) && t.schedule !== 'last-thu') break; d = t.schedule === 'last-thu' ? lastThu(addFreq(d, 1)) : addFreq(d, t.freq_months); n++; }
    });
    const ids = new Set(mine().map((t) => t.id));
    L.filter((l) => ids.has(l.task_id) && l.done_on >= s0 && l.done_on <= s1).forEach((l) => { const t = T.find((x) => x.id === l.task_id) || {}; put(l.done_on, `<a class="yd-ev done" data-job="${t.id}">✓ ${esc(t.name || '')}</a>`); });
    const cells = []; for (let d = new Date(start); iso(d) <= s1; d.setDate(d.getDate() + 1)) { const k = iso(d); cells.push(`<div class="d ${k.slice(0, 7) !== MON ? 'x' : ''} ${k === today() ? 't' : ''}"><div class="n">${d.getDate()}</div>${(ev[k] || []).join('')}</div>`); }
    box.innerHTML = `<div class="card"><div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><button id="yc_p">‹</button><h3 style="margin:0;min-width:170px;text-align:center">${first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h3><button id="yc_n">›</button><button id="yc_t" class="mini">This month</button>
      <span class="small muted" style="margin-left:auto"><span class="yd-ev due" style="display:inline">due</span> <span class="yd-ev soon" style="display:inline">due soon</span> <span class="yd-ev over" style="display:inline">overdue</span> <span class="yd-ev fut" style="display:inline">repeats</span> <span class="yd-ev done" style="display:inline">done</span></span></div>
      <div class="yd-cal">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<div class="h">${d}</div>`).join('')}${cells.join('')}</div></div>`;
    const mv = (k) => { const d = new Date(y, m - 1 + k, 1); MON = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); drawCal(el, box); };
    box.querySelector('#yc_p').onclick = () => mv(-1); box.querySelector('#yc_n').onclick = () => mv(1); box.querySelector('#yc_t').onclick = () => { MON = today().slice(0, 7); drawCal(el, box); };
    wireJobs(el, box);
  }

  function drawAll(el, box) {
    const M = mine();
    box.innerHTML = CATS.map((c) => { const r = M.filter((t) => (t.category || 'Other') === c || (c === 'Other' && !CATS.includes(t.category))); if (!r.length) return '';
      return `<div class="card"><h3>${c}</h3><table>${head.replace('</tr></thead>', '<th class="n">Records</th></tr></thead>')}<tbody>${r.map((t) => row(t, `<td class="n">${L.filter((l) => l.task_id === t.id).length || ''}</td>`)).join('')}</tbody></table></div>`; }).join('');
    wireJobs(el, box);
  }

  function drawDocs(el, box) {
    const ids = new Set(mine().map((t) => t.id)), rows = L.filter((l) => ids.has(l.task_id)).filter((l) => { if (!Q) return true; const t = T.find((x) => x.id === l.task_id) || {}; return [t.name, t.category, l.contractor, l.notes, l.outcome, ...(l.docs || []).map((d) => d.name)].join(' ').toLowerCase().includes(Q.toLowerCase()); });
    box.innerHTML = `<div class="card"><div style="display:flex;gap:8px;align-items:center;margin-bottom:8px"><input id="yd_q" placeholder="Search records, contractors, file names…" value="${esc(Q)}" style="max-width:360px"><span class="small muted">${rows.length} record${rows.length === 1 ? '' : 's'} · ${rows.reduce((t, l) => t + (l.docs || []).length, 0)} documents</span></div>
      <table><thead><tr><th>Date</th><th>Job</th><th>Contractor</th><th>Outcome</th><th class="n">Cost</th><th>Documents</th><th>Notes</th></tr></thead><tbody>${rows.map((l) => { const t = T.find((x) => x.id === l.task_id) || {};
        return `<tr><td style="white-space:nowrap">${fd(l.done_on)}</td><td><a href="#" data-job="${t.id}">${esc(t.name || '')}</a></td><td>${esc(l.contractor || '')}</td><td>${esc(l.outcome || '')}</td><td class="n">${l.cost != null ? gbp(l.cost) : ''}</td><td>${docLinks(l)}</td><td class="small">${esc(l.notes || '')}</td></tr>`; }).join('') || '<tr><td colspan="7" class="empty">No records yet. Open a job and press “Record as done” to add one with its certificate.</td></tr>'}</tbody></table></div>`;
    const q = box.querySelector('#yd_q'); q.oninput = () => { Q = q.value; clearTimeout(q._t); q._t = setTimeout(() => { drawDocs(el, box); const n = box.querySelector('#yd_q'); n.focus(); n.setSelectionRange(Q.length, Q.length); }, 250); };
    wireJobs(el, box); wireDocs(box);
  }
  const docLinks = (l) => (l.docs || []).map((d, i) => `<a href="#" class="yd-doc" data-doc="${l.id}:${i}" title="${esc(d.name)}">📄 ${esc(d.name.length > 28 ? d.name.slice(0, 25) + '…' : d.name)}</a>`).join('');
  function wireDocs(box) { box.querySelectorAll('[data-doc]').forEach((a) => (a.onclick = async (e) => { e.preventDefault(); const [lid, i] = a.dataset.doc.split(':'); const d = (L.find((l) => l.id === +lid).docs || [])[+i]; const w = window.open('', '_blank');
    try { const u = await signed(d.path); if (w) w.location = u; else location.href = u; } catch (err) { if (w) w.close(); alert('Could not open the file: ' + err.message); } })); }
  async function signed(path) {
    const ss = await X.session(), r = await fetch(cfg().url + '/storage/v1/object/sign/yard-docs/' + path.split('/').map(encodeURIComponent).join('/'), { method: 'POST', headers: { apikey: cfg().anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 3600 }) });
    const j = await r.json(); if (!r.ok || !j.signedURL) throw new Error(j.message || r.status); return cfg().url + '/storage/v1' + j.signedURL;
  }
  async function upload(taskId, file) {
    const ss = await X.session(), safe = file.name.replace(/[^\w.\-]+/g, '_').slice(-80), path = `${taskId}/${Date.now().toString(36)}-${safe}`;
    const r = await fetch(cfg().url + '/storage/v1/object/yard-docs/' + path, { method: 'POST', headers: { apikey: cfg().anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': file.type || 'application/octet-stream', 'x-upsert': 'false' }, body: file });
    if (!r.ok) throw new Error('upload of ' + file.name + ' failed (' + r.status + ')');
    return { path, name: file.name, size: file.size, type: file.type };
  }

  // ------------------------------------------------------------ one job: details, record as done, history
  function openJob(el, t0) {
    const t = t0 || { site_id: SITE, category: CATS[0], freq_months: 12, active: true, legal: false, remind_days: 30 }, logs = t.id ? L.filter((l) => l.task_id === t.id) : [];
    const md = document.createElement('div'); md.className = 'yd-modal';
    md.innerHTML = `<div><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h2 style="margin:0">${t.id ? esc(t.name) : 'New job'}</h2><button id="yj_x">Close</button></div>
      ${t.id ? `<div style="margin:6px 0 10px">${pill(t)} ${t.legal ? '<span class="yd-p yd-l">Required</span>' : ''}</div>` : ''}
      ${t.guidance ? `<div class="note" style="margin-bottom:10px">${esc(t.guidance)}</div>` : ''}
      ${t.id && t.check_kind ? checkCard(t) : ''}
      ${t.id ? `<div class="card" style="border:2px solid ${t.check_kind ? '#E6E9EE' : '#F15C16'}"><h3 style="margin-top:0">Record as done${t.check_kind ? ' <span class="small muted">(by hand – the check link does this for you)</span>' : ''}</h3><div class="yd-grid">
          <label>Date done<input id="yl_date" type="date" value="${today()}"></label><label>Contractor<input id="yl_con" value="${esc(t.contractor || '')}"></label><label>Cost £ (ex VAT)<input id="yl_cost" type="number" step="0.01" value="${t.est_cost ?? ''}"></label>
          <label>Outcome<select id="yl_out">${OUT.map((o) => `<option>${o}</option>`).join('')}</select></label><label style="grid-column:span 2">Notes / actions<input id="yl_notes" placeholder="e.g. 2,400 L removed, consignment note 12345; alarm tested OK"></label></div>
          <label style="display:block;margin-top:8px">Certificates, reports, waste notes, invoices or photos<input id="yl_files" type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.heic,.doc,.docx,.xls,.xlsx"></label>
          <div style="margin-top:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="pri2" id="yl_save">Save record</button><span class="small muted" id="yl_next"></span><span id="yl_msg" class="small"></span></div></div>` : ''}
      <div class="card"><h3 style="margin-top:0">Job details</h3><div class="yd-grid">
        <label style="grid-column:span 2">Job<input id="yj_name" value="${esc(t.name || '')}"></label><label>Category<select id="yj_cat">${CATS.map((c) => `<option ${c === t.category ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        <label>How often${t.schedule === 'last-thu' ? ' <span class="small muted">(last Thursday of every month)</span>' : ''}<select id="yj_freq">${FREQ.map(([v, l]) => `<option value="${v}" ${+v === +t.freq_months ? 'selected' : ''}>${l}</option>`).join('')}${FREQ.some(([v]) => +v === +t.freq_months) ? '' : `<option value="${t.freq_months}" selected>Every ${t.freq_months} months</option>`}</select></label>
        <label>Last done<input id="yj_last" type="date" value="${t.last_done || ''}"></label><label>Next due<input id="yj_next" type="date" value="${t.next_due || ''}"></label>
        <label>Remind me (days before)<input id="yj_rem" type="number" min="0" value="${t.remind_days ?? 30}"></label><label>Contractor<input id="yj_con" value="${esc(t.contractor || '')}"></label><label>Contractor phone / email<input id="yj_contact" value="${esc(t.contact || '')}"></label>
        <label>Usual cost £<input id="yj_cost" type="number" step="0.01" value="${t.est_cost ?? ''}"></label><label style="grid-column:span 2">Notes<input id="yj_notes" value="${esc(t.notes || '')}"></label>
        <label style="grid-column:span 3">What it involves / why (guidance)<textarea id="yj_guid" rows="2" style="width:100%;display:block">${esc(t.guidance || '')}</textarea></label></div>
        <div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:6px"><label class="small"><input type="checkbox" id="yj_act" ${t.active !== false ? 'checked' : ''} style="width:auto"> We need to do this at this yard</label><label class="small"><input type="checkbox" id="yj_legal" ${t.legal ? 'checked' : ''} style="width:auto"> Legal or insurance requirement</label></div>
        <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="pri2" id="yj_save">Save details</button>${t.id ? '<button id="yj_del" style="margin-left:auto">Delete job</button>' : ''}<span id="yj_msg" class="small"></span></div>
        <div class="small muted" style="margin-top:4px">Change “Last done” and the next due date fills in from how often it’s done. You can also type a next due date yourself.</div></div>
      ${t.id ? `<div class="card"><h3 style="margin-top:0">History</h3><table><thead><tr><th>Date</th><th>Contractor</th><th>Outcome</th><th class="n">Cost</th><th>Documents</th><th>Notes</th><th></th></tr></thead><tbody>${logs.map((l) => `<tr><td style="white-space:nowrap">${fd(l.done_on)}</td><td>${esc(l.contractor || '')}</td><td>${esc(l.outcome || '')}</td><td class="n">${l.cost != null ? gbp(l.cost) : ''}</td><td>${docLinks(l)}<label class="small" style="cursor:pointer;color:#164698">+ add<input type="file" multiple data-addto="${l.id}" style="display:none"></label></td><td class="small">${esc(l.notes || '')}${l.created_by ? '<div class="muted">by ' + esc(l.created_by) + '</div>' : ''}</td><td><a href="#" class="small" data-ldel="${l.id}">delete</a></td></tr>`).join('') || '<tr><td colspan="7" class="empty">Nothing recorded yet.</td></tr>'}</tbody></table></div>` : ''}</div>`;
    document.body.appendChild(md);
    const $ = (s) => md.querySelector(s), close = () => md.remove(), redraw = async () => { await load(); draw(el); close(); openJob(el, T.find((x) => x.id === (t.id || 0))); };
    md.onclick = (e) => { if (e.target === md) close(); }; $('#yj_x').onclick = close;
    const nextHint = () => { if (!$('#yl_date')) return; const n = nextDue(Object.assign({}, t, { freq_months: +$('#yj_freq').value }), $('#yl_date').value); $('#yl_next').textContent = n ? 'Next due will be ' + fd(n) : ''; };
    if ($('#yl_date')) { $('#yl_date').onchange = nextHint; nextHint(); }
    $('#yj_last').onchange = () => { const n = nextDue(Object.assign({}, t, { freq_months: +$('#yj_freq').value }), $('#yj_last').value); if (n) $('#yj_next').value = n; };
    $('#yj_freq').onchange = () => { const n = nextDue(Object.assign({}, t, { freq_months: +$('#yj_freq').value }), $('#yj_last').value); if (n) $('#yj_next').value = n; nextHint(); };
    $('#yj_save').onclick = async () => {
      const g = (k) => $('#yj_' + k).value.trim(), b = { site_id: t.site_id ?? SITE, name: g('name'), category: g('cat'), freq_months: +g('freq') || null, last_done: g('last') || null, next_due: g('next') || null, remind_days: +g('rem') || 0, contractor: g('con') || null, contact: g('contact') || null,
        est_cost: g('cost') === '' ? null : +g('cost'), notes: g('notes') || null, guidance: g('guid') || null, active: $('#yj_act').checked, legal: $('#yj_legal').checked, updated_at: new Date().toISOString() };
      if (!b.name) { $('#yj_msg').textContent = 'Give the job a name.'; return; }
      if (!t.id) b.sort = Math.max(0, ...T.map((x) => x.sort || 0)) + 1;
      try { const [r] = await api(t.id ? 'yard_tasks?id=eq.' + t.id : 'yard_tasks', { method: t.id ? 'PATCH' : 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(b) }); t.id = r.id; await redraw(); } catch (e) { $('#yj_msg').textContent = 'Could not save: ' + e.message; }
    };
    if ($('#yj_del')) $('#yj_del').onclick = async (e) => { if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = logs.length ? 'Delete it and its ' + logs.length + ' records?' : 'Click again to delete'; return; } await api('yard_tasks?id=eq.' + t.id, { method: 'DELETE' }); await load(); draw(el); close(); };
    if ($('#yl_save')) $('#yl_save').onclick = async () => {
      const btn = $('#yl_save'), msg = (x, ok) => ($('#yl_msg').innerHTML = `<span style="color:${ok ? '#15803D' : '#B3261E'}">${esc(x)}</span>`), date = $('#yl_date').value;
      if (!date) { msg('Add the date it was done.'); return; }
      btn.disabled = true; btn.textContent = 'Saving…';
      try {
        const files = [...$('#yl_files').files], docs = []; for (const f of files) { btn.textContent = 'Uploading ' + (docs.length + 1) + ' of ' + files.length + '…'; docs.push(await upload(t.id, f)); }
        const ss = await X.session(), by = (ss && ss.user && (ss.user.user_metadata?.name || ss.user.email)) || null, out = $('#yl_out').value;
        await api('yard_logs', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ task_id: t.id, done_on: date, contractor: $('#yl_con').value.trim() || null, cost: $('#yl_cost').value === '' ? null : +$('#yl_cost').value, outcome: out, notes: $('#yl_notes').value.trim() || null, docs, created_by: by }) });
        if (out !== 'Not done' && (!t.last_done || date >= t.last_done)) { const nx = nextDue(Object.assign({}, t, { freq_months: +$('#yj_freq').value || t.freq_months }), date); await api('yard_tasks?id=eq.' + t.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ last_done: date, next_due: nx || t.next_due, contractor: $('#yl_con').value.trim() || t.contractor, updated_at: new Date().toISOString() }) }); }
        await redraw();
      } catch (e) { msg('Could not save: ' + e.message); btn.disabled = false; btn.textContent = 'Save record'; }
    };
    md.querySelectorAll('[data-addto]').forEach((inp) => (inp.onchange = async () => { const l = L.find((x) => x.id === +inp.dataset.addto), add = [];
      try { for (const f of inp.files) add.push(await upload(t.id, f)); await api('yard_logs?id=eq.' + l.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ docs: (l.docs || []).concat(add) }) }); await redraw(); } catch (e) { alert('Could not upload: ' + e.message); } }));
    md.querySelectorAll('[data-ldel]').forEach((a) => (a.onclick = async (e) => { e.preventDefault(); const l = L.find((x) => x.id === +a.dataset.ldel); if (!confirm('Delete the record from ' + fd(l.done_on) + (l.docs && l.docs.length ? ' and its ' + l.docs.length + ' document(s)' : '') + '?')) return;
      try { if ((l.docs || []).length) { const ss = await X.session(); await fetch(cfg().url + '/storage/v1/object/yard-docs', { method: 'DELETE', headers: { apikey: cfg().anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: l.docs.map((d) => d.path) }) }).catch(() => {}); }
        await api('yard_logs?id=eq.' + l.id, { method: 'DELETE' }); await redraw(); } catch (err) { alert('Could not delete: ' + err.message); } }));
    wireDocs(md); wireChecks(el, md, t);
  }

  // ------------------------------------------------------------ check links (fire extinguishers): sent to staff like an inspection link
  const checkLink = (c) => base() + 'check/#t=' + c.id;
  const base = () => location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '');
  const exList = (t) => { const s = SITES.find((x) => x.id === (t.site_id || SITE)) || {}; return ((s.plan && s.plan.safety) || []).filter((o) => o.kind === 'fire'); };
  function checkCard(t) {
    const cs = CH.filter((c) => c.task_id === t.id), ex = exList(t), open = cs.filter((c) => c.status === 'open');
    const placed = ex.filter((o) => o.label).length;
    return `<div class="card" style="border:2px solid #F15C16"><h3 style="margin-top:0">Check link</h3>
      <div class="hint">Send a link to a member of staff. On their phone it takes them to each extinguisher in turn – with a map and where it is – to photograph it and answer the checks. When they submit, it’s recorded here with the photos and the next check is set for the last Thursday of next month.</div>
      <div class="small" style="margin:6px 0">${ex.length} extinguishers on the yard map${ex.length && placed < ex.length ? ` · <span style="color:#B45309">${ex.length - placed} have no “where” note yet</span>` : ''} · <a href="#/p-parkmap">Yard map → Edit layout</a> to move them or add notes.</div>
      <div class="yd-grid" style="align-items:end"><label>Send to (name)<input id="yc_to" placeholder="e.g. Dave in the yard"></label><label style="grid-column:span 2">Note for them (optional)<input id="yc_note" placeholder="e.g. Please do this before 4pm Thursday"></label></div>
      <div style="margin-top:8px"><button class="pri2" id="yc_new" ${ex.length ? '' : 'disabled title="Put the extinguishers on the yard map first"'}>Create check link</button></div><div id="yc_out"></div>
      ${cs.length ? `<table style="margin-top:10px"><thead><tr><th>Created</th><th>Sent to</th><th>Status</th><th>Result</th><th></th></tr></thead><tbody>${cs.map((c) => { const it = (c.data && c.data.items) || [], fails = it.filter((x) => x.found === 'no' || Object.values(x.answers || {}).includes('no')).length, doneN = it.filter((x) => x.found === 'no' || x.photo).length;
        return `<tr><td>${fd(c.created_at.slice(0, 10))}</td><td>${esc(c.sent_to || '')}</td><td>${c.status === 'submitted' ? '<span class="yd-p yd-g">Submitted ' + fd((c.submitted_at || '').slice(0, 10)) + '</span><div class="small muted">by ' + esc(c.submitted_by || '') + '</div>' : c.status === 'open' ? `<span class="yd-p yd-o">${c.started_at ? 'In progress – ' + doneN + ' of ' + ex.length : 'Not started'}</span>` : '<span class="yd-p yd-m">' + esc(c.status) + '</span>'}</td>
          <td>${c.status === 'submitted' ? (fails ? `<span class="yd-p yd-r">${fails} need action</span>` : '<span class="yd-p yd-g">All OK</span>') : ''}</td>
          <td style="white-space:nowrap">${c.status === 'open' ? `<button class="mini" data-cshow="${c.id}">Link</button> <a href="#" class="small" data-ccancel="${c.id}">cancel</a>` : ''}${c.status === 'submitted' ? `<button class="mini" data-cview="${c.id}">View results</button> <button class="mini" data-ccert="${c.id}">Certificate</button>` : ''}</td></tr>`; }).join('')}</tbody></table>` : ''}</div>`;
  }
  function showLink(md, c) {
    const link = checkLink(c), m = `Hi${c.sent_to ? ' ' + c.sent_to.split(' ')[0] : ''}, please do the monthly fire extinguisher check today – it takes you to each one on your phone, photo and a few checks: ${link}${c.notes ? ' (' + c.notes + ')' : ''}`;
    md.querySelector('#yc_out').innerHTML = `<div class="box2" style="padding:10px;margin-top:8px"><b>Link for ${esc(c.sent_to || 'the check')}</b><input readonly value="${esc(link)}" onclick="this.select()" style="margin-top:6px">
      <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap"><button class="mini" id="yc_cp">Copy message</button><a class="mini" style="text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(m)}">WhatsApp</a><a class="mini" style="text-decoration:none" href="sms:?&body=${encodeURIComponent(m)}">Text message</a><a class="mini" style="text-decoration:none" target="_blank" href="${esc(link)}">Open it</a></div></div>`;
    md.querySelector('#yc_cp').onclick = async () => { try { await navigator.clipboard.writeText(m); md.querySelector('#yc_cp').textContent = 'Copied ✓'; } catch (e) { prompt('Copy this message', m); } };
  }
  function wireChecks(el, md, t) {
    if (!t.check_kind || !md.querySelector('#yc_new')) return;
    md.querySelector('#yc_new').onclick = async () => {
      try { const ss = await X.session(), by = (ss && ss.user && (ss.user.user_metadata?.name || ss.user.email)) || null;
        const [c] = await api('yard_checks', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ task_id: t.id, site_id: t.site_id || SITE, kind: t.check_kind, sent_to: md.querySelector('#yc_to').value.trim() || null, notes: md.querySelector('#yc_note').value.trim() || null, due_date: t.next_due, created_by: by }) });
        CH.unshift(c); md.remove(); openJob(el, t); const m2 = document.querySelector('.yd-modal'); if (m2) showLink(m2, c); }
      catch (e) { md.querySelector('#yc_out').innerHTML = `<div class="small" style="color:#B3261E">Could not create the link: ${esc(e.message)}</div>`; } };
    md.querySelectorAll('[data-cshow]').forEach((b) => (b.onclick = () => showLink(md, CH.find((c) => c.id === b.dataset.cshow))));
    md.querySelectorAll('[data-ccancel]').forEach((a) => (a.onclick = async (e) => { e.preventDefault(); if (!confirm('Cancel this check link? It will stop working.')) return; await api('yard_checks?id=eq.' + a.dataset.ccancel, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'cancelled' }) }); await load(); md.remove(); openJob(el, T.find((x) => x.id === t.id)); }));
    md.querySelectorAll('[data-cview]').forEach((b) => (b.onclick = () => viewCheck(CH.find((c) => c.id === b.dataset.cview), t)));
    md.querySelectorAll('[data-ccert]').forEach((b) => (b.onclick = () => certificate(CH.find((c) => c.id === b.dataset.ccert), t)));
  }
  async function viewCheck(c, t) {
    const it = (c.data && c.data.items) || [], ex = exList(t), v = document.createElement('div'); v.className = 'yd-modal';
    v.innerHTML = `<div><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0">Extinguisher check – ${fd((c.submitted_at || '').slice(0, 10))}</h2><span><button class="pri2" id="cv_pdf">Certificate (PDF)</button> <button id="cv_x">Close</button></span></div>
      <div class="small muted" style="margin:4px 0 10px">Checked by ${esc(c.submitted_by || '')}${c.sent_to ? ' · sent to ' + esc(c.sent_to) : ''}</div>
      ${it.map((x, k) => { const e = ex.find((o) => o.code === x.code) || {}, bad = x.found === 'no' || Object.values(x.answers || {}).includes('no');
        return `<div class="card" style="display:flex;gap:14px;flex-wrap:wrap;${bad ? 'border-left:4px solid #DC2626' : ''}"><div style="width:220px;max-width:100%">${x.photo ? `<img data-ph="${esc(x.photo)}" alt="${esc(x.code)}" style="width:100%;border-radius:8px;background:#EEF0F3;min-height:140px;object-fit:cover">` : '<div class="empty">No photo</div>'}</div>
          <div style="flex:1;min-width:220px"><h3 style="margin:0">${esc(x.code)} ${bad ? '<span class="yd-p yd-r">Needs action</span>' : '<span class="yd-p yd-g">OK</span>'}</h3><div class="small muted">${esc(e.label || '')}${x.type ? ' · ' + esc(x.type) : ''}</div>
          ${x.found === 'no' ? '<p><b style="color:#B3261E">Not found.</b></p>' : `<div style="margin-top:6px">${Object.entries(x.answers || {}).map(([q, a]) => `<div class="small">${a === 'yes' ? '✅' : a === 'no' ? '❌' : '➖'} ${esc(q)}</div>`).join('')}</div>`}
          ${x.note ? `<div class="note" style="margin-top:6px">${esc(x.note)}</div>` : ''}</div></div>`; }).join('')}</div>`;
    document.body.appendChild(v); v.onclick = (e) => { if (e.target === v) v.remove(); }; v.querySelector('#cv_x').onclick = () => v.remove(); v.querySelector('#cv_pdf').onclick = () => certificate(c, t);
    for (const img of v.querySelectorAll('[data-ph]')) { try { img.src = await signed(img.dataset.ph); img.style.cursor = 'zoom-in'; img.onclick = () => window.open(img.src, '_blank'); } catch (e) { img.alt = 'Photo could not be loaded'; } }
  }


  // ------------------------------------------------------------ inspection certificate (print / save as PDF), with the photos
  async function certificate(c, t) {
    const w = window.open('', '_blank'); if (!w) { alert('Allow pop-ups for the portal to open the certificate.'); return; }
    w.document.write('<p style="font-family:Arial;padding:30px">Preparing the certificate…</p>');
    const it = (c.data && c.data.items) || [], ex = exList(t), site = SITES.find((x) => x.id === (c.site_id || t.site_id || SITE)) || {}, B = base();
    const bad = it.filter((x) => x.found === 'no' || Object.values(x.answers || {}).includes('no')), ok = !bad.length;
    const when = c.submitted_at ? new Date(c.submitted_at) : new Date(), dl = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    const no = 'FEC-' + when.getFullYear() + String(when.getMonth() + 1).padStart(2, '0') + '-' + String(c.id).slice(0, 4).toUpperCase();
    const log = L.find((l) => l.id === c.log_id), task = T.find((x) => x.id === c.task_id) || t;
    const next = task.next_due && task.next_due > iso(when) ? task.next_due : nextDue(task, iso(when));
    const ph = {}; await Promise.all(it.filter((x) => x.photo).map(async (x) => { try { const b = await (await fetch(await signed(x.photo))).blob(); ph[x.code] = await new Promise((res) => { const i = new Image(), u = URL.createObjectURL(b); i.onload = () => { const k = Math.min(1, 900 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', 0.78)); }; i.onerror = () => res(null); i.src = u; });  /* small JPEGs keep the PDF small */ } catch (e) {} }));
    const QS = ['In place', 'Sign in place', 'Mounted securely', 'Pin & seal intact', 'Gauge in green', 'No damage or leaks', 'Hose & nozzle OK', 'Label readable', 'Serviced in last 12 months'];
    const mark = (a) => (a === 'yes' ? '<span class="tk">✓</span>' : a === 'no' ? '<span class="xx">✗</span>' : a === 'na' ? '<span class="na">N/A</span>' : '–');
    const card = (x) => { const e = ex.find((o) => o.code === x.code) || {}, fail = x.found === 'no' || Object.values(x.answers || {}).includes('no');
      return `<div class="ex ${fail ? 'f' : ''}"><div class="pic">${ph[x.code] ? `<img src="${ph[x.code]}" alt="${esc(x.code)}">` : '<div class="nop">No photo</div>'}</div>
        <div class="det"><div class="eh"><b>${esc(x.code)}</b><span class="res ${fail ? 'r' : 'g'}">${x.found === 'no' ? 'NOT FOUND' : fail ? 'ACTION NEEDED' : 'PASS'}</span></div>
        <div class="loc">${esc(e.label || '')}${x.type ? ' · ' + esc(x.type) : ''}</div>
        ${x.found === 'no' ? '' : `<table class="ck">${QS.map((q) => `<tr><td>${esc(q)}</td><td>${mark((x.answers || {})[q])}</td></tr>`).join('')}</table>`}
        ${x.note ? `<div class="nt">${esc(x.note)}</div>` : ''}</div></div>`; };
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${no} – Fire extinguisher inspection certificate</title>
      <style>@import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700&display=swap');@page{size:A4;margin:0}
      *{box-sizing:border-box}body{margin:0;font-family:Poppins,Arial,sans-serif;color:#0B2A66;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      .pg{width:210mm;height:297mm;overflow:hidden;padding:0;page-break-after:always;position:relative}.pg:last-child{page-break-after:auto}
      .frame{height:297mm;padding:0 14mm 33mm;position:relative;overflow:hidden}.frame>*{position:relative;z-index:1}.frame>.wm{position:absolute;z-index:0;right:-45mm;bottom:22mm;height:180mm;opacity:.5}.band{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #F15C16;padding:9mm 0 2.5mm;margin-bottom:1mm}.band .lgs{display:flex;align-items:center;gap:14px}.band .lgs img{height:46px}.band .lgs img+img{height:36px;padding-left:14px;border-left:1px solid #D5DBE5}.band .r{color:#82868C;font-size:8.5pt;text-align:right;line-height:1.5}.band .r b{color:#082956}.frame>.fband{position:absolute;left:14mm;right:14mm;bottom:7mm}.fband .cta{background:#F15C16;color:#fff;border-radius:8px;padding:9px 14px;display:flex;justify-content:space-between;align-items:center;font-weight:600;font-size:9.5pt}.fband .cta span{font-weight:400;font-size:8.5pt}.fband .ft{border-top:1px solid #E6E9EE;margin-top:3mm;padding-top:2mm;color:#82868C;font-size:7.5pt;text-align:center}
      
      .ttl{text-align:center;margin:5mm 0 1mm}.ttl .k{letter-spacing:4px;font-size:10pt;color:#E4611D;font-weight:700;text-transform:uppercase}.ttl h1{font-size:25pt;margin:4px 0 2px;letter-spacing:.5px}.ttl .s{color:#64748B;font-size:10pt}
      .rule{height:2px;background:linear-gradient(90deg,transparent,#E4611D,transparent);margin:4mm 20mm}
      .cert{font-size:11pt;line-height:1.7;text-align:center;margin:0 8mm}.cert b{font-size:12pt}
      .seal{width:32mm;height:32mm;border-radius:50%;margin:4mm auto 3mm;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#fff;font-weight:700;border:4px double #fff;box-shadow:0 0 0 2.5mm ${ok ? '#E4611D' : '#F5B5B5'}}
      .seal.g{background:#0B2A66}.seal.r{background:#C8102E}.seal .big{font-size:16pt;line-height:1}.seal .sm{font-size:8pt;letter-spacing:1.5px;margin-top:4px}
      .facts{display:grid;grid-template-columns:1fr 1fr 1fr;gap:2.5mm 6mm;margin:3mm 2mm;font-size:9pt}.facts div{border-bottom:1px solid #E6E9EE;padding-bottom:2mm}.facts span{display:block;color:#64748B;font-size:8pt;text-transform:uppercase;letter-spacing:1px}
      table.sum{width:100%;border-collapse:collapse;font-size:8.5pt;margin-top:3mm}table.sum th{background:#0B2A66;color:#fff;padding:4px 6px;text-align:left;font-weight:600}table.sum td{border-bottom:1px solid #E6E9EE;padding:3px 6px}
      .res{border-radius:10px;padding:1px 8px;font-size:8pt;font-weight:700}.res.g{background:#E7F6EC;color:#166534}.res.r{background:#FDECEC;color:#B3261E}
      .act{background:#FDECEC;border:1px solid #F5B5B5;border-radius:8px;padding:2mm 4mm;margin-top:3mm;font-size:8.5pt;line-height:1.45}
      .sig{margin:6mm 4mm 0;display:grid;grid-template-columns:1fr 1fr;gap:10mm;font-size:8.5pt}.sig div{border-top:1px solid #0B2A66;padding-top:2mm;color:#64748B}.sig b{display:block;color:#0B2A66;font-size:11pt;margin-bottom:1mm}
      .foot{text-align:center;font-size:7pt;color:#94A3B8;margin-top:4mm}
      .h2{font-size:14pt;margin:0 0 4mm;display:flex;justify-content:space-between;align-items:baseline}.h2 small{font-size:9pt;color:#64748B;font-weight:400}
      .ex{display:flex;gap:6mm;border:1px solid #E6E9EE;border-radius:8px;padding:3mm;margin-bottom:3mm;break-inside:avoid}.ex.f{border-left:4px solid #DC2626}
      .pic{width:46mm;flex:none}.pic img{width:46mm;height:52mm;object-fit:cover;border-radius:6px;display:block}.nop{width:46mm;height:52mm;border-radius:6px;background:#EEF0F3;display:flex;align-items:center;justify-content:center;color:#94A3B8}
      .det{flex:1}.eh{display:flex;justify-content:space-between;align-items:center;font-size:12.5pt}.loc{color:#64748B;font-size:8.5pt;margin:0.5mm 0 1.5mm}
      table.ck{width:100%;border-collapse:collapse;font-size:8pt}table.ck td{padding:0.45mm 0;border-bottom:1px dotted #E2E8F0}table.ck td:last-child{text-align:right;width:14mm}
      .tk{color:#16A34A;font-weight:700}.xx{color:#DC2626;font-weight:700}.na{color:#64748B;font-size:8pt}.nt{background:#FFF7F2;border-radius:6px;padding:1.5mm 3mm;margin-top:2mm;font-size:8.5pt}
      @media screen{body{background:#E5E9F0}.pg{margin:10px auto;background:#fff;box-shadow:0 2px 12px rgba(0,0,0,.15)}}</style></head><body>
      <div class="pg"><div class="frame"><img class="wm" src="${B}pack/brand-kit/bg_swoosh_t.png" alt="">
        <div class="band"><span class="lgs"><img src="${B}assets/compton-logo.png" alt="Compton Tankers"><img src="${B}assets/tanker-rent-logo.png" alt="Tanker Rent UK"></span><span class="r"><b>Tanker Rent UK Ltd</b>, trading as Compton Tankers<br>01525 371 707 · info@comptontankers.com</span></div>
        <div class="ttl"><div class="k">Certificate of inspection</div><h1>Fire Extinguisher Monthly Check</h1><div class="s">Certificate No. ${no}</div></div><div class="rule"></div>
        <div class="cert">This is to certify that the fire extinguishers at<br><b>${esc(site.name || '')}${site.location ? ', ' + esc(site.location) : ''}</b><br>were visually inspected on <b>${dl(when)}</b> by <b>${esc(c.submitted_by || '')}</b>.</div>
        <div class="seal ${ok ? 'g' : 'r'}"><div class="big">${ok ? 'PASS' : 'ACTION'}</div><div class="sm">${ok ? 'ALL ' + it.length + ' OK' : bad.length + ' OF ' + it.length + ' NEED ACTION'}</div></div>
        <div class="facts"><div><span>Site</span>${esc(site.name || '')}</div><div><span>Date and time</span>${dl(when)}, ${when.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</div>
          <div><span>Inspected by</span>${esc(c.submitted_by || '')}</div><div><span>Extinguishers checked</span>${it.length} (${it.filter((x) => x.photo).length} photographed)</div>
          <div><span>Type of check</span>Monthly visual check</div><div><span>Next check due</span>${next ? dl(new Date(next + 'T12:00:00')) : '–'}</div></div>
        ${(() => { const rowH = (x) => { const e = ex.find((o) => o.code === x.code) || {}, f = x.found === 'no' || Object.values(x.answers || {}).includes('no'); return `<tr><td><b>${esc(x.code)}</b></td><td>${esc(e.label || '')}${x.type ? '<div style="color:#64748B;font-size:7.5pt">' + esc(x.type) + '</div>' : ''}</td><td><span class="res ${f ? 'r' : 'g'}">${x.found === 'no' ? 'Not found' : f ? 'Action' : 'Pass'}</span></td></tr>`; };
          const th = '<tr><th>No.</th><th>Location / type</th><th>Result</th></tr>', half = Math.ceil(it.length / 2);
          return it.length > 4 ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:4mm"><table class="sum">${th}${it.slice(0, half).map(rowH).join('')}</table><table class="sum">${th}${it.slice(half).map(rowH).join('')}</table></div>` : `<table class="sum">${th}${it.map(rowH).join('')}</table>`; })()}
        ${bad.length ? `<div class="act"><b>Action needed</b><br>${bad.slice(0, 4).map((x) => esc(x.code) + ': ' + (x.found === 'no' ? 'not found' : Object.entries(x.answers || {}).filter(([, a]) => a === 'no').map(([q]) => q).join(', ')) + (x.note ? ' – ' + esc(x.note) : '')).join('<br>')}${bad.length > 4 ? '<br>…and ' + (bad.length - 4) + ' more – see the records that follow.' : ''}</div>` : ''}
        <div class="sig"><div><b>${esc(c.submitted_by || '')}</b>Inspected by (submitted electronically ${dl(when)})</div><div><b>&nbsp;</b>Reviewed for Tanker Rent UK Ltd – name, signature, date</div></div>
        <div class="foot">A record of the site’s monthly visual check of its fire extinguishers. It does not replace the annual service by a competent fire extinguisher engineer.</div><div class="fband"><div class="cta">Questions about this certificate? <span>Call 01525 371 707 · info@comptontankers.com</span></div><div class="ft">Tanker Rent UK Ltd · trading as Compton Tankers · Registered in England No. 04432719 · Compton’s Yard, Grovebury Road, Leighton Buzzard LU7 4TS</div></div></div></div>
      ${(() => { const pages = []; for (let k = 0; k < it.length; k += 3) pages.push(it.slice(k, k + 3)); return pages.map((p, n) => `<div class="pg"><div class="frame"><div class="band"><span class="lgs"><img src="${B}assets/compton-logo.png" alt="Compton Tankers"><img src="${B}assets/tanker-rent-logo.png" alt="Tanker Rent UK"></span><span class="r"><b>Tanker Rent UK Ltd</b>, trading as Compton Tankers<br>01525 371 707 · info@comptontankers.com</span></div><div style="display:flex;justify-content:space-between;align-items:baseline;margin:4mm 0 4mm"><b style="font-size:13pt">Extinguisher records</b><span style="font-size:9pt;color:#64748B">${no} · page ${n + 2} of ${pages.length + 1}</span></div>${p.map(card).join('')}<div class="fband"><div class="cta">Questions about this certificate? <span>Call 01525 371 707 · info@comptontankers.com</span></div><div class="ft">Tanker Rent UK Ltd · trading as Compton Tankers · Registered in England No. 04432719 · Compton’s Yard, Grovebury Road, Leighton Buzzard LU7 4TS</div></div></div></div>`).join(''); })()}
      <script>window.onload=function(){var im=[].slice.call(document.images),n=im.length,go=function(){setTimeout(function(){window.print()},400)};if(!n)return go();var d=0;im.forEach(function(i){if(i.complete){if(++d===n)go();}else{i.onload=i.onerror=function(){if(++d===n)go();};}});}<\/script></body></html>`;
    w.document.open(); w.document.write(html); w.document.close();
  }

  // ------------------------------------------------------------ Outlook / phone calendar with reminders
  function ics() {
    const site = (SITES.find((s) => s.id === SITE) || {}).name || 'Yard', esc2 = (s) => String(s || '').replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
    const d8 = (s) => s.replace(/-/g, ''), stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    const ev = mine().filter((t) => t.active && t.next_due).map((t) => {
      const due = state(t) === 'over' ? today() : t.next_due, f = +t.freq_months, rr = t.schedule === 'last-thu' ? 'RRULE:FREQ=MONTHLY;BYDAY=-1TH' : !f ? '' : f < 1 ? `RRULE:FREQ=WEEKLY;INTERVAL=${Math.max(1, Math.round(f * 4))}` : `RRULE:FREQ=MONTHLY;INTERVAL=${Math.round(f)}`;
      return ['BEGIN:VEVENT', `UID:yard-${t.id}@comptontankers`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d8(due)}`, `DTEND;VALUE=DATE:${d8(addDays(due, 1))}`, rr, `SUMMARY:${esc2('Yard: ' + t.name + (state(t) === 'over' ? ' (OVERDUE)' : ''))}`,
        `DESCRIPTION:${esc2([site, t.guidance, t.contractor ? 'Contractor: ' + t.contractor + (t.contact ? ' ' + t.contact : '') : '', 'Record it as done in the portal: Parking → Yard maintenance'].filter(Boolean).join('\n'))}`,
        'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc2('Due: ' + t.name)}`, `TRIGGER:-P${Math.max(0, t.remind_days ?? 30)}D`, 'END:VALARM', 'END:VEVENT'].filter(Boolean).join('\r\n');
    });
    if (!ev.length) { alert('No jobs have a next due date yet. Record when each was last done first.'); return; }
    const txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Compton Tankers//Yard maintenance//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Compton yard maintenance'].concat(ev, ['END:VCALENDAR']).join('\r\n');
    const u = URL.createObjectURL(new Blob([txt], { type: 'text/calendar' })), a = document.createElement('a'); a.href = u; a.download = 'yard-maintenance-' + site.toLowerCase().replace(/\W+/g, '-') + '.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 2000);
  }

  X.yard = { load: async () => { await load(); return { T, L }; }, state, due: () => T.filter((t) => t.active && ['over', 'soon'].includes(state(t))) };
})();
