/* DEALERSHIP STOCK – the hub for everything we have for sale: find it (filters, photos), open it (photos, description,
   prices, inspection, marketing material) and act on it (quote, invoice, asset pack, advert).
   SALES OVERVIEW – the numbers: stock value, margin, ageing, sales this year, money owed, and hire units worth more sold. */
(function () {
  const X = window.CT; if (!X || !X.routes) return;
  const { api, all, gbp, esc } = X;
  const HELD = (s) => !['sold', 'moved_to_hire', 'written_off'].includes(s.status) && !(s.advert && s.advert.avail === 'hire');   // hire-only arrivals are not for sale
  const TYPEMAP = [[/petroleum.*rigid|fuel.*rigid/i, 'rigid_fuel'], [/petroleum|aviation/i, 'artic_petroleum'], [/bitumen/i, 'artic_bitumen'], [/clean water|potable|drinking water|wras/i, 'artic_water'], [/combination/i, 'rigid_combi'], [/waste.*artic/i, 'artic_waste'], [/waste|gully/i, 'rigid_waste'], [/tractor/i, 'tractor_unit']];
  const stockType = (t) => (TYPEMAP.find(([re]) => re.test(t || '')) || [null, 'artic_petroleum'])[1];
  const TLAB = { artic_petroleum: 'Artic – petroleum tanker', artic_bitumen: 'Artic – bitumen tanker', artic_water: 'Artic – clean water tanker', artic_waste: 'Artic – waste tanker', tractor_unit: 'Tractor unit', rigid_fuel: 'Rigid – fuel tanker', rigid_waste: 'Rigid – waste tanker', rigid_combi: 'Rigid – combination unit' };
  const SL = { awaiting_inspection: 'Awaiting inspection', inspected: 'Inspected', for_sale: 'For sale', reserved: 'Reserved', sold: 'Sold', moved_to_hire: 'Moved to hire fleet', written_off: 'Scrapped / written off' };
  const SC = { awaiting_inspection: '#B45309', inspected: '#164698', for_sale: '#15803D', reserved: '#7C3AED', sold: '#64748B', written_off: '#94A3B8' };
  const fd = (d) => (d ? new Date(d).toLocaleDateString('en-GB') : '');
  const idOf = (s) => String(s.reg || '').split(/\s+[-–]\s+/)[0];
  const titleOf = (s) => String(s.reg || '').split(/\s+[-–]\s+/).slice(1).join(' – ');
  let ST = [], A = null, FAS = [], JOBS = {}, QS = [], INV = [], S = { opp: 'idle', sort: 'cash', q: '', cat: '', sub: '', loc: '', st: '', view: 'cards', open: null }, URLS = {};

  async function load() {
    try { if (X.fa) { await X.fa.load(); FAS = X.fa.get().assets.filter((a) => a.active); } } catch (e) { FAS = []; }
    if (X.tax) await X.tax.load(true);
    let jobs;
    [ST, A, jobs, QS, INV] = await Promise.all([all('stock', 'created_at.desc'), X.assetData(), api('jobs?select=id,stock_id,status,submitted_at,reviewed_at,data&order=created_at.desc').catch(() => []),
      api('quotes?select=id,ref,version,status,customer,lines,invoice_no,quote_date&order=id.desc').catch(() => []), api('invoices?select=id,kind,number,status,total,amount_due,quote_id,stock_id,issue_date&order=created_at.desc').catch(() => [])]);
    JOBS = {}; (jobs || []).forEach((j) => { if (j.stock_id && !JOBS[j.stock_id]) JOBS[j.stock_id] = j; });
  }
  // value of one stock unit: book value, HP settlement, cash released and profit on sale
  function val(s) {
    const fl = s.fa_id ? FAS.find((x) => x.id === s.fa_id) : null, k = A.norm(fl ? fl.ref : s.reg), fa = s.source === 'purchased' ? null : A.faFor(k), hp = s.source === 'purchased' ? null : A.hpFor(k);
    const nbv = fa ? A.nbvOf(fa) : null, settle = s.hp_settle_override != null ? +s.hp_settle_override : hp ? hp.settle : 0;
    const ask = s.asking_price != null ? +s.asking_price : null, basis = nbv != null ? nbv : s.cost != null ? +s.cost : null;
    const days = Math.max(0, Math.round((Date.now() - new Date(s.created_at)) / 864e5));
    return { nbv, basis, settle, hpKnown: !!hp || s.hp_settle_override != null, ask, cash: ask != null ? ask - settle : null, profit: ask != null && basis != null ? ask - basis : null, days, pm: hp ? hp.pm : 0, faId: fa && fa.id };
  }
  X.salesStock = { load, val, held: () => ST.filter(HELD) };
  addEventListener('hashchange', () => { if (!/^#\/p-sales(\?|$)/.test(location.hash)) document.querySelectorAll('.dh-dw,.dh-dbg').forEach((x) => x.remove()); });   // used by the board pack

  // ---- photos: one signed link per inspection photo (private bucket) ----
  const jobPhotos = (j) => { const d = (j && j.data) || {}; return [...(d.cutouts || []).filter((c) => c && c.path).map((c) => ({ path: c.path, label: 'Cut-out' })), ...(d.photos || []).filter((p) => p && p.path && p.status !== 'skipped').map((p) => ({ path: p.path, label: p.label || p.key || '' }))]; };
  const cover = (s) => { const P = jobPhotos(JOBS[s.id]); const pick = P.find((p) => /front|3\/4|three|offside|nearside|side/i.test(p.label)) || P[0]; return pick ? pick.path : null; };
  async function sign(paths) {
    const need = [...new Set(paths.filter((p) => p && !URLS[p]))]; if (!need.length) return;
    const cfg = window.SUPABASE_CONFIG, ss = await X.session();
    for (let i = 0; i < need.length; i += 100) {
      try { const r = await fetch(cfg.url + '/storage/v1/object/sign/inspections', { method: 'POST', headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 3600, paths: need.slice(i, i + 100) }) });
        const j = await r.json(); (Array.isArray(j) ? j : []).forEach((x) => { if (x.signedURL) URLS[x.path] = cfg.url + '/storage/v1' + x.signedURL; }); } catch (e) { /* no pictures */ }
    }
  }
  const img = (path, cls) => (path && URLS[path] ? `<img class="${cls}" src="${esc(URLS[path])}" alt="" loading="lazy">` : `<div class="${cls} noimg">No photo yet</div>`);

  const CSS = `.dh-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:end;margin-bottom:10px}.dh-bar label{font-size:12px;color:#64748B;display:flex;flex-direction:column;gap:2px}
    .dh-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}.dh-card{border:1px solid #E3E7EE;border-radius:10px;overflow:hidden;background:#fff;cursor:pointer;transition:box-shadow .15s}.dh-card:hover{box-shadow:0 4px 16px rgba(8,41,86,.12)}
    .dh-card .ph{width:100%;height:150px;object-fit:cover;display:block;background:#F1F5F9}.noimg{display:flex;align-items:center;justify-content:center;color:#94A3B8;font-size:12px;background:#F1F5F9}.dh-card .bd{padding:9px 11px}.dh-card .t{font-weight:700;color:#082956}.dh-card .s{font-size:12px;color:#64748B;margin-top:2px;min-height:16px}
    .dh-card .ft{display:flex;justify-content:space-between;align-items:center;margin-top:8px}.dh-card .pr{font-weight:700;font-size:15px;color:#082956}.pill{display:inline-block;border-radius:20px;padding:2px 9px;font-size:11px;font-weight:600;color:#fff}
    .dh-tbl .th{width:76px;height:52px;object-fit:cover;border-radius:6px;display:block}.dh-tbl tr.r{cursor:pointer}.dh-tbl tr.r:hover td{background:#F8FAFC}
    .dh-dw{position:fixed;top:0;right:0;bottom:0;width:min(760px,100vw);background:#fff;box-shadow:-8px 0 30px rgba(8,41,86,.2);z-index:90;overflow:auto;padding:18px 22px}.dh-dbg{position:fixed;inset:0;background:rgba(8,41,86,.25);z-index:89}
    .dh-gal .big{width:100%;height:340px;object-fit:contain;background:#0B1C33;border-radius:10px;display:block}.dh-gal .big.noimg{height:200px}.dh-th{display:flex;gap:6px;overflow:auto;margin-top:6px}.dh-th img{width:84px;height:60px;object-fit:cover;border-radius:6px;cursor:pointer;border:2px solid transparent}.dh-th img.on{border-color:#F15C16}
    .dh-acts{display:flex;gap:6px;flex-wrap:wrap;margin:12px 0}.dh-acts a,.dh-acts button{text-decoration:none}.dh-facts{display:grid;grid-template-columns:1fr 1fr;gap:8px 14px}.dh-facts label{font-size:12px;color:#64748B;display:flex;flex-direction:column;gap:2px}
    .dh-sec{margin-top:16px}.dh-sec h4{margin:0 0 6px;color:#082956;border-bottom:2px solid #F15C16;display:inline-block}.dh-kv td{padding:3px 8px 3px 0;vertical-align:top;font-size:13px}.dh-kv td:first-child{color:#64748B;width:42%}
    .dh-more{position:relative;display:inline-block}.dh-more .mn{display:none;position:absolute;right:0;top:100%;background:#fff;border:1px solid #E3E7EE;border-radius:8px;box-shadow:0 6px 20px rgba(0,0,0,.12);z-index:5;min-width:220px;padding:4px}.dh-more.open .mn{display:block}.dh-more .mn button{display:block;width:100%;text-align:left;border:0;background:none;padding:8px 10px;cursor:pointer}.dh-more .mn button:hover{background:#F1F5F9}`;
  const style = () => { if (!document.getElementById('dh-css')) { const c = document.createElement('style'); c.id = 'dh-css'; c.textContent = CSS; document.head.appendChild(c); } };

  // =================== DEALERSHIP STOCK (hub) ===================
  X.routes['p-sales'] = async function (el) {
    style(); el.innerHTML = X.head('Dealership stock', '') + '<div class="empty">Loading…</div>';
    try { await load(); } catch (e) { el.innerHTML = X.head('Dealership stock', '') + `<div class="card"><div class="hint">Could not load: ${esc(e.message)}</div></div>`; return; }
    const m = /[?&]s=(\d+)/.exec(location.hash); if (m) S.open = +m[1];
    await sign(ST.filter(HELD).map(cover));
    hub(el);
    if (S.open) { const s = ST.find((x) => x.id === S.open); S.open = null; if (s) unit(el, s); }
  };
  function hub(el) {
    const T = X.tax, held = ST.filter(HELD).map((s) => Object.assign({ s }, val(s))), q = S.q.toLowerCase();
    const rows = held.filter(({ s }) => (!S.cat || String(s.category_id) === S.cat) && (!S.sub || String(s.subgroup_id) === S.sub) && (!S.loc || String(s.location_id) === S.loc) && (!S.st || s.status === S.st)
      && (!q || [s.reg, s.stock_ref, T.label(s.category_id, s.subgroup_id), TLAB[s.vehicle_type], s.long_description, s.notes].join(' ').toLowerCase().includes(q)));
    const sum = (k, R) => R.reduce((t, r) => t + (r[k] || 0), 0), pr = held.filter((r) => r.ask != null);
    const cats = T.groups().filter((g) => held.some(({ s }) => s.category_id === g.id));
    const subs = S.cat ? T.subsOf(+S.cat).filter((x) => held.some(({ s }) => s.subgroup_id === x.id)) : [];
    const pill = (s) => `<span class="pill" style="background:${SC[s.status] || '#64748B'}">${esc(SL[s.status] || s.status)}</span>`;
    const insp = (s) => { const j = JOBS[s.id]; return j ? (j.status === 'reviewed' ? '✓ Inspected' : j.status === 'submitted' ? 'Inspection to review' : 'Inspection link sent') : 'No inspection'; };
    el.innerHTML = X.head('Dealership stock', 'Everything we have for sale. Click a unit to see its photos, description, prices and inspection, and to quote, invoice or make its asset pack.') +
      X.tiles([{ l: 'Units for sale', v: held.length, s: held.filter(({ s }) => s.status === 'for_sale').length + ' advertised · ' + held.filter(({ s }) => s.status === 'awaiting_inspection').length + ' awaiting inspection' },
        { l: 'Asking price total', v: gbp(sum('ask', pr)), s: pr.length + ' priced · ' + (held.length - pr.length) + ' without a price' },
        { l: 'Profit if all sell at asking', v: gbp(sum('profit', pr)), s: 'against book value / cost', c: 'g' },
        { l: 'Cash released', v: gbp(sum('cash', pr)), s: 'after HP settlements', c: 'o' }]) +
      `<div class="card"><div class="dh-bar">
        <label>Search<input id="dh_q" value="${esc(S.q)}" placeholder="Reg, make, spec…" style="width:200px"></label>
        <label>Group<select id="dh_c"><option value="">All groups</option>${cats.map((g) => `<option value="${g.id}" ${String(g.id) === S.cat ? 'selected' : ''}>${esc(g.name)} (${held.filter(({ s }) => s.category_id === g.id).length})</option>`).join('')}</select></label>
        ${subs.length ? `<label>Subgroup<select id="dh_sg"><option value="">All</option>${subs.map((x) => `<option value="${x.id}" ${String(x.id) === S.sub ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>` : ''}
        <label>Location<select id="dh_l"><option value="">Everywhere</option>${T.locs().filter((l) => held.some(({ s }) => s.location_id === l.id)).map((l) => `<option value="${l.id}" ${String(l.id) === S.loc ? 'selected' : ''}>${esc(l.short || l.name)}</option>`).join('')}</select></label>
        <label>Status<select id="dh_s"><option value="">Any</option>${['awaiting_inspection', 'inspected', 'for_sale', 'reserved'].map((k) => `<option value="${k}" ${k === S.st ? 'selected' : ''}>${SL[k]}</option>`).join('')}</select></label>
        <span style="margin-left:auto;display:flex;gap:6px"><button class="mini ${S.view === 'cards' ? 'pri2' : ''}" data-v="cards">Cards</button><button class="mini ${S.view === 'list' ? 'pri2' : ''}" data-v="list">List</button><a class="mini" href="#/p-stock" style="text-decoration:none">+ Add a vehicle</a></span></div>
        <div class="small muted" style="margin-bottom:8px">${rows.length} of ${held.length} units${held.some(({ s }) => !s.category_id) ? ` · <span style="color:#B45309">${held.filter(({ s }) => !s.category_id).length} without a group – open them to set it</span>` : ''}</div>
        ${S.view === 'cards' ? `<div class="dh-grid">${rows.map((r) => { const s = r.s;
          return `<div class="dh-card" data-open="${s.id}">${img(cover(s), 'ph')}<div class="bd"><div class="t">${esc(idOf(s))}</div>${titleOf(s) ? `<div class="s">${esc(titleOf(s))}</div>` : ''}
            <div class="s">${esc(T.label(s.category_id, s.subgroup_id) || 'No group set')}${T.loc(s.location_id) ? ' · ' + esc(T.loc(s.location_id).short || T.loc(s.location_id).name) : ''}</div>
            <div class="ft"><span class="pr">${r.ask != null ? gbp(r.ask) : '<span class="muted" style="font-size:12px;font-weight:400">no price</span>'}</span>${pill(s)}</div><div class="s">${insp(s)} · ${r.days} days in stock</div></div></div>`; }).join('') || '<div class="empty">No units match.</div>'}</div>`
        : `<table class="dh-tbl"><thead><tr><th></th><th>Unit</th><th>Group › subgroup</th><th>Location</th><th>Status</th><th class="n">Asking</th><th class="n">Book value / cost</th><th class="n">Profit</th><th class="n">Days</th></tr></thead><tbody>
          ${rows.map((r) => { const s = r.s; return `<tr class="r" data-open="${s.id}"><td>${img(cover(s), 'th')}</td><td><b>${esc(idOf(s))}</b><div class="small muted">${esc(titleOf(s))}</div></td><td class="small">${esc(T.label(s.category_id, s.subgroup_id) || '–')}</td><td class="small">${esc((T.loc(s.location_id) || {}).short || s.location || '')}</td>
            <td>${pill(s)}<div class="small muted">${insp(s)}</div></td><td class="n"><b>${r.ask != null ? gbp(r.ask) : '–'}</b></td><td class="n">${r.basis != null ? gbp(r.basis) : '–'}</td><td class="n" style="color:${r.profit == null ? 'inherit' : r.profit < 0 ? '#b3261e' : '#15803D'}">${r.profit != null ? gbp(r.profit) : '–'}</td><td class="n">${r.days}</td></tr>`; }).join('') || '<tr><td colspan="9" class="empty">No units match.</td></tr>'}</tbody></table>`}</div>`;
    const $ = (s) => el.querySelector(s);
    $('#dh_q').oninput = (e) => { S.q = e.target.value; const p = e.target.selectionStart; hub(el); const i = $('#dh_q'); i.focus(); i.setSelectionRange(p, p); };
    $('#dh_c').onchange = (e) => { S.cat = e.target.value; S.sub = ''; hub(el); };
    if ($('#dh_sg')) $('#dh_sg').onchange = (e) => { S.sub = e.target.value; hub(el); };
    $('#dh_l').onchange = (e) => { S.loc = e.target.value; hub(el); };
    $('#dh_s').onchange = (e) => { S.st = e.target.value; hub(el); };
    el.querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => { S.view = b.dataset.v; hub(el); }));
    el.querySelectorAll('[data-open]').forEach((c) => (c.onclick = () => unit(el, ST.find((x) => x.id === +c.dataset.open))));
  }

  // ---------- one unit: the drawer ----------
  const patch = (t, id, body) => api(t + '?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(body) });
  function autoDesc(s) {   // a starting point for the long description from the inspection answers
    const rows = (((JOBS[s.id] || {}).data || {}).rows || []).filter((r) => r[2] != null && String(r[2]).trim() && !/^(n\/a|not available|skipped|none)$/i.test(String(r[2]).trim()) && !/inspector|inspection date|location|video|comments|reg match|tread/i.test(r[1]));
    return [titleOf(s) || TLAB[s.vehicle_type] || '', rows.slice(0, 30).map((r) => r[1] + ': ' + r[2]).join('. ')].filter(Boolean).join('. ') + '.';
  }
  async function unit(el, s) {
    if (!s) return; const T = X.tax, v = val(s), j = JOBS[s.id], P = jobPhotos(j);
    await sign(P.map((p) => p.path));
    const qs = QS.filter((q) => (q.lines || []).some((l) => +l.stock_id === s.id)), invs = INV.filter((i) => i.stock_id === s.id || qs.some((q) => q.id === i.quote_id));
    const fa = s.fa_id ? FAS.find((x) => x.id === s.fa_id) : null, rows = ((j && j.data && j.data.rows) || []).filter((r) => r[2] != null && String(r[2]).trim() !== '');
    document.querySelectorAll('.dh-dw,.dh-dbg').forEach((x) => x.remove());
    const bg = document.createElement('div'); bg.className = 'dh-dbg'; const dw = document.createElement('div'); dw.className = 'dh-dw'; document.body.append(bg, dw);
    const close = async (reload) => { dw.remove(); bg.remove(); if (reload) { await load(); await sign(ST.filter(HELD).map(cover)); hub(el); } };
    bg.onclick = () => close(dw._dirty);
    dw.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px"><div><div class="small" style="color:#F15C16;font-weight:700;text-transform:uppercase;letter-spacing:1px">${esc(T.label(s.category_id, s.subgroup_id) || TLAB[s.vehicle_type] || 'Sales stock')}</div><h2 style="margin:2px 0 0">${esc(idOf(s))}</h2><div class="muted">${esc(titleOf(s))}</div></div><button class="mini" id="du_x">✕ Close</button></div>
      <div class="dh-gal" style="margin-top:10px">${P.length ? `<img class="big" id="du_big" src="${esc(URLS[P[0].path] || '')}" alt=""><div class="dh-th">${P.map((p, i) => `<img src="${esc(URLS[p.path] || '')}" data-i="${i}" title="${esc(p.label)}" class="${i ? '' : 'on'}">`).join('')}</div>` : '<div class="big noimg">No photos yet – they come from the inspection</div>'}</div>
      <div class="dh-acts">
        <a class="mini pri2" href="#/p-quotes?stock=${s.id}">Quote this unit</a>
        <a class="mini" href="pack/#s=${s.id}" target="_blank" rel="noopener">Asset pack</a>
        <a class="mini" href="#/p-stock?open=${s.id}">Inspection, sales photos &amp; advert</a>
        ${qs.length ? `<a class="mini" href="#/p-quotes?q=${qs[0].id}">Invoice (from quote ${esc(qs[0].ref)})</a>` : ''}
        <span class="dh-more" style="margin-left:auto"><button class="mini" id="du_more">More ▾</button><div class="mn"><button data-m="dup">Duplicate this vehicle</button><button data-m="hire">Move to the hire fleet</button><button data-m="wo" style="color:#B91C1C">Scrap / write off…</button></div></span></div>
      <div class="dh-sec"><h4>Description</h4><div class="small muted" style="margin:4px 0">The full description used on quotes, invoices and the asset pack.</div>
        <textarea id="du_ld" rows="5" style="width:100%" placeholder="e.g. 2019 Whale 26t jetvac on a Scania P320 6x2 day cab. 4,500 L waste / 7,250 L clean water…">${esc(s.long_description || '')}</textarea>
        ${rows.length ? '<button class="mini" id="du_auto" style="margin-top:4px">Start from the inspection answers</button>' : ''} <span id="du_dm" class="small"></span></div>
      <div class="dh-sec"><h4>Details and prices</h4><div class="dh-facts" style="margin-top:6px">
        <label>Group › subgroup${T.pickHtml('du_cat', s.category_id, s.subgroup_id)}</label><label>Location${T.locHtml('du_loc', s.location_id)}</label>
        <label>Status<select id="du_st">${['awaiting_inspection', 'inspected', 'for_sale', 'reserved'].map((k) => `<option value="${k}" ${k === s.status ? 'selected' : ''}>${SL[k]}</option>`).join('')}</select></label>
        <label>New or used<select id="du_cond">${['Used', 'New'].map((c) => `<option ${(s.advert || {}).cond === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        <label>Asking price £ (ex VAT)<input id="du_ask" type="number" step="100" value="${s.asking_price ?? ''}"></label><label>Cost £<input id="du_cost" type="number" step="100" value="${s.cost ?? ''}"></label>
        <label>Bought as<select id="du_src"><option value="purchased" ${s.source !== 'ex_fleet' ? 'selected' : ''}>Bought for resale (sales stock)</option><option value="ex_fleet" ${s.source === 'ex_fleet' ? 'selected' : ''}>Ex-fleet (on the asset register)</option></select></label>
        ${s.source === 'ex_fleet' ? `<label>Asset register ref<input id="du_fa" list="du_fal" value="${esc(fa ? fa.ref : '')}"><datalist id="du_fal">${FAS.filter((a) => !a.disposed_date).map((a) => `<option value="${esc(a.ref)}">`).join('')}</datalist></label>` : '<span></span>'}
        <label>HP settlement £ <span class="muted">(blank = estimate)</span><input id="du_hp" type="number" step="100" value="${s.hp_settle_override ?? ''}" placeholder="${v.hpKnown ? Math.round(v.settle) : 'none'}"></label>
        <label>Enquiries<span><button class="mini" data-enq="-1">−</button> <b id="du_eq">${s.enquiries || 0}</b> <button class="mini" data-enq="1">+</button></span></label></div>
        <table class="dh-kv" style="margin-top:10px"><tr><td>${v.nbv != null ? 'Book value today' : 'Cost'}</td><td><b>${v.basis != null ? gbp(v.basis) : '–'}</b></td></tr><tr><td>Profit at asking price</td><td style="color:${v.profit == null ? 'inherit' : v.profit < 0 ? '#b3261e' : '#15803D'}"><b>${v.profit != null ? gbp(v.profit) : '–'}</b></td></tr>
          <tr><td>Cash released after HP</td><td><b>${v.cash != null ? gbp(v.cash) : '–'}</b></td></tr><tr><td>In stock</td><td>${v.days} days (since ${fd(s.created_at)})</td></tr>${s.stock_ref ? `<tr><td>Stock ref</td><td>${esc(s.stock_ref)}</td></tr>` : ''}${s.notes ? `<tr><td>Notes</td><td>${esc(s.notes)}</td></tr>` : ''}</table><span id="du_msg" class="small"></span></div>
      <div class="dh-sec"><h4>Quotes and invoices</h4><div style="margin-top:6px">${qs.length || invs.length ? `<table class="dh-kv">${qs.map((q) => `<tr><td><a href="#/p-quotes?q=${q.id}">Quote ${esc(q.ref)} v${q.version}</a></td><td>${esc(q.customer || '')} · ${esc(q.status)}${q.invoice_no ? ' · invoiced ' + esc(q.invoice_no) : ''}</td></tr>`).join('')}${invs.map((i) => `<tr><td><a href="#/p-invoices">${esc(i.kind)} invoice ${esc(i.number || 'draft')}</a></td><td>${gbp(i.total)} · ${esc(i.status === 'PAID' ? 'paid' : i.status === 'AUTHORISED' ? 'awaiting payment' : String(i.status || '').toLowerCase())}</td></tr>`).join('')}</table>` : '<span class="muted small">None yet – “Quote this unit” starts one; deposit and final invoices are raised from the accepted quote.</span>'}</div></div>
      <div class="dh-sec"><h4>Inspection</h4><div class="small muted" style="margin:4px 0">${j ? (j.status === 'reviewed' ? 'Reviewed ' + fd(j.reviewed_at) : j.status === 'submitted' ? 'Submitted ' + fd(j.submitted_at) + ' – waiting for review' : 'Link sent – not done yet') : 'No inspection yet'} · <a href="#/p-stock?open=${s.id}">open the full inspection</a></div>
        ${rows.length ? `<table class="dh-kv">${rows.slice(0, 40).map((r) => `<tr><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('')}</table>${rows.length > 40 ? `<div class="small muted">…and ${rows.length - 40} more</div>` : ''}` : ''}</div>`;
    const q = (x) => dw.querySelector(x), msg = (t, ok) => { q('#du_msg').innerHTML = `<span style="color:${ok ? '#15803D' : '#b3261e'}">${esc(t)}</span>`; };
    q('#du_x').onclick = () => close(dw._dirty);
    // links to other pages (quote, inspection, invoices…) must take the panel away with them
    dw.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', () => { dw.remove(); bg.remove(); }));
    dw.querySelectorAll('.dh-th img').forEach((t) => (t.onclick = () => { q('#du_big').src = t.src; dw.querySelectorAll('.dh-th img').forEach((x) => x.classList.toggle('on', x === t)); }));
    const save = async (body, input) => { try { await patch('stock', s.id, body); Object.assign(s, body); dw._dirty = true; if (input) input.style.background = '#ECFDF3'; } catch (e) { msg('Could not save: ' + e.message); } };
    q('#du_ld').onchange = (e) => save({ long_description: e.target.value.trim() || null }, e.target);
    if (q('#du_auto')) q('#du_auto').onclick = () => { if (q('#du_ld').value.trim() && !confirm('Replace the description with one built from the inspection answers?')) return; q('#du_ld').value = autoDesc(s); q('#du_ld').dispatchEvent(new Event('change')); };
    q('#du_cat').onchange = (e) => save(T.parse(e.target.value), e.target);
    q('#du_loc').onchange = (e) => save({ location_id: e.target.value ? +e.target.value : null }, e.target);
    q('#du_st').onchange = (e) => save({ status: e.target.value }, e.target);
    q('#du_cond').onchange = (e) => save({ advert: Object.assign({}, s.advert || {}, { cond: e.target.value }) }, e.target);
    q('#du_ask').onchange = (e) => save({ asking_price: e.target.value === '' ? null : +e.target.value }, e.target);
    q('#du_cost').onchange = (e) => save({ cost: e.target.value === '' ? null : +e.target.value }, e.target);
    q('#du_hp').onchange = (e) => save({ hp_settle_override: e.target.value === '' ? null : +e.target.value }, e.target);
    q('#du_src').onchange = async (e) => { const f = e.target.value === 'ex_fleet' ? FAS.find((a) => A.norm(a.ref) === A.norm(idOf(s))) : null; await save({ source: e.target.value, fa_id: e.target.value === 'ex_fleet' ? (f ? f.id : s.fa_id) : null }); await load(); unit(el, ST.find((x) => x.id === s.id)); };
    if (q('#du_fa')) q('#du_fa').onchange = (e) => { const f = FAS.find((a) => A.norm(a.ref) === A.norm(e.target.value)); if (e.target.value && !f) { msg(e.target.value + ' is not on the fixed asset register.'); return; } save({ fa_id: f ? f.id : null }, e.target); };
    dw.querySelectorAll('[data-enq]').forEach((b) => (b.onclick = async () => { const n = Math.max(0, (s.enquiries || 0) + +b.dataset.enq); await save({ enquiries: n }); q('#du_eq').textContent = n; }));
    const more = q('.dh-more'); q('#du_more').onclick = (e) => { e.stopPropagation(); more.classList.toggle('open'); }; dw.addEventListener('click', () => more.classList.remove('open'));
    dw.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => { const m = b.dataset.m; more.classList.remove('open');
      if (m === 'dup') { location.hash = '#/p-stock?dup=' + s.id; close(false); }
      if (m === 'hire') { if (confirm('Move ' + idOf(s) + ' to the hire fleet? It leaves dealership stock (add it to the fleet register if it is not there).')) save({ status: 'moved_to_hire' }).then(() => close(true)); }
      if (m === 'wo') writeOff(s, () => close(true)); }));
  }
  function writeOff(s, done) {
    const fa = s.fa_id ? FAS.find((x) => x.id === s.fa_id) : null; if (!X.dispose) return;
    const bg = X.dispose.dialog('Scrap / write off ' + esc(idOf(s)), `<div class="note">${s.source === 'ex_fleet' ? 'Ex-fleet unit' + (fa ? ' – the disposal is recorded on the fixed asset register (' + esc(fa.ref) + ') and it comes off the fleet register.' : ' – <b>not linked to the asset register yet</b>, so only the stock record changes.') : 'Bought for resale – only the stock record changes.'}</div>
      <label>Date</label><input id="wo_dt" type="date" value="${new Date().toISOString().slice(0, 10)}"><label>How</label><select id="wo_mt"><option>Scrapped</option><option>Written off</option><option>Stolen / insurance</option></select>
      <label>Scrap value / insurance received £ (ex VAT, if any)</label><input id="wo_pr" type="number" step="0.01" placeholder="0"><label>Reason</label><input id="wo_rs" placeholder="e.g. beyond economic repair">`, 'Record it', async () => {
      const q = (id) => bg.querySelector('#' + id).value.trim(), dt = q('wo_dt'), pr = q('wo_pr') === '' ? null : +q('wo_pr'), mt = q('wo_mt'); if (!dt) throw new Error('Choose a date');
      await patch('stock', s.id, { status: 'written_off', sold_at: dt, sale_price: pr, write_off_reason: (mt + (q('wo_rs') ? ' – ' + q('wo_rs') : '')) });
      if (fa && !fa.disposed_date) await X.dispose.record(fa, { date: dt, method: mt, proceeds: pr, notes: q('wo_rs') });
      if (pr) await X.dispose.addCf('asset_sales', dt.slice(0, 7), Math.round(pr * 1.2 * 100) / 100);
      done && done(); });
  }

  // =================== SALES OVERVIEW ===================
  X.routes['p-salesov'] = async function (el) {
    style(); el.innerHTML = X.head('Sales overview', '') + '<div class="empty">Loading…</div>';
    try { await load(); } catch (e) { el.innerHTML = X.head('Sales overview', '') + `<div class="card"><div class="hint">Could not load: ${esc(e.message)}</div></div>`; return; }
    overview(el);
  };
  function overview(el) {
    const T = X.tax, PV = X.pv, held = ST.filter(HELD).map((s) => Object.assign({ s }, val(s))), pr = held.filter((r) => r.ask != null), sum = (k, R) => R.reduce((t, r) => t + (r[k] || 0), 0);
    const fy0 = (() => { const d = new Date(); const y = d.getMonth() >= 4 ? d.getFullYear() : d.getFullYear() - 1; return y + '-05-01'; })();
    const soldFY = ST.filter((s) => s.status === 'sold' && (s.sold_at || '') >= fy0).sort((a, b) => String(b.sold_at).localeCompare(String(a.sold_at)));
    const owed = INV.filter((i) => i.status === 'AUTHORISED'), deps = INV.filter((i) => i.kind === 'deposit' && i.status === 'AUTHORISED');
    // opportunity: hire units not already in sales stock
    const inStock = new Set(ST.filter(HELD).map((s) => A.norm(s.reg)));
    let opp = A.rows.filter((r) => !inStock.has(A.norm(r.unit)) && r.nbv != null).map((r) => { const fa = A.faFor(A.norm(r.unit)), est = fa && fa.est_market_value != null ? +fa.est_market_value : null, v = est != null ? est : r.nbv;
      return Object.assign({}, r, { est, v, oProfit: v - r.nbv, oCash: v - r.settle, net: (r.pm || 0) - (r.crate || 0), faId: fa && fa.id }); });
    if (S.opp === 'idle') opp = opp.filter((r) => !r.onHire); else if (S.opp === 'low') opp = opp.filter((r) => !r.onHire || (r.fyUtil != null && r.fyUtil < 0.5));
    opp.sort((a, b) => (S.sort === 'cash' ? b.oCash - a.oCash : S.sort === 'profit' ? b.oProfit - a.oProfit : (a.fyUtil ?? 0) - (b.fyUtil ?? 0)));
    const card = (t, sub, body) => `<div class="card"><h3>${t}</h3>${sub ? `<div class="hint">${sub}</div>` : ''}${body}</div>`;
    el.innerHTML = X.head('Sales overview', 'Dealership stock, margins, sales this financial year and money owed. Values ex VAT.') +
      X.tiles([{ l: 'Units for sale', v: held.length, s: '<a href="#/p-sales">open dealership stock</a>' }, { l: 'Asking price total', v: gbp(sum('ask', pr)), s: 'book value / cost ' + gbp(sum('basis', pr)) },
        { l: 'Profit if all sell at asking', v: gbp(sum('profit', pr)), c: 'g' }, { l: 'Average days in stock', v: held.length ? Math.round(sum('days', held) / held.length) : '–', s: held.filter((r) => r.days > 90).length + ' over 90 days' },
        { l: 'Sold this financial year', v: soldFY.length, s: gbp(soldFY.reduce((t, s) => t + (+s.sale_price || 0), 0)) + ' sales' }, { l: 'Invoices awaiting payment', v: gbp(owed.reduce((t, i) => t + (+i.amount_due || 0), 0)), s: deps.length + ' deposit' + (deps.length === 1 ? '' : 's') + ' waiting', c: 'o' }]) +
      `<div class="pv-grid pv-g2">${card('Stock by status', '', '<div id="o1"></div>')}${card('Asking price against cost, by group', 'Blue = book value / cost, orange = asking price.', '<div id="o2"></div>')}</div>
      <div class="pv-grid pv-g2">${card('How long units have been in stock', '', '<div id="o3"></div>')}${card('Profit by unit', 'Asking price less book value / cost.', '<div id="o4"></div>')}</div>
      ${card('Sold this financial year', '', `<table><thead><tr><th>Unit</th><th>Buyer</th><th>Sold</th><th>Invoice</th><th class="n">Price</th></tr></thead><tbody>${soldFY.map((s) => `<tr><td><b>${esc(idOf(s))}</b> <span class="small muted">${esc(titleOf(s))}</span></td><td>${esc(s.buyer || '')}</td><td>${fd(s.sold_at)}</td><td>${esc(s.invoice_no || '')}</td><td class="n">${s.sale_price ? gbp(+s.sale_price) : '–'}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Nothing sold from stock yet this year.</td></tr>'}</tbody></table>`)}
      ${card('Opportunity: hire units worth more sold?', 'Hire fleet units not already in sales stock. Type an estimated sale value where you know the market (blank uses book value). <b>Cash released</b> = value less HP settlement. <b>Monthly effect</b> = HP no longer paid less contract income lost.',
        `<div class="form" style="max-width:600px;margin-bottom:8px"><div><label>Show</label><select id="op_f"><option value="idle" ${S.opp === 'idle' ? 'selected' : ''}>Off hire now</option><option value="low" ${S.opp === 'low' ? 'selected' : ''}>Off hire or under 50% utilised</option><option value="all" ${S.opp === 'all' ? 'selected' : ''}>All hire units</option></select></div>
        <div><label>Sort by</label><select id="op_s"><option value="cash" ${S.sort === 'cash' ? 'selected' : ''}>Cash released</option><option value="profit" ${S.sort === 'profit' ? 'selected' : ''}>Profit on sale</option><option value="util" ${S.sort === 'util' ? 'selected' : ''}>Lowest utilisation</option></select></div></div>
        <div class="box2"><table><thead><tr><th>Unit</th><th>Type</th><th>Now</th><th class="n">Utilisation</th><th class="n">Contract £/mo</th><th class="n">HP £/mo</th><th class="n">Book value</th><th class="n">Est. sale value</th><th class="n">Profit on sale</th><th class="n">Cash released</th><th class="n">Monthly effect</th><th></th></tr></thead><tbody>
        ${opp.slice(0, 150).map((r) => `<tr><td><b>${esc(r.unit)}</b></td><td class="small">${esc(r.type)}</td><td>${r.onHire ? 'On hire' : '<span style="color:#B8470F">Idle</span>'}</td><td class="n">${r.fyUtil != null ? Math.round(r.fyUtil * 100) + '%' : '–'}</td><td class="n">${r.crate ? gbp(r.crate) : '–'}</td><td class="n">${r.pm ? gbp(r.pm) : '–'}</td>
          <td class="n">${gbp(r.nbv)}</td><td class="n">${r.faId ? `<input data-est="${r.faId}" type="number" step="500" value="${r.est ?? ''}" placeholder="${Math.round(r.nbv)}" style="width:100px;text-align:right">` : '–'}</td>
          <td class="n" style="color:${r.oProfit < 0 ? '#b3261e' : '#1b7f4b'}">${gbp(r.oProfit)}</td><td class="n"><b>${gbp(r.oCash)}</b></td><td class="n" style="color:${r.net < 0 ? '#b3261e' : '#1b7f4b'}">${gbp(r.net)}</td>
          <td><button class="mini" data-tostock="${esc(r.unit)}">Add to sales stock</button></td></tr>`).join('') || '<tr><td colspan="12" class="empty">No units match.</td></tr>'}</tbody></table></div><span id="op_msg" class="small"></span>`)}`;
    if (PV) {
      const K = PV.K0, st = {}; held.forEach(({ s }) => { st[s.status] = (st[s.status] || 0) + 1; });
      PV.donut(el.querySelector('#o1'), Object.entries(st).map(([k, n]) => ({ l: (SL[k] || k) + ' (' + n + ')', v: n, c: SC[k] || K.mut })), { center: [String(held.length), 'units'] });
      const byG = {}; held.forEach((r) => { const k = (T.group(r.s.category_id) || {}).name || 'No group'; byG[k] = byG[k] || { c: 0, a: 0, n: 0 }; byG[k].c += r.basis || 0; byG[k].a += r.ask || 0; byG[k].n++; });
      PV.hbar(el.querySelector('#o2'), Object.entries(byG).map(([k, x]) => ({ l: k + ' (' + x.n + ')', v: x.c, v2: x.a })), { fmt: PV.kf, left: 220, pair: 1 });
      const bk = [['0–30 days', (r) => r.days <= 30], ['31–60', (r) => r.days > 30 && r.days <= 60], ['61–90', (r) => r.days > 60 && r.days <= 90], ['Over 90', (r) => r.days > 90]];
      PV.barChart(el.querySelector('#o3'), { labels: bk.map((b) => b[0]), h: 220, series: [{ color: K.blue, vals: bk.map(([, f]) => held.filter(f).length), cf: (i) => (i === 3 ? K.bad : i === 2 ? K.amber : K.blue) }], fmt: (n) => String(Math.round(n)), tip: (i) => `<b>${bk[i][0]}</b><br>${held.filter(bk[i][1]).map((r) => esc(idOf(r.s))).join(', ') || 'none'}` });
      const mr = held.filter((r) => r.profit != null).sort((a, b) => b.profit - a.profit);
      if (mr.length) PV.hbar(el.querySelector('#o4'), mr.slice(0, 14).map((r) => ({ l: idOf(r.s), v: r.profit, c: r.profit >= 0 ? K.good : K.bad, tip: `<b>${esc(idOf(r.s))}</b><br>Asking ${gbp(r.ask)}<br>Book value / cost ${gbp(r.basis)}` })), { fmt: PV.kf, left: 140 }); else el.querySelector('#o4').innerHTML = '<div class="hint">Add asking prices to see profit.</div>';
    }
    const say = (t, ok) => { const m = el.querySelector('#op_msg'); if (m) m.innerHTML = `<span style="color:${ok ? '#1b7f4b' : '#b3261e'}">${esc(t)}</span>`; };
    const redraw = async () => { await load(); overview(el); };
    el.querySelector('#op_f').onchange = (e) => { S.opp = e.target.value; overview(el); };
    el.querySelector('#op_s').onchange = (e) => { S.sort = e.target.value; overview(el); };
    el.querySelectorAll('[data-est]').forEach((i) => (i.onchange = async () => { try { await patch('fa_assets', i.dataset.est, { est_market_value: i.value === '' ? null : +i.value }); await redraw(); } catch (e) { say('Could not save: ' + e.message); } }));
    el.querySelectorAll('[data-tostock]').forEach((b) => (b.onclick = async () => {
      const r = opp.find((x) => x.unit === b.dataset.tostock); if (!r || !confirm('Add ' + r.unit + ' to sales stock at ' + gbp(r.v) + '? It will need an inspection before it can be advertised.')) return;
      const u = X.fleetReg && X.fleetReg.units ? (X.fleetReg.units() || []).find((x) => A.norm(x.unit) === A.norm(r.unit)) : null;
      try { await api('stock', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ reg: r.unit, source: 'ex_fleet', fa_id: r.faId || null, vehicle_type: (u && u.category_id && X.tax && X.tax.qset(u.category_id)) || stockType(r.type), status: 'awaiting_inspection', cost: Math.round(r.nbv), asking_price: r.est != null ? r.est : null, notes: 'Added from Sales opportunity', advert: { avail: 'sale', cond: 'Used' }, category_id: u ? u.category_id : null, subgroup_id: u ? u.subgroup_id : null, location_id: u ? u.location_id : null, long_description: u ? u.long_description : null }) });
        await redraw(); say(r.unit + ' added to sales stock ✓ – create its inspection link in Inspections', 1); } catch (e) { say('Could not add: ' + e.message); } }));
  }
})();
