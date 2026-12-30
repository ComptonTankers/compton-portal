/* UNIT PAGE – the visual snapshot at the top of a unit's Overview: picture, key spec (per type of kit), what it's doing now,
   what's due (a 12-month strip), the last inspection with its photos, utilisation and open jobs/defects. */
(function () {
  const X = window.CT; if (!X) return;
  const { api, esc, gbp } = X;
  const today = () => new Date().toISOString().slice(0, 10);
  const days = (d) => Math.round((new Date(d) - new Date(today())) / 864e5);
  const fd = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
  const ico = (k, s) => { const I = window.PACK_ICONS || {}; return I[k] ? `<span aria-hidden="true" style="display:inline-block;width:${s}px;height:${s}px;flex:none">${I[k].svg}</span>` : ''; };
  const col = (d) => (d < 0 ? ['#B91C1C', '#FDECEC'] : d <= 30 ? ['#B45309', '#FEF3E2'] : ['#15803D', '#E7F6EC']);
  const parseD = (s) => { const m = /(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/.exec(String(s || '')); if (m) return (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0'); return /^\d{4}-\d{2}-\d{2}/.test(String(s || '')) ? String(s).slice(0, 10) : null; };
  async function sign(paths) { const out = {}; if (!paths.length) return out;
    try { const cfg = window.SUPABASE_CONFIG, ss = await X.session(); const r = await fetch(cfg.url + '/storage/v1/object/sign/inspections', { method: 'POST', headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 3600, paths }) });
      (await r.json()).forEach((x) => { if (x.signedURL) out[x.path] = cfg.url + '/storage/v1' + x.signedURL; }); } catch (e) {} return out; }

  // the key spec shown for each type of kit: [icon, label, regex on the spec line labels]
  const KEYS = {
    waste: [['capacity', 'Capacity', /total plated capacity|^capacity/i], ['pump', 'Pump', /pump make|vacuum pump|^pump/i], ['material', 'Tank', /tank construction|tank material|shell material/i], ['compartments', 'Compartments', /number of compartments/i], ['running', 'Axles', /axle layout|^axles?$/i], ['jetting', 'Drive', /pto|hydraulic drive|donkey|aux(iliary)? engine/i]],
    fuel: [['capacity', 'Capacity', /total plated capacity|^capacity/i], ['compartments', 'Compartments', /number of compartments/i], ['material', 'Tank', /tank construction|tank material|shell material/i], ['couplings', 'Couplings', /api|coupling|outlet valve/i], ['pump', 'Meter / pump', /meter|pump/i], ['running', 'Axles', /axle layout|^axles?$/i]],
    bitumen: [['capacity', 'Capacity', /total plated capacity|^capacity/i], ['heat', 'Heating', /burner|heating|thermal oil/i], ['material', 'Insulation', /insulat|cladding/i], ['couplings', 'Discharge', /discharge|outlet/i], ['running', 'Axles', /axle layout|^axles?$/i]],
    water: [['capacity', 'Capacity', /total plated capacity|^capacity/i], ['material', 'Tank', /tank construction|tank material/i], ['tick', 'Approval', /water approval|wras|approval/i], ['running', 'Axles', /axle layout|^axles?$/i]],
    other: [['capacity', 'Capacity', /total plated capacity|^capacity/i], ['material', 'Construction', /construction|material/i], ['running', 'Axles', /axle layout|^axles?$/i], ['weights', 'Weight', /gross|plated weight|gvw|unladen/i]]
  };
  const family = (cat) => (/petroleum|aviation|fuel/i.test(cat) ? 'fuel' : /bitumen/i.test(cat) ? 'bitumen' : /water/i.test(cat) ? 'water' : /waste|combination|recycler|gully|vac/i.test(cat) ? 'waste' : 'other');

  X.unitVisual = async function (host, a, ctx) {
    if (!host) return;
    host.innerHTML = '<div class="card"><div class="empty">Loading the snapshot…</div></div>';
    // inspections are matched on the start of their registration ("KU76 XCE - VOLVO KILOWHALE" is KU76 XCE)
    const pre = [...new Set([a.unit, a.reg].filter(Boolean).flatMap((r) => { const t = String(r).replace(/[,()*]/g, '').trim(); return [t, t.replace(/\s+/g, '')]; }))];
    const keyOr = pre.map((r) => 'reg.ilike.' + encodeURIComponent(r + '*')).join(',');
    const [jobs, ues, cins, defs, hcs] = await Promise.all([
      api('jobs?select=id,ref,status,submitted_at,reviewed_at,insp_type,stock_id,data&status=in.(submitted,reviewed)&or=(' + keyOr + ',asset_id.eq.' + a.id + ')&order=submitted_at.desc&limit=6').catch(() => []),
      api('spec_library?select=photos&asset_id=eq.' + a.id).catch(() => []),
      api('hire_checkins?select=due_date,status,submitted_at,submitted_name,data&asset_id=eq.' + a.id + '&order=due_date.desc&limit=6').catch(() => []),
      api('defect_reports?select=id,description,status,created_at&asset_id=eq.' + a.id + '&status=neq.Closed&order=created_at.desc').catch(() => []),
      api('hire_checks?select=id,ref,kind,status,check_date,customer,photos,damage&asset_id=eq.' + a.id + '&order=check_date.desc&limit=6').catch(() => [])]);
    const okP = (x) => x && x.path && x.status !== 'skip' && x.status !== 'skipped' && !/_cert$|_plate$/.test(x.key || '');
    const ue = ues[0], uePics = ((ue && ue.photos) || []).filter((x) => x && x.path), ueCut = uePics.filter((x) => x.cut), ueReal = uePics.filter((x) => !x.cut);
    // condition records, newest first: our inspections, delivery / return checks, the customer's 3-monthly
    // a new machine inspection is how the unit came in – its photos are quote pictures, not a condition record
    const ITN = { prehire: 'Pre-hire inspection', offhire: 'Off-hire inspection', periodic: 'Periodic inspection', sales: 'Sales stock inspection', damage: 'Damage inspection' };
    const newJobs = jobs.filter((j) => j.insp_type === 'new'), condJobs = jobs.filter((j) => j.insp_type !== 'new');
    const REC = [...condJobs.map((j) => ({ src: ITN[j.insp_type] || 'Inspection', date: (j.submitted_at || j.reviewed_at || '').slice(0, 10), ref: j.ref, note: j.status === 'reviewed' ? 'reviewed' : 'waiting for review', bad: ((j.data && j.data.defects) || []).filter((x) => x && (x.text || x.note || x.desc || x.label)).length, photos: ((j.data && j.data.photos) || []).filter(okP), link: j.stock_id ? '#/p-stock?open=' + j.stock_id : '#/p-stock?fj=' + j.id })),
      ...hcs.map((h) => ({ src: h.kind === 'On hire' ? 'Delivery check' : 'Return check', date: h.check_date, ref: h.ref, note: (h.customer ? h.customer + ' · ' : '') + String(h.status || '').toLowerCase(), bad: (h.damage || []).length, photos: (h.photos || []).filter((x) => x && x.path), link: '#/p-hirecheck?id=' + h.id })),
      ...cins.filter((c) => c.submitted_at).map((c) => { const d = c.data || {}; return { src: 'Customer 3-monthly', date: c.submitted_at.slice(0, 10), ref: '', note: 'by ' + (c.submitted_name || 'customer'), bad: Object.values(d.answers || {}).filter((v) => v === 'attention').length, photos: Object.entries(d.photos || {}).map(([k, p]) => ({ path: p, label: k })), link: '#/p-agreements' }; })]
      .filter((r) => r.date).sort((x, y) => (x.date < y.date ? 1 : -1));
    let quotePics = [...ueCut.slice(0, 1), ...ueReal].slice(0, 5), qFrom = quotePics.some((x) => /new machine/.test(x.from || '')) ? 'from the new machine inspection' : '';
    if (!quotePics.length && newJobs.length) { const nd = newJobs[0].data || {}; quotePics = [...(nd.cutouts || []).filter((c) => c && c.path).slice(0, 1).map((c) => ({ path: c.path, cut: true, label: 'Cut-out' })), ...(nd.photos || []).filter(okP)].slice(0, 5); qFrom = 'from the new machine inspection ' + (newJobs[0].ref || '') + ' – not saved to its spec yet'; }
    const urls = await sign([...quotePics, ...REC.slice(0, 4).flatMap((r) => r.photos.slice(0, 8))].map((x) => x.path));
    // spec lines → label: value
    const lines = (a.spec_sections || []).flatMap((s) => s.items || []).map((t) => { const i = String(t).indexOf(':'); return i > 0 ? [t.slice(0, i).trim(), t.slice(i + 1).trim()] : null; }).filter(Boolean);
    const val = (re) => { const r = lines.find(([l, v]) => re.test(l) && v && !/^(n\/?a|none|no|-)$/i.test(v)); return r ? r[1] : ''; };
    const cat = (ctx.sub && ctx.sub.name) || '', catName = ((X.tax && X.tax.group && X.tax.group(a.category_id)) || {}).name || (X.fleetReg && X.fleetReg.cat && (X.fleetReg.cat(a.category_id) || {}).name) || cat, fam = family(catName + ' ' + (a.description || ''));
    const keys = KEYS[fam].map(([k, l, re]) => [k, l, k === 'capacity' ? ((v) => (/^\d{3,6}$/.test(v) ? (+v).toLocaleString('en-GB') + ' L' : v))(val(re) || String(a.capacity || '').split(' (')[0]) : val(re)]).filter(([, , v]) => v);
    if (a.year) keys.splice(Math.min(keys.length, 5), 0, ['year', 'Year', String(a.year)]);
    // everything with a date: compliance, dates on the spec, the 3-monthly customer inspection
    const due = [...(ctx.comp || []).filter((c) => c.next_due).map((c) => ({ what: c.kind, date: c.next_due })),
      ...lines.filter(([l, v]) => /expiry|due|next test|valid until|test date/i.test(l) && parseD(v)).map(([l, v]) => ({ what: l.replace(/\s*(expiry|due)\s*date/i, '').replace(/\s*expiry/i, '') || l, date: parseD(v) })),
      ...cins.filter((c) => ['Due', 'Sent'].includes(c.status)).map((c) => ({ what: '3-monthly inspection', date: c.due_date }))]
      .filter((d, i, A) => A.findIndex((x) => x.what.toLowerCase() === d.what.toLowerCase() && x.date === d.date) === i).sort((x, y) => (x.date < y.date ? -1 : 1));
    const live = ctx.live, wk = live ? (+live.monthly_rate || 0) * 12 / 52 : 0;
    const st = a.status || '', stCol = live ? '#164698' : /available/i.test(st) ? '#15803D' : /vor|workshop/i.test(st) ? '#B91C1C' : '#B45309';
    const hero = a.photo_url || (quotePics[0] && urls[quotePics[0].path]) || '';
    // 12-month strip
    const y0 = +today().slice(0, 4), mm0 = +today().slice(5, 7) - 1, months = [...Array(12)].map((_, i) => { const t = mm0 + i; return (y0 + Math.floor(t / 12)) + '-' + String(t % 12 + 1).padStart(2, '0'); });
    const inMonth = (d) => { const k = d < today() ? months[0] : d.slice(0, 7); return months.indexOf(k); };
    const util = (ctx.util || []).slice(0, 12).reverse();
    const utilPct = (u) => { const dd = new Date(+u.month.slice(0, 4), +u.month.slice(5, 7), 0).getDate(); return Math.min(100, Math.round((+u.on_hire_days || 0) / dd * 100)); };
    const open = (ctx.wos || []).length + defs.length;

    host.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:14px">
      <div class="card" style="margin:0;display:flex;flex-direction:column;gap:12px">
        <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">
          ${hero ? `<img src="${esc(hero)}" alt="${esc(a.unit)}" style="width:220px;height:140px;object-fit:contain;background:#F7F9FC;border-radius:10px">` : `<div style="width:220px;height:140px;border-radius:10px;background:#F3F5F8;display:flex;align-items:center;justify-content:center;color:#5B6472;font-size:13px;text-align:center;padding:10px">No picture yet – add one on its spec</div>`}
          <div style="flex:1;min-width:180px"><div style="font-size:12px;font-weight:700;letter-spacing:.06em;color:#E3641D;text-transform:uppercase">${esc(catName || 'Unit')}${cat && cat !== catName ? ' · ' + esc(cat) : ''}</div>
            <div style="font-size:22px;font-weight:700;color:#082956;line-height:1.2">${esc(a.description || [a.make, a.model].filter(Boolean).join(' ') || a.unit)}</div>
            <div class="small muted">${esc([[a.make, a.model].filter(Boolean).join(' '), a.year, a.reg && a.reg !== a.unit ? a.reg : '', a.chassis_no ? 'VIN ' + a.chassis_no : ''].filter(Boolean).join(' · '))}</div></div></div>
        <div><div style="font-size:12px;font-weight:700;color:#082956;margin-bottom:4px">On quotes &amp; agreements <span class="small muted" style="font-weight:400">– the pictures customers see${qFrom ? ' · ' + esc(qFrom) : ''}</span></div>
          ${quotePics.length ? `<div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px">${quotePics.map((x) => `<a href="${esc(urls[x.path] || '#')}" target="_blank" title="${esc(x.label || (x.cut ? 'Cut-out' : ''))}"><img src="${esc(urls[x.path] || '')}" alt="" style="width:100%;aspect-ratio:4/3;object-fit:${x.cut ? 'contain' : 'cover'};border-radius:7px;background:#F7F9FC;display:block"></a>`).join('')}</div>`
            : `<div class="small" style="background:#FFF7F2;border:1px solid #FBD5BF;border-radius:8px;padding:8px 10px">No quote pictures set yet${REC.some((r) => r.photos.length) ? ' – its inspection photos are below; pick the best ones and make a cut-out' : ''}. <a href="#/p-register?edit=${a.id}" class="small">Spec, photos &amp; values ›</a></div>`}</div>
        ${keys.length ? `<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">${keys.slice(0, 6).map(([k, l, v]) => `<div style="display:flex;gap:8px;align-items:center;background:#F7F9FC;border-radius:10px;padding:8px 10px">${ico(k, 30)}<div style="min-width:0"><div style="font-size:11px;color:#5B6472">${esc(l)}</div><div style="font-weight:700;color:#082956;font-size:13px;line-height:1.25;overflow-wrap:anywhere">${esc(v)}</div></div></div>`).join('')}</div>`
          : `<div class="hint">No spec yet – fill it in from <a href="#/p-register?edit=${a.id}">Edit unit</a> using the inspection questions for its group.</div>`}
      </div>
      <div style="display:flex;flex-direction:column;gap:14px">
        <div class="card" style="margin:0;border-left:6px solid ${stCol}">
          <div style="font-size:12px;font-weight:700;letter-spacing:.06em;color:${stCol};text-transform:uppercase">${esc(live ? 'On hire' : st || 'Status')}</div>
          ${live ? `<div style="font-size:18px;font-weight:700;color:#082956">${esc(live.customer)}</div><div class="small">since ${fd(live.start_date)} · ${live.rolling || !live.end_date ? 'rolling' : 'until ' + fd(live.end_date)}${wk ? ' · ' + gbp(wk) + ' a week' : ''}${live.external_ref ? ' · ' + esc(live.external_ref) : ''}</div>`
            : `<div style="font-size:16px;font-weight:600;color:#082956">${/available/i.test(st) ? 'Ready to go out' : esc(st)}${ctx.loc && ctx.loc.name ? ' · at ' + esc(ctx.loc.name) : ''}</div>`}
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${live ? `<a href="#/p-crm?c=${encodeURIComponent(String(live.customer || '').trim().toUpperCase().replace(/\s+(LIMITED|LTD\.?|PLC)$/, '').replace(/[^A-Z0-9]/g, ''))}" class="small">Customer page ›</a>` : `<a href="#/p-quotes?div=hire&unit=${a.id}" class="small">Quote for hire ›</a>`}<a href="#/p-availability" class="small">Hire fleet ›</a>${a.guide_token ? `<a href="maintenance/#${esc(a.guide_token)}" target="_blank" class="mini" style="text-decoration:none">Maintenance guide ↗</a>` : ''}</div>
        </div>
        <div class="card" style="margin:0">
          <h3 style="margin:0 0 8px">What’s due</h3>
          <div style="display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:3px;margin-bottom:8px">${months.map((m, i) => { const its = due.filter((d) => inMonth(d.date) === i), worst = its.length ? Math.min(...its.map((d) => days(d.date))) : null, c = worst == null ? null : col(worst);
            return `<div title="${esc(its.map((d) => d.what + ' ' + fd(d.date)).join(', '))}" style="text-align:center"><div style="height:26px;border-radius:6px;background:${c ? c[1] : '#F3F5F8'};border:${c ? '2px solid ' + c[0] : '1px solid #E6E9EE'};display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:${c ? c[0] : '#9AA3AF'}">${its.length || ''}</div><div style="font-size:10px;color:#5B6472;margin-top:2px">${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+m.slice(5, 7) - 1]}</div></div>`; }).join('')}</div>
          ${due.length ? due.slice(0, 6).map((d) => { const n = days(d.date), c = col(n); return `<div style="display:flex;justify-content:space-between;gap:8px;padding:5px 0;border-top:1px solid #EEF0F3;font-size:13px"><span>${ico('certs', 18)} ${esc(d.what)}</span><span style="background:${c[1]};color:${c[0]};border-radius:20px;padding:1px 10px;font-weight:700;white-space:nowrap">${fd(d.date)} · ${n < 0 ? -n + ' days overdue' : n === 0 ? 'today' : 'in ' + n + ' days'}</span></div>`; }).join('')
            : '<div class="small muted">No dates held yet – add MOT, tank test and ADR dates on the Compliance tab or in its spec.</div>'}
        </div>
      </div>
      <div class="card" style="margin:0" id="uv_cond">
        <h3 style="margin:0 0 6px">Condition – latest checks</h3>
        ${REC.length ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">${REC.slice(0, 4).map((r, i) => `<button type="button" data-rec="${i}" style="font:600 12px inherit;border-radius:20px;padding:5px 11px;border:1.5px solid ${i ? '#CBD2DC' : '#082956'};background:${i ? '#fff' : '#082956'};color:${i ? '#082956' : '#fff'};cursor:pointer">${esc(r.src)} · ${fd(r.date)}</button>`).join('')}</div><div id="uv_rec"></div>`
          : '<div class="small muted">No inspections, delivery / return checks or customer inspections yet – book an inspection to get a full photo set.</div>'}
      </div>
      <div class="card" style="margin:0">
        <h3 style="margin:0 0 8px;display:flex;justify-content:space-between;align-items:center">Utilisation<span class="small muted">last ${util.length || 0} months</span></h3>
        ${util.length ? `<div style="display:flex;align-items:flex-end;gap:4px;height:90px">${util.map((u) => { const p = utilPct(u); return `<div title="${esc(new Date(u.month + '-01').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) + ': ' + p + '% · ' + gbp(+u.revenue || 0))}" style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;height:100%"><div style="height:${Math.max(3, p)}%;background:${p >= 80 ? '#16A34A' : p >= 40 ? '#F59E0B' : '#DC2626'};border-radius:4px 4px 0 0"></div><div style="font-size:9px;color:#5B6472;text-align:center;margin-top:2px">${new Date(u.month + '-01').toLocaleDateString('en-GB', { month: 'narrow' })}</div></div>`; }).join('')}</div>`
          : '<div class="small muted">No monthly figures yet.</div>'}
        <div style="margin-top:10px">${(ctx.cons || []).slice(0, 3).map((c) => `<div style="display:flex;justify-content:space-between;gap:8px;font-size:13px;padding:4px 0;border-top:1px solid #EEF0F3"><span><b>${esc(c.customer)}</b></span><span class="small">${fd(c.start_date)} → ${c.rolling || !c.end_date ? 'rolling' : fd(c.end_date)}</span></div>`).join('') || '<div class="small muted">No hires on record.</div>'}</div>
        ${open ? `<div style="margin-top:10px;background:#FDECEC;border-radius:10px;padding:8px 12px;font-size:13px"><b style="color:#B91C1C">${open} open item${open > 1 ? 's' : ''}</b> – ${[(ctx.wos || []).length ? (ctx.wos || []).length + ' workshop job' + ((ctx.wos || []).length > 1 ? 's' : '') : '', defs.length ? defs.length + ' defect' + (defs.length > 1 ? 's' : '') + ' reported' : ''].filter(Boolean).join(' · ')} <a href="#/p-wm?tab=${defs.length ? 'defects' : 'works'}" class="small">Workshop &amp; maintenance ›</a></div>` : ''}
      </div>
    </div>
    <div id="uv_money"></div>`;
    const showRec = (i) => { const r = REC[i], box = host.querySelector('#uv_rec'); if (!r || !box) return;
      host.querySelectorAll('[data-rec]').forEach((b) => { const on = +b.dataset.rec === i; b.style.background = on ? '#082956' : '#fff'; b.style.color = on ? '#fff' : '#082956'; b.style.borderColor = on ? '#082956' : '#CBD2DC'; });
      const age = -days(r.date);
      box.innerHTML = `<div class="small" style="margin-bottom:8px"><b>${esc(r.src)}</b>${r.ref ? ' ' + esc(r.ref) : ''} · ${fd(r.date)} (${age === 0 ? 'today' : age + ' days ago'}) · ${esc(r.note)} · ${r.bad ? `<b style="color:#B91C1C">${r.bad} issue${r.bad > 1 ? 's' : ''} noted</b>` : '<span style="color:#15803D">no issues noted</span>'}</div>
        ${r.photos.length ? `<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px">${r.photos.slice(0, 8).map((x) => `<a href="${esc(urls[x.path] || '#')}" target="_blank" title="${esc(x.label || '')}"><img src="${esc(urls[x.path] || '')}" alt="${esc(x.label || 'photo')}" style="width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:8px;background:#EEF0F3;display:block"></a>`).join('')}</div>` : '<div class="small muted">No photos on this one.</div>'}
        <div style="margin-top:8px"><a href="${r.link}" class="small">${r.src === 'Inspection' ? 'Inspections' : r.src === 'Customer 3-monthly' ? 'Agreements' : 'Deliveries & returns'} ›</a></div>`; };
    host.querySelectorAll('[data-rec]').forEach((b) => (b.onclick = () => showRec(+b.dataset.rec))); showRec(0);
    money(host.querySelector('#uv_money'), a, ctx);
  };

  // ---------- money: profit & loss and cash, month by month (last 12 months + the next 6 on today's contract) ----------
  let RANGE = '12', AHEAD = 6;
  async function money(box, a, ctx) {
    if (!box) return;
    let d = null; try { d = await X.assetData(); } catch (e) { d = null; }
    const N = (() => { const n = new Date(); return n.getFullYear() * 12 + n.getMonth(); })(), k = d ? d.norm(a.unit) : '';
    const h = d && d.hpFor ? d.hpFor(k) : null, fa = d && d.faFor ? d.faFor(k) : null, q = fa && X.fa && X.fa.sched ? X.fa.sched(fa) : null;
    const rev = {}; (ctx.util || []).forEach((u) => { const m = +u.month.slice(0, 4) * 12 + +u.month.slice(5, 7) - 1; rev[m] = (rev[m] || 0) + (+u.revenue || 0); });
    const cst = {}; (ctx.costs || []).forEach((c) => { if (!c.cost_date) return; const m = +c.cost_date.slice(0, 4) * 12 + +c.cost_date.slice(5, 7) - 1; cst[m] = (cst[m] || 0) + (+c.net || 0); });
    const live = ctx.live, liveEnd = live && !live.rolling && live.end_date ? +live.end_date.slice(0, 4) * 12 + +live.end_date.slice(5, 7) - 1 : Infinity;
    // the first month we know anything about: bought (fixed asset register), first hire income, first cost or first HP payment
    const firsts = [q && q.s, ...Object.keys(rev).map(Number), ...Object.keys(cst).map(Number), ...(h && h.payM ? Object.keys(h.payM).map(Number) : [])].filter((x) => Number.isFinite(x) && x <= N);
    const lifeStart = firsts.length ? Math.min(...firsts) : N - 11;
    const fyStart = (() => { const y = Math.floor(N / 12), m = N % 12; return (m >= 4 ? y : y - 1) * 12 + 4; })();   // financial year starts 1 May
    const R = [['12', 'Last 12 months', N - 11], ['fy', 'This financial year', fyStart], ['24', '2 years', N - 23], ['36', '3 years', N - 35], ['life', 'Lifetime', lifeStart]];
    const draw = () => {
      const from = Math.min(N, (R.find((r) => r[0] === RANGE) || R[0])[2]), M = []; for (let m = from; m <= N + AHEAD; m++) M.push(m);
      const rows = M.map((m) => { const fut = m > N, r = fut ? (live && m <= liveEnd ? +live.monthly_rate || 0 : 0) : rev[m] || 0;
        const dep = fa && X.fa ? X.fa.chargeAt(fa, m) || 0 : 0, int = h && h.intM ? h.intM[m] || 0 : 0, pay = h && h.payM ? h.payM[m] || 0 : 0, c = fut ? 0 : cst[m] || 0;
        return { m, fut, r, dep, int, pay, c, pl: r - dep - int - c, cash: r - pay - c }; });
      if (!rows.some((x) => x.r || x.dep || x.pay || x.c)) { box.innerHTML = ''; return; }
      const past = rows.filter((x) => !x.fut), nPast = past.length, step = Math.ceil(rows.length / 13);
      const lab = (m) => ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][m % 12] + (m % 12 === 0 || rows.length > 26 ? ' ' + String(Math.floor(m / 12)).slice(2) : '');
      const tot = (f) => past.reduce((t, x) => t + x[f], 0);
      const span = RANGE === 'life' ? 'lifetime' + (nPast > 1 ? ' (' + (nPast >= 24 ? Math.round(nPast / 12) + ' years' : nPast + ' months') + ')' : '') : (R.find((r) => r[0] === RANGE) || R[0])[1].toLowerCase();
      const chart = (key, title, sub) => { const vals = rows.map((x) => x[key]), mx = Math.max(1, ...vals.map(Math.abs)), W = 560, H = 150, mid = H / 2, bw = W / rows.length;
        let cum = 0; const pts = rows.map((x, i) => { cum += x[key]; return [i * bw + bw / 2, cum]; }), cmx = Math.max(1, ...pts.map((p) => Math.abs(p[1])));
        const sum = tot(key);
        return `<div class="card" style="margin:0"><h3 style="margin:0;display:flex;justify-content:space-between;align-items:baseline">${title}<span style="font-size:15px;color:${sum >= 0 ? '#15803D' : '#B91C1C'}">${gbp(Math.round(sum))} <span class="small muted" style="font-weight:400">${esc(span)}</span></span></h3><div class="small muted" style="margin-bottom:6px">${sub}</div>
          <svg viewBox="0 0 ${W} ${H + 18}" style="width:100%;height:auto" role="img" aria-label="${esc(title)} by month">
            <line x1="0" x2="${W}" y1="${mid}" y2="${mid}" stroke="#CBD2DC"/>
            ${rows.map((x, i) => { const v = x[key], hgt = Math.abs(v) / mx * (mid - 6); return `<rect x="${i * bw + Math.min(3, bw * 0.15)}" y="${v >= 0 ? mid - hgt : mid}" width="${Math.max(1, bw - 2 * Math.min(3, bw * 0.15))}" height="${Math.max(1, hgt)}" rx="${bw > 8 ? 2 : 0}" fill="${v >= 0 ? '#16A34A' : '#DC2626'}" opacity="${x.fut ? 0.35 : 0.9}"><title>${lab(x.m)}: ${gbp(Math.round(v))}${x.fut ? ' (forecast)' : ''}</title></rect>`; }).join('')}
            <polyline fill="none" stroke="#164698" stroke-width="2" points="${pts.map(([x, y]) => x + ',' + (mid - y / cmx * (mid - 6))).join(' ')}"/>
            ${AHEAD ? `<line x1="${nPast * bw}" x2="${nPast * bw}" y1="0" y2="${H}" stroke="#E3641D" stroke-dasharray="4 3"/><text x="${nPast * bw + 4}" y="10" font-size="10" fill="#E3641D">forecast</text>` : ''}
            ${rows.map((x, i) => (i % step ? '' : `<text x="${i * bw + bw / 2}" y="${H + 14}" font-size="10" text-anchor="middle" fill="#5B6472">${lab(x.m)}</text>`)).join('')}
          </svg><div class="small muted">Bars: each month · blue line: running total${AHEAD ? ' · faded: next ' + AHEAD + ' months on today’s contract' : ''}</div></div>`; };
      const chip = (on, attr, t) => `<button type="button" ${attr} style="font:600 12px inherit;border-radius:20px;padding:5px 11px;border:1.5px solid ${on ? '#082956' : '#CBD2DC'};background:${on ? '#082956' : '#fff'};color:${on ? '#fff' : '#082956'};cursor:pointer">${t}</button>`;
      box.innerHTML = `<div class="card" style="margin:14px 0 0;padding:10px 14px;display:flex;gap:6px;flex-wrap:wrap;align-items:center"><b style="font-size:13px;margin-right:4px">Earnings &amp; costs</b>${R.map(([k, t]) => chip(k === RANGE, `data-rg="${k}"`, t)).join('')}
          <span style="margin-left:auto;display:flex;gap:6px;align-items:center"><span class="small muted">Forecast</span>${[0, 6, 12].map((n) => chip(n === AHEAD, `data-ah="${n}"`, n ? n + ' months' : 'None')).join('')}</span></div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:14px;margin-top:14px">
        ${chart('pl', 'Profit &amp; loss', `Hire income ${gbp(Math.round(tot('r')))} − depreciation ${gbp(Math.round(tot('dep')))} − HP interest ${gbp(Math.round(tot('int')))} − costs ${gbp(Math.round(tot('c')))}`)}
        ${chart('cash', 'Cash flow', `Hire income ${gbp(Math.round(tot('r')))} − HP payments ${gbp(Math.round(tot('pay')))} − costs ${gbp(Math.round(tot('c')))}`)}</div>
        ${RANGE === 'life' ? `<div class="small muted" style="margin-top:6px">Lifetime runs from ${lab(lifeStart)}${q && q.s === lifeStart ? ' (bought)' : ''}. Monthly hire income is only held from when MCS records start${d && d.rows ? (() => { const fr = d.rows.find((x) => d.norm(x.unit) === k); return fr && fr.prior ? ` – ${gbp(Math.round(fr.prior))} earned before then is counted in the Total earnings tile, not the bars` : ''; })() : ''}.</div>` : ''}`;
      box.querySelectorAll('[data-rg]').forEach((b) => (b.onclick = () => { RANGE = b.dataset.rg; draw(); }));
      box.querySelectorAll('[data-ah]').forEach((b) => (b.onclick = () => { AHEAD = +b.dataset.ah; draw(); }));
    };
    draw();
  }
})();
