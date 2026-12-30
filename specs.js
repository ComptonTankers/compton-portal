/* SPEC LIBRARY – a saved specification for a unit, filed under the MCS group / subgroup.
   Built once (by hand, or read from the manufacturer's spec), then used on hire AND sales quotes,
   including kit we do not own yet. A spec can be the "typical unit" for its subgroup (quote by category). */
(function () {
  const X = window.CT; if (!X || !X.routes) return;
  const { api, esc } = X;
  const $ = (id) => document.getElementById(id);
  let L = [], OPEN = null, Q = '', PENDHS = null, AUTO = null;   // PENDHS: photo conversions waiting for a new spec to be saved first
  const NA = /^(|not available|skipped|skip|n\/a|none|-|available on request)$/i;
  const cfg = () => window.SUPABASE_CONFIG;
  const fileUrl = async (path) => { const ss = await X.session(); const r = await fetch(cfg().url + '/storage/v1/object/authenticated/inspections/' + path, { headers: { apikey: cfg().anonKey, Authorization: 'Bearer ' + ss.access_token } }); return r.ok ? URL.createObjectURL(await r.blob()) : ''; };
  const upload = async (file, folder) => { const ss = await X.session(); const path = 'specs/' + folder + '/' + Date.now() + '-' + String(file.name || 'file').replace(/[^\w.\-]+/g, '_').slice(-60);
    const r = await fetch(cfg().url + '/storage/v1/object/inspections/' + path, { method: 'POST', headers: { apikey: cfg().anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': file.type || 'application/octet-stream' }, body: file }); if (!r.ok) throw new Error('upload failed (' + r.status + ')'); return path; };
  // house style: the photo tool gives a new yard background; the white Compton logo goes bottom-left, exactly as on inspection photos
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const isHouse = (x) => !!(x && !x.cut && (x.house || /^enhanced\//.test(x.path || '')));
  async function houseStyle(libId, x, mode, note) {
    if (mode === 'logo') {   // inside the cab, close-ups and details: the photo as it is, with the white logo – no AI
      const u = await fileUrl(x.orig || x.path); if (!u) throw new Error('could not read the photo'); const im = await loadImg(u), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0);
      if (X.photoFit) { await X.photoFit.logo(c); return await X.photoFit.blob(c); }
      return await new Promise((res) => c.toBlob(res, 'image/jpeg', .92)); }
    const ss = await X.session(); const r = await fetch(cfg().url + '/functions/v1/photo-edit', { method: 'POST', headers: { apikey: cfg().anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ library_id: libId, path: x.orig || x.path, mode: mode === 'cut' ? 'cut' : 'house', note: note || '' }) });
    const o = await r.json().catch(() => ({})); if (!o.image) throw new Error(o.message || 'not converted');
    const im = await loadImg('data:image/png;base64,' + o.image);
    if (X.photoFit) { const F = X.photoFit, c = mode === 'cut' ? F.cut(im, false) : await F.logo(F.yard(im)); return await F.blob(c); }   // 1448×1086: cut-outs centred on white with nothing added; yard photos with the logo
    const sc = Math.min(1, 2000 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    if (mode !== 'cut') try { const lg = await loadImg('assets/compton-logo-white.png'), lw = c.width * .2, lh = lw * lg.height / lg.width, m = c.width * .025; g.save(); g.globalAlpha = .9; g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = c.width * .008; g.shadowOffsetY = c.width * .0015; g.drawImage(lg, m, c.height - lh - m, lw, lh); g.restore(); } catch (e) { /* no logo */ }
    return await new Promise((res) => c.toBlob(res, 'image/jpeg', .92)); }
  const me = async () => { try { const ss = await X.session(); return (ss.user && ss.user.email || '').split('@')[0]; } catch (e) { return ''; } };
  let U = [];   // fleet units' own specs (linked to the unit) – kept out of the library list
  const load = async () => { const all = await api('spec_library?select=*&order=name.asc'); L = all.filter((x) => !x.asset_id); U = all.filter((x) => x.asset_id); return L; };
  const normU = (x) => String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  /* copy a unit's spec onto its fleet record, which hire agreements, the Fleet page and the asset page read */
  async function syncUnit(p) {
    const rows = (p.spec || []).filter((r) => r && r[0] !== 'Job' && !NA.test(String(r[2] ?? '').trim()));
    const v = (re) => { const r = rows.find((x) => re.test(String(x[1]))); return r ? String(r[2]).trim() : null; };
    const order = []; rows.forEach((r) => { if (!order.includes(r[0])) order.push(r[0]); });
    const secs = order.map((t) => ({ title: t, items: rows.filter((r) => r[0] === t && !/^(registration|mileage|odometer|inspector|location|walkaround)/i.test(r[1])).map((r) => r[1] + ': ' + r[2]) })).filter((x) => x.items.length);
    const body = { spec_sections: secs.length ? secs : null, long_description: p.description || null, updated_at: new Date().toISOString() };
    const mk = v(/^make$/i), md = v(/^model$/i), vin = v(/chassis number|^vin/i), tk = v(/tank serial|body serial/i), yr = v(/year of (first )?registration|^year$|body build year/i), cap = v(/total plated capacity|^capacity$/i);
    const comp = v(/number of compartments|^compartments$/i), ax = v(/axle layout/i), su = v(/^suspension$/i);
    body.spec = [cap, comp ? comp + ' compartment' + (+comp === 1 ? '' : 's') : '', ax, su ? su + ' suspension' : ''].filter(Boolean).join(' · ') || null;
    if (mk) body.make = mk; if (md) body.model = md; if (vin) body.chassis_no = vin; if (tk) body.tank_serial = tk; if (cap) body.capacity = cap; if (yr && /\d{4}/.test(yr)) body.year = +yr.match(/\d{4}/)[0];
    const ph = (p.photos || []).find((x) => x.cut) || (p.photos || [])[0];   // the main picture: the first cut-out, copied where agreements can show it
    if (ph && ph.path) { const name = 'unit-' + p.asset_id + '-' + ph.path.split('/').pop().replace(/[^\w.\-]+/g, '_'), [cur] = await api('assets?select=photo_url&id=eq.' + p.asset_id);
      if (!String((cur || {}).photo_url || '').endsWith(name)) { const ss = await X.session(), c = cfg();
        const r = await fetch(c.url + '/storage/v1/object/authenticated/inspections/' + ph.path, { headers: { apikey: c.anonKey, Authorization: 'Bearer ' + ss.access_token } });
        if (r.ok) { const b = await r.blob(); const u = await fetch(c.url + '/storage/v1/object/product/' + name, { method: 'POST', headers: { apikey: c.anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': b.type || 'image/jpeg' }, body: b });
          if (u.ok) body.photo_url = c.url + '/storage/v1/object/public/product/' + name; } } }
    await api('assets?id=eq.' + p.asset_id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(body) });
  }
  /* open (or start) a fleet unit's own spec: started from its latest inspection, if it has one */
  let INLINE = false;
  /* the unit's spec, values and HP inside another page (the Fleet page's Edit panel) – no moving around the app */
  async function mountUnit(host, aid) { INLINE = true; try { await load(); host.innerHTML = '<div id="sl_ed"></div>'; await openUnit(null, aid, host); } catch (e) { host.innerHTML = '<div class="hint">Could not load the unit’s spec: ' + esc(e.message) + '</div>'; } }
  async function openUnit(el, aid, host) { const H = host || el; if (!host) INLINE = false;
    let [e] = await api('spec_library?select=id&asset_id=eq.' + aid), a = null, j = null;
    [a] = await api('assets?select=*&id=eq.' + aid); if (!a) { H.insertAdjacentHTML('afterbegin', '<div class="hint">That unit was not found.</div>'); return; }
    const keys = [a.unit, a.reg, a.fa_ref].filter(Boolean).map(normU);
    const js = await api('jobs?select=id,reg,vehicle_type,status,submitted_at,data&status=in.(submitted,reviewed)&order=submitted_at.desc').catch(() => []);
    j = js.find((x) => keys.includes(normU(String(x.reg || '').split(/\s+[-–]\s+/)[0]))) || null;
    if (!e) { const rows = j ? ((j.data || {}).rows || []).filter((r) => r && r[0] !== 'Job' && !NA.test(String(r[2] ?? '').trim())) : [];
      [e] = await api('spec_library', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ name: a.unit + (a.description ? ' – ' + a.description : (a.make || a.model ? ' – ' + [a.make, a.model].filter(Boolean).join(' ') : '')),
        category_id: a.category_id, subgroup_id: a.subgroup_id, typical: false, vehicle_type: (a.category_id && X.tax.qset(a.category_id)) || null, description: a.long_description || null, spec: rows, photos: [], files: [], notes: null, asset_id: aid, created_by: await me() }) });
      await syncUnit(e).catch(() => {});   // the inspection's answers go straight onto the fleet record
      await load(); }
    let fa = null; try { const fr = await api('fa_assets?select=*'); fa = fr.find((f) => [a.fa_ref, a.unit, a.reg].filter(Boolean).map(normU).includes(normU(f.ref))) || null; if (fa && X.fa && X.fa.load) await X.fa.load().catch(() => {}); } catch (er) { fa = null; }
    let ad = null, hp = null;   // HP, revenue and profit for this unit (the asset register's figures) – finance users only
    try { if (X.assetData) { const d = await X.assetData(); const k = d.norm(a.unit); ad = (d.rows || []).find((r) => d.norm(r.unit) === k) || null; hp = d.hpFor(k); } } catch (er) { ad = null; hp = null; }
    UNIT = { a, j, fa, ad, hp };
    if (!H._vals) { H._vals = true; H.addEventListener('change', async (ev) => { const t = ev.target; if (!t.matches || !t.matches('[data-val]') || !UNIT) return; ev.stopPropagation();
      const k = t.dataset.val, n = t.value === '' ? null : +t.value, m = document.getElementById('sv_m');
      try { if (k === 'rep') { await api('assets?id=eq.' + UNIT.a.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ replacement_value: n }) }); UNIT.a.replacement_value = n; }
        else if (UNIT.fa) { const body = k === 'cost' ? { cost: n } : k === 'pdate' ? { purchase_date: t.value || null } : { est_market_value: n }; await api('fa_assets?id=eq.' + UNIT.fa.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(body) }); Object.assign(UNIT.fa, body); }
        if (m) m.innerHTML = '<span style="color:#15803D">Saved ✓</span>'; if ((k === 'pdate' || k === 'cost') && UNIT.fa) { const bv = document.getElementById('sv_bv'), f = UNIT.fa; let x = null; try { x = f.cost != null && (f.purchase_date || f.nbv_open != null) && X.fa && X.fa.nbvToday ? X.fa.nbvToday(f) : null; } catch (er) { x = null; } if (bv) bv.textContent = x == null ? '–' : '£' + Math.round(x).toLocaleString('en-GB'); } } catch (er) { if (m) m.innerHTML = '<span style="color:#b3261e">Could not save: ' + esc(er.message) + '</span>'; } }, true); }
    await edit(el, e.id);
    if (j && $('sl_reg') && !(U.find((x) => x.id === e.id) || {}).photos?.length) { $('sl_reg').value = a.unit; if ($('sl_get')) $('sl_get').click(); }
  }
  let UNIT = null;
  const filled = (s) => (s.spec || []).filter((r) => !NA.test(String(r[2] ?? '').trim())).length;
  const typeName = (k) => (((X.specQs && X.specQs.TYPES) || []).find((t) => t[0] === k) || [, k || ''])[1];

  // ---- used by quotes ----
  X.specLib = { mountUnit, syncUnit: (p) => syncUnit(p), reload: () => load(),
    async list(withUnits) { if (!L.length && !U.length) await load().catch(() => []); return withUnits ? L.concat(U) : L; },
    async units() { if (!L.length && !U.length) await load().catch(() => []); return U; },
    async get(id) { const [s] = await api('spec_library?id=eq.' + id + '&select=*').catch(() => []); return s || null; },
    // the typical unit for a group / subgroup: the subgroup's own, otherwise one set for the whole group
    async typical(catId, subId) { const A = await this.list(true); return (subId && A.find((s) => s.typical && s.category_id === catId && s.subgroup_id === subId)) || A.find((s) => s.typical && s.category_id === catId && !s.subgroup_id) || null; },
  };
  X.hireProfile = (catId, subId) => X.specLib.typical(catId, subId);

  X.routes['p-specs'] = async (el) => {
    el.innerHTML = X.head('Spec library', '') + '<div class="empty">Loading…</div>';
    try { await X.tax.load(); await load(); } catch (e) { el.innerHTML = X.head('Spec library', '') + `<div class="card"><div class="hint">Could not load: ${esc(e.message)}</div></div>`; return; }
    draw(el);
    const qp = new URLSearchParams(location.hash.split('?')[1] || ''), want = qp.get('id'), wu = qp.get('unit');
    if (wu) { try { await openUnit(el, +wu); $('sl_ed') && $('sl_ed').scrollIntoView({ block: 'start' }); } catch (e) { el.insertAdjacentHTML('afterbegin', '<div class="hint">Could not open the unit’s spec: ' + esc(e.message) + '</div>'); } }
    else if (want) edit(el, +want);
  };

  function draw(el) {
    const G = X.tax.groups(), q = Q.toLowerCase(), hit = (s) => !q || [s.name, typeName(s.vehicle_type), s.description, X.tax.label(s.category_id, s.subgroup_id)].join(' ').toLowerCase().includes(q);
    const row = (s) => `<tr data-ed="${s.id}" style="cursor:pointer"><td style="padding-left:40px"><b>${esc(s.name)}</b>${s.asset_id ? ' <span class="small muted">(fleet unit)</span>' : ''}${s.typical ? ' <span class="pill g" title="Used when quoting this subgroup by category">typical unit</span>' : ''}</td><td class="small">${esc(typeName(s.vehicle_type))}</td>
      <td class="small">${filled(s)} answers · ${(s.photos || []).length} photo${(s.photos || []).length === 1 ? '' : 's'}${(s.files || []).length ? ' · ' + s.files.length + ' spec file' + (s.files.length > 1 ? 's' : '') : ''}</td><td class="small muted">${s.updated_at ? new Date(s.updated_at).toLocaleDateString('en-GB') : ''}</td></tr>`;
    const unfiled = L.filter((s) => !s.category_id && hit(s));
    const divs = [...new Set(G.map((g) => g.division || 'Other'))];
    el.innerHTML = X.head('Spec library', 'One saved specification per unit, filed under its group and subgroup. Use it on hire and sales quotes – including kit we have not bought yet. Change it here and the next PDF of every quote that uses it picks the change up.') +
      `<div class="card"><div style="display:flex;gap:10px;align-items:end;flex-wrap:wrap"><label class="small">Search<input id="sl_q" value="${esc(Q)}" placeholder="Name, make, type, group…" style="width:260px"></label>
        <span class="small muted">${L.length} spec${L.length === 1 ? '' : 's'} saved</span><button class="pri2" id="sl_new" style="margin-left:auto">+ New spec</button></div></div>
      <div id="sl_ed"></div>
      ${unfiled.length ? `<div class="card"><h3>Not filed under a subgroup yet</h3><table><tbody>${unfiled.map(row).join('')}</tbody></table></div>` : ''}
      ${divs.map((dv) => { const gs = G.filter((g) => (g.division || 'Other') === dv); return `<div class="card"><h3>${esc(dv)}</h3><table><thead><tr><th>Group › subgroup › spec</th><th>Type</th><th>Filled in</th><th>Updated</th></tr></thead><tbody>${gs.map((g) => {
        const inG = L.concat(U.filter((s) => s.typical)).filter((s) => s.category_id === g.id && hit(s)); if (q && !inG.length) return '';
        return `<tr style="background:#F7F9FC"><td colspan="3"><b>${esc(g.name)}</b> <span class="small muted">${inG.length || ''}</span></td><td><a href="#" class="small" data-add="${g.id}:0">+ add</a></td></tr>` +
          inG.filter((s) => !s.subgroup_id).map(row).join('') +
          X.tax.subsOf(g.id).map((sb) => { const inS = inG.filter((s) => s.subgroup_id === sb.id); if (q && !inS.length) return '';
            return `<tr><td colspan="3" style="padding-left:22px">› ${esc(sb.name)} ${inS.length ? '' : '<span class="small muted">– no specs yet</span>'}</td><td><a href="#" class="small" data-add="${g.id}:${sb.id}">+ add</a></td></tr>` + inS.map(row).join(''); }).join(''); }).join('')}</tbody></table></div>`; }).join('')}`;
    $('sl_q').oninput = (e) => { Q = e.target.value; clearTimeout(draw.t); draw.t = setTimeout(() => { draw(el); const i = $('sl_q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); };
    $('sl_new').onclick = () => edit(el, null);
    el.querySelectorAll('[data-ed]').forEach((r) => (r.onclick = () => { const u = U.find((s) => s.id === +r.dataset.ed); return u ? openUnit(el, u.asset_id) : edit(el, +r.dataset.ed); }));
    el.querySelectorAll('[data-add]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); const [c, s] = a.dataset.add.split(':').map(Number); edit(el, null, c, s || null); }));
    if (OPEN && OPEN.redraw) edit(el, OPEN.id);
  }

  // the questions for a type: the quote layout's lines first (so every box on the quote can be filled), then any other questions the inspection asks
  const SKIP = /^registration$/i;   // year, mileage and VIN are asked: specs are often for a real unit (used tractors)
  async function questions(type) {
    if (!type) return [];
    const base = X.specQs ? await X.specQs.list(type) : [], T = (W.CT && W.CT.quoteSpec || {})[type], out = [], seen = new Set(),
      key = (l) => l.toLowerCase().replace(/\(.*?\)|\?/g, '').split('/')[0].replace(/^tipping tank$/, 'tipping').trim(),
      add = (sec, lab, kind) => { const k = key(lab); if (seen.has(k)) return; seen.add(k); out.push([sec, lab, kind]); };
    if (T) T.forEach(([title, , lines]) => lines.forEach((x) => x.split('=')[0].split('+').forEach((alts) => { const lab = alts.split('|')[0]; if (SKIP.test(lab)) return;
      const b = base.find((q) => alts.split('|').some((a) => a.toLowerCase() === q[1].toLowerCase())); add(title.replace(/&amp;/g, '&').replace(/^./, (c) => c).toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()), b ? b[1] : lab, b ? b[2] : ''); })));
    base.forEach(([sec, lab, kind]) => { if (!SKIP.test(lab) && !/^body type$/i.test(lab)) add(T ? 'Other details' : sec, lab, kind); });
    return out;
  }
  const W = window;

  async function edit(el, id, catId, subId, quiet) {
    const src = id ? (L.find((s) => s.id === id) || U.find((s) => s.id === id)) : null;
    const p = JSON.parse(JSON.stringify(src || { name: '', category_id: catId || null, subgroup_id: subId || null, typical: false, vehicle_type: '', description: '', spec: [], photos: [], files: [], notes: '' }));
    OPEN = { id }; let nR = 0; const box = $('sl_ed'), TYPES = (X.specQs && X.specQs.TYPES) || [];
    const render = async () => {
      if (p.category_id && X.tax.qset(p.category_id)) p.vehicle_type = X.tax.qset(p.category_id);   // the group decides the questions
      const qs = await questions(p.vehicle_type);
      const val = (lab) => { const r = (p.spec || []).find((x) => String(x[1]).toLowerCase() === lab.toLowerCase()); return r ? r[2] : ''; };
      const extra = (p.spec || []).filter((r) => !qs.some((q) => q[1].toLowerCase() === String(r[1]).toLowerCase()) && !NA.test(String(r[2] ?? '').trim()));
      const urls = await Promise.all((p.photos || []).map((x) => fileUrl(x.path)));
      const secs = [...new Set(qs.map((q) => q[0]))];
      const GU = p.category_id && X.tax.group(p.category_id), UA = p.asset_id && UNIT && UNIT.a && UNIT.a.id === p.asset_id ? UNIT : null;
      box.innerHTML = `<div class="card" style="border:2px solid #F15C16">${p.asset_id ? `<div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline;flex-wrap:wrap"><h3 style="margin-top:0">${INLINE ? 'Specification, photos, description &amp; values' : 'Spec for fleet unit ' + esc((UA && UA.a.unit) || p.name.split(' – ')[0])}</h3>${INLINE ? '' : '<a href="#/p-register" class="small">← Back to Fleet</a>'}</div>
        <div class="hint" style="margin-bottom:10px">This is the unit's own record: answer its questions, add photos and a description. It saves as you go (no need to press Save) and goes straight onto the unit's hire quotes and agreements.${UA ? (UA.j ? ' Answers were started from its inspection of ' + esc(new Date(UA.j.submitted_at).toLocaleDateString('en-GB')) + ' – check them.' : ' <b>This unit has not been inspected yet.</b>') : ''}</div>
        ${UA ? (() => { const fa = UA.fa, ad = UA.ad, hp = UA.hp, A = UA.a, bv = fa && fa.cost != null && (fa.purchase_date || fa.nbv_open != null) && X.fa && X.fa.nbvToday ? (() => { try { return X.fa.nbvToday(fa); } catch (er) { return null; } })() : null, gb = (x) => x == null || isNaN(x) ? '–' : '£' + Math.round(+x).toLocaleString('en-GB');
          const mEnd = (e) => e ? new Date(Math.floor(e / 12), e % 12, 1).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : '–', kv = (k, v) => `<div style="display:flex;justify-content:space-between;gap:8px;padding:2px 0;border-bottom:1px solid #EEF1F6"><span class="muted">${k}</span><b style="text-align:right">${v}</b></div>`;
          const box = (t, body) => `<div style="background:#fff;border:1px solid #E3E7EE;border-radius:8px;padding:8px 10px"><div style="font-weight:700;color:#082956;font-size:13px;margin-bottom:4px">${t}</div><div class="small">${body}</div></div>`;
          return `<div style="border:1px solid #D6DEEA;background:#F7F9FC;border-radius:8px;padding:10px 12px;margin-bottom:10px"><b>Everything about ${esc(A.unit)}</b> <span class="small muted">– office only, never shown on quotes or agreements</span> <span id="sv_m" class="small"></span>
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:6px">
            <label class="small">Purchase price £<input data-val="cost" type="number" step="1" value="${fa && fa.cost != null ? +fa.cost : ''}" ${fa ? '' : 'disabled'}>${fa ? `<span class="muted">Bought</span><input data-val="pdate" type="date" value="${fa.purchase_date || ''}" style="margin-top:2px">` : '<span class="muted">Not on the fixed asset register</span>'}</label>
            <label class="small">Book value today<div id="sv_bv" style="padding:8px 0;font-weight:700">${bv != null && fa && fa.cost != null ? gb(bv) : '–'}</div><span class="muted">${fa && fa.cost != null && !fa.purchase_date && fa.nbv_open == null ? '<b style="color:#92400E">Add the purchase date to work it out</b>' : 'cost less depreciation'}</span></label>
            <label class="small">Recommended sale price £<input data-val="mkt" type="number" step="100" value="${fa && fa.est_market_value != null ? +fa.est_market_value : ''}" ${fa ? '' : 'disabled'}><span class="muted">used on Sales overview</span></label>
            <label class="small">Insurance (replacement) value £<input data-val="rep" type="number" step="100" value="${A.replacement_value != null ? +A.replacement_value : ''}"><span class="muted">what the hirer must insure it for – printed on hire agreements</span></label></div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:10px">
            ${box('Hire now', kv('Status', esc(A.status || '–')) + kv('Customer', esc((ad && ad.cust) || '–')) + kv('On-hire rate', ad && ad.crate ? gb(ad.crate) + ' / month' : '–') + kv('Kept at', esc((A.location_id && X.tax.loc(A.location_id) && X.tax.loc(A.location_id).name) || A.location || '–')))}
            ${box('Earnings', ad ? kv('Revenue this year', gb(ad.fyRev)) + kv(ad.hasLife ? 'Revenue, lifetime' : 'Revenue on record', gb(ad.life)) + kv('Utilisation this year', ad.fyUtil == null ? '–' : Math.round(ad.fyUtil * 100) + '%') + kv('Profit after depreciation &amp; interest', gb(ad.profit)) : '<span class="muted">Not available – needs finance access, or the unit has no hire records yet.</span>')}
            ${box('HP / finance', hp && (hp.owed || hp.settle) ? kv('Lender', esc([...(hp.lenders || [])].join(', ') || '–')) + kv('Monthly payment', gb(hp.pm)) + kv('Still to pay', gb(hp.owed)) + kv('Settlement (estimate)', gb(hp.settle)) + kv('Final payment', mEnd(hp.end)) : '<span class="muted">' + (ad ? 'No HP on this unit – owned outright.' : 'Not available without finance access.') + '</span>')}</div>
          <div class="small" style="margin-top:8px;display:flex;gap:14px;flex-wrap:wrap"><b>More on ${esc(A.unit)}:</b>
            <a href="#/p-asset?u=${A.id}">Unit page – hire history, contracts, workshop, costs, compliance</a><a href="#/p-register?edit=${A.id}">Fleet details (edit)</a><a href="#/p-fa">Fixed asset register</a><a href="#/p-hp">HP agreements</a><a href="#/p-assets">Asset profitability</a><a href="#/p-stock">Inspections</a></div></div>`; })() : ''}
        ${GU && !GU.qset_checked ? `<div class="small" style="background:#FEF3C7;color:#92400E;border-radius:6px;padding:6px 10px;margin-bottom:10px">⚠ The questions for <b>${esc(GU.name)}</b> (the ${esc(X.tax.qsetName(p.category_id) || 'general')} set${X.tax.borrowed(GU) ? ', borrowed from another type' : ''}) haven't been checked yet – Inspection questions › Groups and their questions.</div>` : ''}` : `<h3 style="margin-top:0">${id ? 'Edit spec' : 'New spec'}</h3>`}
        <div class="fg" style="grid-template-columns:2fr 2fr 1.4fr">
          <label>Name <span class="small muted">– what it is, as you’d say it</span><input id="sl_nm" value="${esc(p.name || '')}" placeholder="e.g. Volvo FE320 / Whale Kilowhale combi – new build"></label>
          <label>Group › subgroup ${X.tax.pickHtml('sl_grp', p.category_id, p.subgroup_id)}</label>
          <label>Questions <span class="small muted">(set by the group)</span><div class="small" style="padding:9px 0">${p.category_id ? (X.tax.qsetName(p.category_id) ? '<b>' + esc(X.tax.qsetName(p.category_id)) + '</b> questions' : '<span style="color:#B45309">this group has no questions linked yet</span>') : '<span class="muted">choose the group first</span>'}</div></label></div>
        <label class="small" style="display:flex;gap:6px;align-items:center;margin-top:6px"><input type="checkbox" id="sl_typ" ${p.typical ? 'checked' : ''} style="width:auto"> Use as the <b>typical unit</b> for this subgroup – hire quotes “by category” show this spec, marked as a typical example</label>

        <h4 style="margin:16px 0 6px">Manufacturer / seller spec <span class="small muted">– optional: drop the PDF or photos of it and let the reader fill in the answers below</span></h4>
        <div id="sl_drop" style="border:2px dashed #9db0d3;border-radius:8px;padding:12px;text-align:center;background:#fff">Drop spec files here or <label style="display:inline;color:#164698;text-decoration:underline;cursor:pointer">choose files<input type="file" id="sl_sf" multiple accept=".pdf,application/pdf,image/*" style="display:none"></label></div>
        <div class="small" style="margin-top:4px">${(p.files || []).map((f, i) => `<span style="display:inline-block;margin:2px 10px 2px 0">📄 <a href="#" data-fo="${i}" title="Open the spec">${esc(f.name)}</a> <a href="#" data-fx="${i}" style="color:#B91C1C" title="Remove">✕</a></span>`).join('') || '<span class="muted">No spec files yet.</span>'}</div>
        ${(p.files || []).length ? `<div style="margin-top:6px"><button class="mini pri2" id="sl_fill" ${p.vehicle_type ? '' : 'disabled title="Choose the group first"'}>Fill in answers from the spec</button> <span class="small muted">You check every answer before it’s used.</span></div>` : ''}<div id="sl_rev"></div>

        <h4 style="margin:16px 0 6px">Specification</h4>${!qs.length ? '<div class="hint">Choose the type of tanker to get its questions.</div>' : secs.map((sec) => `<div style="margin:8px 0 2px;font-weight:700;color:#082956;font-size:13px">${esc(sec)}</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 18px">${qs.filter((q) => q[0] === sec).map(([s2, lab, kind]) => `<label style="display:flex;gap:8px;align-items:center;font-weight:500;margin:0"><span style="flex:0 0 46%;font-size:13px">${esc(lab)}</span>${Array.isArray(kind)
            ? `<select data-q="${esc(s2)}|${esc(lab)}" style="flex:1"><option value=""></option>${[...new Set([...kind, val(lab)].filter(Boolean))].map((o) => `<option ${o === val(lab) ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`
            : `<input data-q="${esc(s2)}|${esc(lab)}" value="${esc(val(lab))}" style="flex:1"${typeof kind === 'string' && kind ? ` placeholder="${esc(kind)}"` : ''}>`}</label>`).join('')}</div>`).join('')}
        ${extra.length ? `<div class="small muted" style="margin-top:6px">Also kept: ${extra.map((r) => esc(r[1]) + ': ' + esc(r[2])).join(' · ')}</div>` : ''}

        <h4 style="margin:16px 0 6px">Description – “About this unit”</h4><textarea id="sl_ds" rows="4" style="width:100%">${esc(p.description || '')}</textarea>
        <div><button class="mini" id="sl_draft" type="button">Draft from the specification</button> <span class="small muted">Leave it empty and quotes draft it for you.</span></div>

        <h4 style="margin:16px 0 6px">Photos</h4>
        <div class="hint" style="margin-bottom:8px;background:#FFF7F2;border-left:4px solid #E4611D;padding:8px 10px"><b>Two kinds of picture:</b><br>
          <b>Cut-out</b> – the vehicle on a plain white background. The <b>first</b> cut-out is the big picture on the quote cover – drag to change which is first; any others go on the photo pages. <b>Every entry should have at least one.</b> For a <b>new machine</b> you usually only have the manufacturer's picture – upload it and choose <i>Make the cut-out</i>; that is all the quote needs.<br>
          <b>House style</b> – real photos with our yard background and logo. They make the photo pages. Only for outside shots of units we have photographed.<br>
          <b>Logo only</b> – for pictures inside the cab, close-ups and details: the photo stays exactly as it is and gets our logo. Don't use house style for these – there is no yard to put behind them.</div>
        ${(p.photos || []).length && !(p.photos || []).some((x) => x.cut) ? '<div class="small" style="color:#B45309;font-weight:600;margin-bottom:6px">No cut-out yet – choose “Make the cut-out” on the best side-on picture.</div>' : ''}
        <div style="display:flex;gap:10px;flex-wrap:wrap">${(p.photos || []).map((x, i) => `<figure style="margin:0;width:170px;cursor:grab;border-radius:8px" draggable="true" data-sdrag="${i}" title="Drag to move"><img src="${urls[i]}" style="width:170px;aspect-ratio:4/3;object-fit:cover;border-radius:6px"><figcaption class="small">${x.cut ? `<span style="color:#15803D;font-weight:600">✓ cut-out${(p.photos || []).find((y) => y.cut) === x ? ' – quote cover' : ''}</span>` : `${isHouse(x) ? `<span style="color:#15803D;font-weight:600">✓ ${x.logo ? 'logo added' : 'house style'}</span><br>` : ''}<select data-hs="${i}" style="width:100%;font-size:12px;margin:2px 0"><option value="">– leave as it is –</option>${isHouse(x) ? '' : '<option value="house">Make house style (yard background + logo)</option><option value="logo">Add the logo only (inside the cab, close-ups)</option>'}<option value="cut">Make the cut-out (white background, quote cover)</option></select>`}<input data-pl="${i}" value="${esc(x.label || '')}" placeholder="Label" style="width:100%"><span class="muted">${i + 1}</span> · <a href="#" data-px="${i}" style="color:#b3261e">remove</a></figcaption></figure>`).join('') || '<span class="small muted">No photos.</span>'}</div>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:8px"><label class="mini" style="cursor:pointer;display:inline-block;padding:6px 10px;border:1px solid #c9d2df;border-radius:8px">Upload photos<input id="sl_up" type="file" accept="image/*" multiple style="display:none"></label>
          ${(p.photos || []).length ? `<button class="mini pri2" id="sl_hs" title="Cut-outs and house-style photos, made the same way as for inspected units">Convert the chosen photos</button>` : ''}
          ${(p.photos || []).filter((x) => !x.cut).length > 1 ? '<button class="mini" id="sl_ord" title="Put the photos in the order of their file names (001, 002 …) – cut-outs stay first">Order by file name</button>' : ''}
          <span class="small">or copy from an inspected unit:</span><input id="sl_reg" placeholder="Registration or fleet no." style="width:180px"><button class="mini" id="sl_get">Find it</button></div><div id="sl_pick"></div>
        <label class="small" style="display:block;margin-top:8px;font-weight:600">Extra rule for this unit only <span class="muted" style="font-weight:400">– used every time this entry's pictures are converted, never on others (e.g. “change the cab to white”). Livery, company logos and number plates are always removed; every picture is saved at 1448 × 1086.</span>
          <input id="sl_pn" value="${esc(p.photo_note || '')}" placeholder="Leave empty for none" style="width:100%;margin-top:3px"></label><div id="sl_hsr"></div>

        <label style="margin-top:12px;display:block">Notes <span class="small muted">(office only – not on quotes)</span><input id="sl_nt" value="${esc(p.notes || '')}" placeholder="e.g. supplier, lead time, price paid"></label>
        <div style="margin-top:14px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="pri2" id="sl_save">Save spec</button><button class="mini" id="sl_close">Close</button>${id ? '<button class="mini" id="sl_dup">Duplicate</button><button class="mini" id="sl_del" style="color:#b3261e">Delete</button>' : ''}<span id="sl_m" class="small"></span></div></div>`;

      const read = () => { p.name = $('sl_nm').value.trim(); const g = X.tax.parse($('sl_grp').value); p.category_id = g.category_id || null; p.subgroup_id = g.subgroup_id || null; p.typical = $('sl_typ').checked;
        p.vehicle_type = (p.category_id && X.tax.qset(p.category_id)) || p.vehicle_type || ''; p.description = $('sl_ds').value.trim(); p.notes = $('sl_nt').value.trim(); p.photo_note = $('sl_pn').value.trim(); box.querySelectorAll('[data-pl]').forEach((i) => { p.photos[+i.dataset.pl].label = i.value.trim(); });
        if (box.querySelector('[data-q]')) { const ans = [...box.querySelectorAll('[data-q]')].map((i) => { const [sec, lab] = i.dataset.q.split('|'); return [sec, lab, i.value.trim()]; }).filter((r) => r[2]); p.spec = [...ans, ...extra]; } };
      const msg = (t, bad) => { const m = $('sl_m'); if (m) m.innerHTML = `<span style="color:${bad ? '#b3261e' : '#15803D'}">${esc(t)}</span>`; };
      $('sl_grp').onchange = () => { read(); render(); };
      $('sl_draft').onclick = () => { read(); const d = X.draftUnitDesc ? X.draftUnitDesc(p.spec || [], '', (typeName(p.vehicle_type) || '').replace(/^(artic|rigid) – /i, '$1 ').toLowerCase()) : '';
        $('sl_ds').value = d.replace(/ ?Sold as seen\.?/i, '').replace(/,? ?inspected by Compton Tankers on \S+/i, '').trim() + (p.typical && !p.asset_id ? ' Typical example – the unit supplied may differ in detail.' : ''); };
      // spec files and the reader
      const addFiles = async (list) => { read(); const fs = [...list].filter((f) => /pdf|image\//i.test(f.type) || /\.(pdf|jpe?g|png|webp)$/i.test(f.name)); if (!fs.length) return;
        for (let i = 0; i < fs.length; i++) { msg('Uploading ' + fs[i].name + '…'); try { p.files = [...(p.files || []), { path: await upload(fs[i], 'lib-' + (id || 'new')), name: fs[i].name }]; } catch (er) { msg('Could not upload: ' + er.message, true); return; } }
        render(); };
      const dz = $('sl_drop'); dz.ondragover = (e) => { e.preventDefault(); dz.style.background = '#FFF5EE'; }; dz.ondragleave = () => { dz.style.background = '#fff'; }; dz.ondrop = (e) => { e.preventDefault(); dz.style.background = '#fff'; addFiles(e.dataTransfer.files); };
      $('sl_sf').onchange = (e) => addFiles(e.target.files);
      box.querySelectorAll('[data-fo]').forEach((a) => (a.onclick = async (e) => { e.preventDefault(); const f = p.files[+a.dataset.fo], w = window.open('', '_blank');   // opened first so the browser doesn't block it
        if (w) w.document.write('<p style="font-family:Arial;padding:30px;color:#164698">Opening ' + esc(f.name) + '…</p>');
        const u = await fileUrl(f.path); if (!u) { if (w) w.document.body.innerHTML = '<p style="font-family:Arial;padding:30px">Could not open the file.</p>'; return; } if (w) w.location.href = u; else window.open(u, '_blank'); }));
      box.querySelectorAll('[data-fx]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); read(); p.files.splice(+a.dataset.fx, 1); render(); }));
      if ($('sl_fill')) $('sl_fill').onclick = async () => {
        read(); const rev = $('sl_rev'); const flds = qs.map(([, lab, kind]) => ({ label: lab, options: Array.isArray(kind) ? kind : null, unit: typeof kind === 'string' && /^(kg|mm|litres|miles)$/.test(kind) ? kind : null, current: val(lab) || '' }));
        rev.innerHTML = '<div class="small muted" style="margin:8px 0">Reading the spec… this takes up to a minute.</div>';
        try { const ss = await X.session(); const r = await fetch(cfg().url + '/functions/v1/spec-fill', { method: 'POST', headers: { apikey: cfg().anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ files: p.files, vehicle_type: p.vehicle_type, fields: flds }) });
          const o = await r.json().catch(() => ({}));
          if (o.error === 'not_configured') { rev.innerHTML = '<div class="hint" style="background:#fff3cd;padding:8px">The spec reader needs the OpenAI API key adding in Supabase (Edge Functions → Secrets → OPENAI_API_KEY – the same key the photo tool uses).</div>'; return; }
          if (!r.ok || o.error) { rev.innerHTML = '<div style="color:#b3261e;font-size:13px;margin:8px 0">' + esc(o.message || 'Could not read the spec (' + r.status + ').') + '</div>'; return; }
          const vals = (o.values || []).map((v) => { const f = flds.find((x) => x.label.toLowerCase() === String(v.label).toLowerCase()); return f ? { label: f.label, value: String(v.value).trim(), note: v.note || '', cur: f.current } : null; }).filter((v) => v && v.value.toLowerCase() !== String(v.cur).toLowerCase());
          const have = new Set((p.spec || []).map((x) => (String(x[1]) + '|' + String(x[2])).toLowerCase()));
          const ext = (o.extras || []).filter((x) => !have.has((x.item + '|' + x.value).toLowerCase()));
          if (!vals.length && !ext.length) { rev.innerHTML = '<div class="small" style="margin:8px 0">' + esc(o.summary || '') + ' Nothing new found for these questions.</div>'; return; }
          rev.innerHTML = `<div style="margin:8px 0;padding:10px;background:#F4F7FC;border-radius:8px"><b>Found in the spec</b> <span class="small muted">– tick what to use</span>${o.summary ? `<div class="small" style="margin:4px 0">${esc(o.summary)}</div>` : ''}
            <table style="width:100%;font-size:12.5px">${vals.map((v, i) => `<tr><td style="width:24px"><input type="checkbox" data-pv="${i}" ${v.cur ? '' : 'checked'}></td><td class="muted" style="width:32%">${esc(v.label)}</td><td><b>${esc(v.value)}</b>${v.cur ? `<div style="color:#b3261e">currently: ${esc(v.cur)}</div>` : ''}${v.note ? `<div class="muted">${esc(v.note)}</div>` : ''}</td></tr>`).join('')}</table>
            ${ext.length ? `<div style="margin-top:10px"><b>Also in the spec</b> <span class="small muted">– details no question asks for. Ticked ones are kept under “From the spec”.</span>
              <table style="width:100%;font-size:12.5px">${ext.map((v, i) => `<tr><td style="width:24px"><input type="checkbox" data-pxx="${i}" checked></td><td class="muted" style="width:32%">${esc(v.item)}${v.section && v.section !== 'Other' ? ' <span style="font-size:11px">(' + esc(v.section) + ')</span>' : ''}</td><td>${esc(v.value)}</td></tr>`).join('')}</table></div>` : ''}
            <button class="mini pri2" id="sl_use" style="margin-top:6px">Use the ticked answers</button></div>`;
          $('sl_use').onclick = () => { read(); p.spec = p.spec || []; rev.querySelectorAll('[data-pv]:checked').forEach((c) => { const v = vals[+c.dataset.pv], q = qs.find((x) => x[1] === v.label); const ex = (p.spec || []).find((r) => String(r[1]).toLowerCase() === v.label.toLowerCase());
            if (ex) ex[2] = v.value; else p.spec.push([q ? q[0] : '', v.label, v.value]); });
            rev.querySelectorAll('[data-pxx]:checked').forEach((c) => { const v = ext[+c.dataset.pxx], ex = p.spec.find((r) => r[0] === 'From the spec' && String(r[1]).toLowerCase() === v.item.toLowerCase());
            if (ex) ex[2] = v.value; else p.spec.push(['From the spec', v.item, v.value]); }); render(); };
        } catch (er) { rev.innerHTML = '<div style="color:#b3261e;font-size:13px">' + esc(er.message || 'Could not reach the spec reader.') + '</div>'; }
      };
      // photos
      const mv = (i, by) => { read(); const a = p.photos, j = i + by; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; render(); };
      box.querySelectorAll('[data-pu]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); mv(+a.dataset.pu, -1); }));
      box.querySelectorAll('[data-pd]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); mv(+a.dataset.pd, 1); }));
      { let from = null; const tiles = box.querySelectorAll('[data-sdrag]');   // drag a photo onto another to move it there (the first cut-out is the quote cover)
        tiles.forEach((t) => { t.addEventListener('dragstart', (e) => { if (/^(INPUT|SELECT)$/.test(e.target.tagName)) { e.preventDefault(); return; } from = +t.dataset.sdrag; t.style.opacity = '.4'; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(from)); } catch (er) { /* old browsers */ } });
          t.addEventListener('dragend', () => { t.style.opacity = ''; tiles.forEach((x) => { x.style.outline = ''; }); });
          t.addEventListener('dragover', (e) => { if (from === null) return; e.preventDefault(); tiles.forEach((x) => { x.style.outline = ''; }); t.style.outline = '3px solid #F15C16'; });
          t.addEventListener('drop', (e) => { e.preventDefault(); const to = +t.dataset.sdrag; if (from === null || from === to) return; read(); const [m] = p.photos.splice(from, 1); p.photos.splice(to, 0, m); from = null; render(); }); }); }
      box.querySelectorAll('[data-px]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); read(); p.photos.splice(+a.dataset.px, 1); render(); }));
      if ($('sl_hs')) $('sl_hs').onclick = async () => { read(); const out = $('sl_hsr'), pick = [...box.querySelectorAll('[data-hs]')].filter((c) => c.value).map((c) => ({ i: +c.dataset.hs, mode: c.value }));
        if (!pick.length) { out.innerHTML = '<div class="small" style="color:#b3261e;margin-top:6px">Choose “Make the cut-out” or “Make house style” under the photos first.</div>'; return; }
        if (!id) { PENDHS = pick.map((x) => ({ path: p.photos[x.i].path, mode: x.mode })); out.innerHTML = '<div class="small" style="margin-top:6px">Saving the spec first…</div>'; $('sl_save').click(); return; }   // a new spec is saved automatically, then the conversion carries on
        // the saved entry must hold these photos before the photo tool will accept them
        await api('spec_library?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ photos: p.photos || [] }) });
        // runs in the background: you can leave this page, and a badge in the corner brings you back when it's done
        const BGK = 'spec-' + id, note = p.photo_note, name = p.name || 'spec';
        if (X.bg && !X.bg.start(BGK, { label: 'Converting pictures – ' + name, link: '#/p-specs?id=' + id, total: pick.length })) { out.innerHTML = '<div class="small" style="margin-top:6px">These pictures are already being converted.</div>'; return; }
        out.innerHTML = '<div class="small" style="margin-top:6px">Converting – about 30–60 seconds each. You can carry on using the portal; the badge in the bottom corner shows progress and brings you back here.</div>';
        const res = []; for (let k = 0; k < pick.length; k++) { const x = p.photos[pick[k].i]; if (X.bg) X.bg.step(BGK, k, (pick[k].mode === 'cut' ? 'cut-out' : 'house style') + ' – ' + (x.label || 'photo ' + (pick[k].i + 1)));
          try { res.push({ path: x.path, mode: pick[k].mode, before: x.orig || x.path, blob: await houseStyle(id, x, pick[k].mode, note) }); } catch (er) { res.push({ path: x.path, mode: pick[k].mode, before: x.orig || x.path, err: er.message }); } }
        const nOk = res.filter((r) => r.blob).length;
        if (X.bg) X.bg.finish(BGK, res, `${nOk} of ${res.length} ready – click to check and save`, !nOk);
        if (document.contains(out)) showHS(res); };
      // the converted pictures to check – from a conversion just finished, or one that finished while you were on another page
      const showHS = async (res) => { const out = $('sl_hsr'); if (!out) return; const BGK = 'spec-' + id;
        const before = await Promise.all(res.map((r) => fileUrl(r.before)));
        out.innerHTML = `<div style="margin-top:10px;padding:10px;border:1px solid #F3C3A6;border-radius:8px;background:#FFF7F2"><b>Check each picture – original left, new right</b>${res.map((r, k) => `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px"><img src="${before[k]}" style="width:100%;border-radius:6px">${r.blob ? `<div><img src="${URL.createObjectURL(r.blob)}" style="width:100%;border-radius:6px"><label class="small" style="font-weight:600"><input type="checkbox" data-hu="${k}" checked style="width:auto"> use this</label></div>` : `<div class="small" style="color:#b3261e">${esc(r.err || 'not converted')}</div>`}</div>`).join('')}
          <div style="margin-top:8px;display:flex;gap:8px;align-items:center"><button class="mini pri2" id="sl_hsok">Use the ticked photos</button><button class="mini" id="sl_hsno">Discard</button><span id="sl_hsm" class="small"></span></div></div>`;
        $('sl_hsno').onclick = () => { out.innerHTML = ''; X.bg && X.bg.clear(BGK); };
        $('sl_hsok').onclick = async () => { read(); const keep = [...out.querySelectorAll('[data-hu]:checked')].map((c) => res[+c.dataset.hu]); if (!keep.length) { out.innerHTML = ''; X.bg && X.bg.clear(BGK); return; }
          try { for (let k = 0; k < keep.length; k++) { $('sl_hsm').textContent = `Saving ${k + 1} of ${keep.length}…`; const x = p.photos.find((y) => y.path === keep[k].path || y.orig === keep[k].before) || { path: keep[k].path };   // found by path – the list may have changed since
              const np = await upload(new File([keep[k].blob], keep[k].mode === 'cut' ? 'cutout.jpg' : keep[k].mode === 'logo' ? 'logo.jpg' : 'house.jpg', { type: 'image/jpeg' }), 'lib-' + id + '-photos');
              if (keep[k].mode === 'cut') { const at = p.photos.filter((y) => y.cut).length; p.photos.splice(at, 0, { path: np, label: 'Cut-out', cut: true, orig: x.orig || x.path }); }   // every cut-out is kept, after the ones already there; the original photo stays
              else if (p.photos.includes(x)) { x.orig = x.orig || x.path; x.path = np; x.house = true; if (keep[k].mode === 'logo') x.logo = true; } }
            await api('spec_library?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ photos: p.photos }) }); X.bg && X.bg.clear(BGK); render(); } catch (er) { $('sl_hsm').innerHTML = '<span style="color:#b3261e">' + esc(er.message) + '</span>'; } }; };
      if (id && X.bg && X.bg.get('spec-' + id) && $('sl_hsr')) { const out = $('sl_hsr'), show = (x) => { if (!document.contains(out)) return; if (x.status === 'running') out.innerHTML = `<div class="small" style="margin-top:6px">Converting in the background: ${x.done + 1} of ${x.total} – ${esc(x.text)}</div>`; else showHS(x.results); };
        X.bg.watch('spec-' + id, show, out); show(X.bg.get('spec-' + id)); }
      if (PENDHS && id && $('sl_hs')) { const todo = PENDHS; PENDHS = null; box.querySelectorAll('[data-hs]').forEach((sel) => { const x = p.photos[+sel.dataset.hs], t = x && todo.find((y) => y.path === x.path); if (t) sel.value = t.mode; }); setTimeout(() => $('sl_hs').click(), 50); }
      const fname = (x) => String(x.orig || x.path || '').split('/').pop().replace(/^\d{10,}-/, '');
      if ($('sl_ord')) $('sl_ord').onclick = () => { read(); const cuts = p.photos.filter((x) => x.cut), rest = p.photos.filter((x) => !x.cut).sort((a, b) => fname(a).localeCompare(fname(b), undefined, { numeric: true })); p.photos = [...cuts, ...rest]; render(); };
      $('sl_up').onchange = async (e) => { read(); const fs = [...e.target.files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })); /* in file-name order (001, 002 …) */ for (let i = 0; i < fs.length; i++) { msg('Uploading ' + (i + 1) + ' of ' + fs.length + '…'); try { p.photos.push({ path: await upload(fs[i], 'lib-' + (id || 'new') + '-photos'), label: '' }); } catch (er) { msg('Could not upload: ' + er.message, true); return; } } render(); };
      $('sl_get').onclick = async () => { const reg = $('sl_reg').value.trim(), pk = $('sl_pick'); if (!reg) return; pk.innerHTML = '<div class="small">Looking…</div>';
        try { const [j] = await api('jobs?select=id,reg,vehicle_type,data&reg=ilike.' + encodeURIComponent('%' + reg + '%') + '&status=in.(submitted,reviewed)&order=created_at.desc&limit=1');
          if (!j) { pk.innerHTML = '<div class="small" style="color:#b3261e">No inspection found for ' + esc(reg) + '.</div>'; return; }
          const ph = ((j.data || {}).photos || []).filter((x) => x.path && !/_cert$|_plate$/.test(x.key || '')); const us = await Promise.all(ph.map((x) => fileUrl(x.path)));
          pk.innerHTML = `<div class="small" style="margin:8px 0 4px">${esc(j.reg)} – tick the photos to copy:</div><div style="display:flex;gap:8px;flex-wrap:wrap">${ph.map((x, i) => `<label style="width:130px"><img src="${us[i]}" style="width:130px;aspect-ratio:4/3;object-fit:cover;border-radius:6px"><span class="small"><input type="checkbox" data-tk="${i}" style="width:auto"> ${esc(x.label || x.key || '')}</span></label>`).join('')}</div>
            <div style="margin-top:6px"><button class="mini pri2" id="sl_take">Copy</button> <label class="small"><input type="checkbox" id="sl_tspec" style="width:auto" ${filled(p) ? '' : 'checked'}> and its specification answers (not its VIN, serials or mileage)</label></div>`;
          $('sl_take').onclick = () => { read(); pk.querySelectorAll('[data-tk]:checked').forEach((c) => { const x = ph[+c.dataset.tk]; p.photos.push({ path: x.path, label: x.label || '' }); });
            if ($('sl_tspec').checked) { p.spec = ((j.data || {}).rows || []).filter((r) => r[0] !== 'Job' && !NA.test(String(r[2] ?? '').trim()) && !/serial|chassis number|vin|registration|mileage|inspector|location/i.test(r[1])); if (!p.vehicle_type) p.vehicle_type = j.vehicle_type || ((j.data || {}).vehicle_type) || ''; }
            pk.innerHTML = ''; render(); };
        } catch (er) { pk.innerHTML = '<div class="small" style="color:#b3261e">' + esc(er.message) + '</div>'; } };
      // save / duplicate / delete
      $('sl_close').onclick = () => { OPEN = null; box.innerHTML = ''; };
      // saves by itself: a new spec as soon as it has a name and a group, then every change a moment after it is made
      const doSave = async (quiet) => { if (!$('sl_nm')) return; read(); if (!p.name) { if (!quiet) msg('Give the spec a name.', true); return; } if (!p.subgroup_id && !p.category_id) { if (!quiet) msg('Choose its group and subgroup.', true); return; }
        const body = { name: p.name, category_id: p.category_id, subgroup_id: p.subgroup_id, typical: !!p.typical, vehicle_type: p.vehicle_type || null, description: p.description || null, spec: p.spec || [], photos: p.photos || [], files: p.files || [], notes: p.notes || null, photo_note: p.photo_note || null, updated_at: new Date().toISOString() };
        if (p.asset_id) body.asset_id = p.asset_id;
        try {
          if (p.typical) { const others = L.concat(U).filter((s) => s.typical && s.id !== id && s.category_id === p.category_id && (s.subgroup_id || null) === (p.subgroup_id || null)); for (const o of others) await api('spec_library?id=eq.' + o.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ typical: false }) }); }
          let sid = id; if (id) await api('spec_library?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(body) });
          else { body.created_by = await me(); const [n] = await api('spec_library', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(body) }); sid = n.id; }
          if (p.asset_id) await syncUnit(p).catch((e) => console.warn('unit spec not copied to the fleet record', e));
          if (quiet && id) { const o = L.find((s) => s.id === id) || U.find((s) => s.id === id); if (o) Object.assign(o, body); if (p.typical) L.concat(U).forEach((s) => { if (s.id !== id && s.category_id === p.category_id && (s.subgroup_id || null) === (p.subgroup_id || null)) s.typical = false; }); msg('Saved automatically ✓ ' + new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })); return; }
          await load(); OPEN = null; if (el) draw(el); await edit(el, sid, null, null, quiet); const m = $('sl_m'); if (m) m.innerHTML = '<span style="color:#15803D">' + (quiet ? 'Saved automatically ✓ – you can come back and change it any time' : 'Saved ✓') + '</span>';
        } catch (er) { msg('Could not save: ' + er.message, true); } };
      $('sl_save').onclick = () => doSave(false);
      if (p.asset_id) ['sl_dup', 'sl_del'].forEach((k) => { const b = $(k); if (b) b.style.display = 'none'; });
      const auto = () => { clearTimeout(AUTO); AUTO = setTimeout(() => { if (OPEN && OPEN.id === id && !PENDHS) doSave(true); }, id ? 1500 : 300); };
      if (id && nR++) auto();   // re-drawn after a change (photos moved, files added, answers used): save it
      if (id) { box.oninput = auto; box.onchange = (e) => { if (!e.target.matches('[data-hs],input[type=file]')) auto(); }; }
      else { box.oninput = null; box.onchange = null; $('sl_nm').onchange = auto; if (p.name && (p.category_id || p.subgroup_id) && !PENDHS) auto(); }
      if ($('sl_dup')) $('sl_dup').onclick = async () => { read(); const body = { name: p.name + ' (copy)', category_id: p.category_id, subgroup_id: p.subgroup_id, typical: false, vehicle_type: p.vehicle_type || null, description: p.description || null, spec: p.spec || [], photos: p.photos || [], files: p.files || [], notes: p.notes || null, created_by: await me() };
        try { const [n] = await api('spec_library', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(body) }); await load(); draw(el); edit(el, n.id); } catch (er) { msg('Could not copy: ' + er.message, true); } };
      if ($('sl_del')) $('sl_del').onclick = async () => { if ($('sl_del').dataset.sure !== '1') { $('sl_del').dataset.sure = '1'; $('sl_del').textContent = 'Click again to delete'; return; }
        try { await api('spec_library?id=eq.' + id, { method: 'DELETE' }); await load(); OPEN = null; draw(el); } catch (er) { msg('Could not delete: ' + er.message, true); } };
    };
    await render(); if (!quiet && el) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
})();
