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
    const keyOr = [a.unit, a.reg].filter(Boolean).map((r) => 'reg.ilike.' + encodeURIComponent(String(r).replace(/[,()]/g, ''))).join(',');
    const [jobs, ues, cins, defs] = await Promise.all([
      api('jobs?select=id,ref,status,submitted_at,reviewed_at,data&status=in.(submitted,reviewed)&or=(' + keyOr + ')&order=submitted_at.desc&limit=1').catch(() => []),
      api('spec_library?select=photos&asset_id=eq.' + a.id).catch(() => []),
      api('hire_checkins?select=due_date,status,submitted_at&asset_id=eq.' + a.id + '&order=due_date.desc&limit=3').catch(() => []),
      api('defect_reports?select=id,description,status,created_at&asset_id=eq.' + a.id + '&status=neq.Closed&order=created_at.desc').catch(() => [])]);
    const job = jobs[0], jd = (job && job.data) || {}, ue = ues[0];
    const jPhotos = (jd.photos || []).filter((x) => x.path && x.status !== 'skip' && x.status !== 'skipped' && !/_cert$|_plate$/.test(x.key || ''));
    const uePhotos = ((ue && ue.photos) || []).filter((x) => x && x.path && !x.cut);
    const thumbs = (jPhotos.length ? jPhotos : uePhotos).slice(0, 8);
    const urls = await sign(thumbs.map((x) => x.path));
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
    const hero = a.photo_url || (thumbs[0] && urls[thumbs[0].path]) || '';
    // 12-month strip
    const y0 = +today().slice(0, 4), mm0 = +today().slice(5, 7) - 1, months = [...Array(12)].map((_, i) => { const t = mm0 + i; return (y0 + Math.floor(t / 12)) + '-' + String(t % 12 + 1).padStart(2, '0'); });
    const inMonth = (d) => { const k = d < today() ? months[0] : d.slice(0, 7); return months.indexOf(k); };
    const util = (ctx.util || []).slice(0, 12).reverse();
    const utilPct = (u) => { const dd = new Date(+u.month.slice(0, 4), +u.month.slice(5, 7), 0).getDate(); return Math.min(100, Math.round((+u.on_hire_days || 0) / dd * 100)); };
    const jDate = job && (job.submitted_at || job.reviewed_at), jAge = jDate ? -days(jDate.slice(0, 10)) : null, jDefects = (jd.defects || []).filter((x) => x && (x.text || x.note || x.desc || x.label)).length;
    const open = (ctx.wos || []).length + defs.length;

    host.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:14px">
      <div class="card" style="margin:0;display:flex;flex-direction:column;gap:12px">
        <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">
          ${hero ? `<img src="${esc(hero)}" alt="${esc(a.unit)}" style="width:220px;height:140px;object-fit:contain;background:#F7F9FC;border-radius:10px">` : `<div style="width:220px;height:140px;border-radius:10px;background:#F3F5F8;display:flex;align-items:center;justify-content:center;color:#5B6472;font-size:13px;text-align:center;padding:10px">No picture yet – add one on its spec</div>`}
          <div style="flex:1;min-width:180px"><div style="font-size:12px;font-weight:700;letter-spacing:.06em;color:#E3641D;text-transform:uppercase">${esc(catName || 'Unit')}${cat && cat !== catName ? ' · ' + esc(cat) : ''}</div>
            <div style="font-size:22px;font-weight:700;color:#082956;line-height:1.2">${esc(a.description || [a.make, a.model].filter(Boolean).join(' ') || a.unit)}</div>
            <div class="small muted">${esc([[a.make, a.model].filter(Boolean).join(' '), a.year, a.reg && a.reg !== a.unit ? a.reg : '', a.chassis_no ? 'VIN ' + a.chassis_no : ''].filter(Boolean).join(' · '))}</div></div></div>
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
      <div class="card" style="margin:0">
        <h3 style="margin:0 0 4px;display:flex;justify-content:space-between;align-items:center">${jPhotos.length ? 'Last inspection' : 'Photos'}<span class="small muted">${jDate ? fd(jDate) + ' · ' + (jAge === 0 ? 'today' : jAge + ' days ago') : uePhotos.length ? 'from its spec' : ''}</span></h3>
        ${job ? `<div class="small" style="margin-bottom:8px">${esc(job.ref || '')} · <b style="color:${job.status === 'reviewed' ? '#15803D' : '#B45309'}">${job.status === 'reviewed' ? 'reviewed' : 'waiting for review'}</b>${jDefects ? ` · <b style="color:#B91C1C">${jDefects} defect${jDefects > 1 ? 's' : ''} noted</b>` : ' · no defects noted'}</div>` : ''}
        ${thumbs.length ? `<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px">${thumbs.map((x) => `<a href="${esc(urls[x.path] || '#')}" target="_blank" title="${esc(x.label || '')}"><img src="${esc(urls[x.path] || '')}" alt="${esc(x.label || 'photo')}" style="width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:8px;background:#EEF0F3;display:block"></a>`).join('')}</div>`
          : '<div class="small muted">No inspection photos yet – book an inspection to get a full photo set.</div>'}
        <div style="margin-top:8px"><a href="#/p-stock" class="small">Inspections ›</a></div>
      </div>
      <div class="card" style="margin:0">
        <h3 style="margin:0 0 8px;display:flex;justify-content:space-between;align-items:center">Utilisation<span class="small muted">last ${util.length || 0} months</span></h3>
        ${util.length ? `<div style="display:flex;align-items:flex-end;gap:4px;height:90px">${util.map((u) => { const p = utilPct(u); return `<div title="${esc(new Date(u.month + '-01').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) + ': ' + p + '% · ' + gbp(+u.revenue || 0))}" style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;height:100%"><div style="height:${Math.max(3, p)}%;background:${p >= 80 ? '#16A34A' : p >= 40 ? '#F59E0B' : '#DC2626'};border-radius:4px 4px 0 0"></div><div style="font-size:9px;color:#5B6472;text-align:center;margin-top:2px">${new Date(u.month + '-01').toLocaleDateString('en-GB', { month: 'narrow' })}</div></div>`; }).join('')}</div>`
          : '<div class="small muted">No monthly figures yet.</div>'}
        <div style="margin-top:10px">${(ctx.cons || []).slice(0, 3).map((c) => `<div style="display:flex;justify-content:space-between;gap:8px;font-size:13px;padding:4px 0;border-top:1px solid #EEF0F3"><span><b>${esc(c.customer)}</b></span><span class="small">${fd(c.start_date)} → ${c.rolling || !c.end_date ? 'rolling' : fd(c.end_date)}</span></div>`).join('') || '<div class="small muted">No hires on record.</div>'}</div>
        ${open ? `<div style="margin-top:10px;background:#FDECEC;border-radius:10px;padding:8px 12px;font-size:13px"><b style="color:#B91C1C">${open} open item${open > 1 ? 's' : ''}</b> – ${[(ctx.wos || []).length ? (ctx.wos || []).length + ' workshop job' + ((ctx.wos || []).length > 1 ? 's' : '') : '', defs.length ? defs.length + ' defect' + (defs.length > 1 ? 's' : '') + ' reported' : ''].filter(Boolean).join(' · ')} <a href="#/p-wm?tab=${defs.length ? 'defects' : 'works'}" class="small">Workshop &amp; maintenance ›</a></div>` : ''}
      </div>
    </div>`;
  };
})();
