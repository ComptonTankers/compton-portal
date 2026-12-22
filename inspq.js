/* INSPECTION QUESTIONS – edit the photos and questions the inspection app asks, per vehicle type.
   Stored in the inspection_templates table; the inspection app reads them when a job link is opened.
   Every save keeps the previous version in inspection_template_history so it can be restored. */
(function () {
  const X = window.CT; if (!X || !X.routes) return;
  const { api, esc } = X;
  const TYPES = { rigid_combi: 'Rigid – combination tanker (jetvac)', rigid_waste: 'Rigid – waste tanker', rigid_fuel: 'Rigid – fuel tanker', tractor_unit: 'Tractor unit', artic_petroleum: 'Artic – petroleum tanker', artic_bitumen: 'Artic – bitumen tanker', artic_water: 'Artic – clean water tanker', artic_waste: 'Artic – waste tanker' , rigid_adr_waste: 'Rigid – ADR waste tanker', artic_adr_waste: 'Artic – ADR waste tanker', rigid_recycler: 'Rigid – recycler (jetvac)', general: 'General – plant & specials' };
  const ATYPES = [['text', 'Short text'], ['textarea', 'Long text'], ['number', 'Number'], ['select', 'Drop-down list'], ['yesno', 'Yes / No'], ['rating', 'Rating 1–5'], ['date', 'Date']];
  const SPECIALS = { tread: 'Tyre tread depths screen', compartments: 'Compartments and sizes screen' };
  const KEEP = new Set(['front_driver', 'front_pass', 'rear_pass', 'rear_driver', 'side_driver', 'side_pass', 'square_rear', 'square_front']);
  const slug = (s) => (String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) || 'q') + '_' + Math.random().toString(36).slice(2, 6);
  const mv = (arr, i, d) => { const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; };
  const b64e = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  let cur = null, dirty = false, typeSel = 'rigid_combi';

  X.routes['p-inspq'] = async function (el) {
    el.innerHTML = X.head('Inspection questions', 'The photos and questions the inspection app asks, for each vehicle type') + '<div class="empty">Loading…</div>';
    let list = [];
    try { if (X.tax) await X.tax.load(); list = await api('inspection_templates?select=vehicle_type,label,version,updated_at,updated_by&order=vehicle_type'); } catch (e) { el.innerHTML = X.head('Inspection questions', '') + `<div class="card"><div class="hint">Could not load the question sets: ${esc(e.message)}</div></div>`; return; }
    const have = new Set(list.map((t) => t.vehicle_type));
    el.innerHTML = X.head('Inspection questions', 'The photos and questions the inspection app asks, for each vehicle type') +
      `<div class="card"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><b>Question set</b> <select id="iq_type" style="padding:6px">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}" ${k === typeSel ? 'selected' : ''}>${esc(v)}${have.has(k) ? '' : ' (not set up)'}</option>`).join('')}</select>
        <span id="iq_meta" class="small muted"></span></div><div id="iq_used" class="small" style="margin-top:6px"></div>
        <div class="hint" style="margin-top:8px">Changes apply to inspection links opened <b>after</b> you save – including links already sent that haven't been started. Inspections already sent to the office keep the questions they were done with.</div></div>
      <div id="iq_body"></div>`;
    const typeEl = el.querySelector('#iq_type');
    typeEl.onchange = () => { if (dirty && !confirm('You have unsaved changes. Discard them?')) { typeEl.value = typeSel; return; } typeSel = typeEl.value; load(); };
    // groups are the vehicle type everywhere: show which groups use this question set, and let a group be moved to another set
    const QOPTS = Object.assign({}, TYPES, (X.tax && X.tax.QSET_NAME) ? Object.fromEntries(Object.entries(X.tax.QSET_NAME).filter(([k]) => !TYPES[k]).map(([k, v]) => [k, v + ' (being written – uses the nearest set for now)'])) : {});
    const usedBy = () => { const u = el.querySelector('#iq_used'); if (!u || !X.tax) return; const gs = X.tax.groups().filter((g) => g.question_set === typeSel || (X.tax.qset(g.id) === typeSel && g.question_set !== typeSel));
      u.innerHTML = gs.length ? 'Used by: ' + gs.map((g) => '<b>' + esc(g.name) + '</b>' + (g.question_set !== typeSel ? ' <span class="muted">(until ' + esc((X.tax.QSET_NAME || {})[g.question_set] || g.question_set) + ' is written)</span>' : '')).join(' · ') : '<span class="muted">No group uses this question set.</span>'; };
    if (X.tax) { const gc = document.createElement('div'); gc.className = 'card'; el.appendChild(gc);
      const drawG = () => { gc.innerHTML = `<details><summary><b>Groups and their questions</b> <span class="small muted">– every group (the vehicle type used across the portal) and the question set it uses</span>${(() => { const n = X.tax.groups().filter((g) => g.active !== false && !g.qset_checked).length; return n ? ` <span style="background:#FEF3C7;color:#92400E;border-radius:9px;padding:1px 8px;font-size:12px;font-weight:600">⚠ ${n} to check</span>` : ' <span style="color:#15803D;font-size:12px;font-weight:600">✓ all checked</span>'; })()}</summary>
        <div class="small muted" style="margin-top:6px">Each group's questions are what its units' spec, inspections, hire quotes and agreements use. Tick <b>Checked</b> once you're happy the set is right for that group. ⚠ marks the ones still to check, and groups borrowing another type's set.</div>
        <table class="pv-tbl" style="margin-top:8px;width:100%"><thead><tr><th>Division</th><th>Group</th><th>Question set</th><th>Checked</th></tr></thead><tbody>${X.tax.groups().filter((g) => g.active !== false).map((g) => `<tr><td class="small">${esc(g.division || '')}</td><td>${esc(g.name)}</td><td><select data-gq="${g.id}" style="padding:4px"><option value="">– none –</option>${Object.entries(QOPTS).map(([k, v]) => `<option value="${k}" ${g.question_set === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>${X.tax.borrowed(g) ? ' <span class="small" style="color:#92400E" title="This group uses another type\'s questions">borrowed</span>' : ''}</td>
          <td style="white-space:nowrap"><label class="small" style="display:inline-flex;gap:4px;align-items:center"><input type="checkbox" data-gck="${g.id}" ${g.qset_checked ? 'checked' : ''} style="width:auto"> ${g.qset_checked ? '<span style="color:#15803D">✓</span>' : '<span style="color:#92400E">⚠ to check</span>'}</label></td></tr>`).join('')}</tbody></table><span id="iq_gm" class="small muted"></span></details>`;
        gc.querySelectorAll('[data-gq]').forEach((sel) => (sel.onchange = async () => { const m = gc.querySelector('#iq_gm'); try { await api('asset_categories?id=eq.' + sel.dataset.gq, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ question_set: sel.value || null, qset_checked: false }) }); const g = X.tax.group(+sel.dataset.gq); if (g) { g.question_set = sel.value || null; g.qset_checked = false; } m.textContent = 'Saved – tick Checked once you are happy with it.'; usedBy(); drawG(); } catch (e) { m.textContent = 'Could not save: ' + e.message; } }));
        gc.querySelectorAll('[data-gck]').forEach((cb) => (cb.onchange = async () => { try { await api('asset_categories?id=eq.' + cb.dataset.gck, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ qset_checked: cb.checked }) }); const g = X.tax.group(+cb.dataset.gck); if (g) g.qset_checked = cb.checked; drawG(); const d = gc.querySelector('details'); if (d) d.open = true; } catch (e) { const m = gc.querySelector('#iq_gm'); if (m) m.textContent = 'Could not save: ' + e.message; } })); };
      drawG(); }
    async function load() {
      dirty = false; usedBy(); const body = el.querySelector('#iq_body'); body.innerHTML = '<div class="empty">Loading…</div>';
      const r = await api('inspection_templates?select=*&vehicle_type=eq.' + typeSel);
      if (!r.length) { el.querySelector('#iq_meta').textContent = '';
        body.innerHTML = '<div class="card"><div class="hint">This vehicle type is still using the inspection app\'s original questions. Press the button to copy them here so you can change them – nothing changes for the inspector until you edit and save.</div><button class="mini pri2" id="iq_setup" style="margin-top:8px">Set up this vehicle type for editing</button> <span id="iq_sm" class="small"></span></div>';
        body.querySelector('#iq_setup').onclick = async () => { const sm = body.querySelector('#iq_sm'); try { sm.textContent = 'Setting up…';
            const all = await (await fetch('assets/inspection-builtin.json', { cache: 'no-store' })).json(); const t = all.find((x) => x.vehicle_type === typeSel); if (!t) throw new Error('no original questions found for this type');
            const s = await X.session(); await api('inspection_templates', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ vehicle_type: t.vehicle_type, label: t.label, cat: t.cat, body: t.body, def: t.def, updated_by: (s && s.user && s.user.email) || null }) });
            const o = typeEl.querySelector('option[value="' + typeSel + '"]'); if (o) o.textContent = TYPES[typeSel]; await load(); } catch (e) { sm.innerHTML = '<span style="color:#b3261e">' + esc(e.message) + '</span>'; } };
        return; }
      cur = r[0]; cur.def.photos = cur.def.photos || []; cur.def.fields = cur.def.fields || []; cur.def.groups = cur.def.groups || []; cur.def.photoSections = cur.def.photoSections || []; cur.def.officeGroups = cur.def.officeGroups || [];
      el.querySelector('#iq_meta').textContent = `Version ${cur.version} · saved ${new Date(cur.updated_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}${cur.updated_by ? ' by ' + cur.updated_by : ''}`;
      draw();
    }
    function draw() {
      const d = cur.def, body = el.querySelector('#iq_body');
      const offQ = (f) => f.office || d.officeGroups.includes(f.group);
      const nP = d.photos.reduce((n, p) => n + (p.count || 1), 0), nQ = d.fields.filter((f) => !f.special && !offQ(f)).length, nO = d.fields.filter((f) => !f.special && offQ(f)).length;
      body.innerHTML = `
      <div class="card" style="position:sticky;top:0;z-index:3;display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <button class="mini pri2" id="iq_save">Save changes</button><button class="mini" id="iq_undo">Discard changes</button><button class="mini" id="iq_try">Try it as the inspector</button><button class="mini" id="iq_hist">Earlier versions</button>
        <span class="small muted"><b>${nP}</b> photos + video · <b>${nQ}</b> questions for the inspector · <b>${nO}</b> for the office</span><span id="iq_msg" class="small" style="margin-left:auto">${dirty ? '<span style="color:#b3261e">Unsaved changes</span>' : ''}</span></div>
      <div id="iq_histbox"></div>
      <div class="card"><h3 style="margin-top:0">Photos</h3><div class="hint">Shown to the inspector in this order, section by section. The walkaround video comes after the "Walkaround photos" section.</div>
        ${d.photoSections.map((sec, si) => `<div style="margin-top:14px;border-top:2px solid #e3e7ee;padding-top:8px"><div style="display:flex;gap:6px;align-items:center"><b style="font-size:15px">${esc(sec)}</b>
          <button class="mini" data-ps="${si}" data-a="up">▲</button><button class="mini" data-ps="${si}" data-a="dn">▼</button><button class="mini" data-ps="${si}" data-a="ren">Rename</button><button class="mini" data-ps="${si}" data-a="del">Delete section</button></div>
          <table class="pv-tbl" style="margin-top:6px;width:100%"><thead><tr><th style="width:24%">Photo</th><th>Instruction to the inspector</th><th style="width:70px">Shots</th><th style="width:70px" title="Skipped when the inspector picks New">Not if new</th><th style="width:150px"></th></tr></thead><tbody>
          ${d.photos.map((p, i) => [p, i]).filter(([p]) => p.section === sec).map(([p, i]) => `<tr>
            <td><input data-p="${i}" data-k="label" value="${esc(p.label)}" style="width:100%;padding:5px"></td>
            <td><textarea data-p="${i}" data-k="tip" rows="2" style="width:100%;padding:5px;font:inherit;font-size:13px">${esc(p.tip || '')}</textarea>
              ${(p.count || 1) > 1 ? `<div class="small muted" style="margin-top:4px">Name of each shot (one per line):</div><textarea data-p="${i}" data-k="subs" rows="${p.count}" style="width:100%;padding:5px;font:inherit;font-size:13px">${esc((p.subs || []).join('\n'))}</textarea>` : ''}</td>
            <td><input data-p="${i}" data-k="count" type="number" min="1" max="6" value="${p.count || 1}" style="width:56px;padding:5px"></td>
            <td style="text-align:center"><input type="checkbox" data-p="${i}" data-k="notNew" ${p.notNew ? 'checked' : ''}></td>
            <td style="white-space:nowrap"><button class="mini" data-pi="${i}" data-a="up">▲</button><button class="mini" data-pi="${i}" data-a="dn">▼</button>
              <select data-pi="${i}" data-a="sec" class="mini" title="Move to section">${d.photoSections.map((s) => `<option ${s === sec ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
              <button class="mini" data-pi="${i}" data-a="del" title="Remove">✕</button></td></tr>`).join('')}
          </tbody></table><button class="mini" data-ps="${si}" data-a="add" style="margin-top:6px">+ Add photo to ${esc(sec)}</button></div>`).join('')}
        <button class="mini" id="iq_addsec" style="margin-top:12px">+ Add photo section</button></div>

      <div class="card"><h3 style="margin-top:0">Questions</h3><div class="hint">Each section is one or two screens on the phone. Tick <b>Optional</b> if the inspector can leave it blank (otherwise they must answer or tick "Not available"). Tick <b>For sale</b> if it must be answered before the vehicle can be approved for sale. Tick <b>Not if new</b> to skip a photo or question when the inspector picks New as the condition (they choose it on the first screen). Questions <b>answered by the office</b> don't appear on the inspector's phone – they show on the vehicle's report in Stock &amp; inspections for the office to fill in with Edit report.</div>
        ${d.groups.map((g, gi) => `<div style="margin-top:14px;border-top:2px solid #e3e7ee;padding-top:8px"><div style="display:flex;gap:6px;align-items:center"><b style="font-size:15px">${esc(g)}</b>
          <button class="mini" data-gs="${gi}" data-a="up">▲</button><button class="mini" data-gs="${gi}" data-a="dn">▼</button><button class="mini" data-gs="${gi}" data-a="ren">Rename</button><button class="mini" data-gs="${gi}" data-a="del">Delete section</button>
          <label class="small" style="margin-left:10px">Whole section answered by <select data-gs="${gi}" data-a="who" style="padding:4px;${d.officeGroups.includes(g) ? 'background:#fbf0d9' : ''}"><option value="">Inspector</option><option value="1" ${d.officeGroups.includes(g) ? 'selected' : ''}>Office – hidden from the inspection link</option></select></label></div>
          ${d.officeGroups.includes(g) ? '<div class="hint" style="background:#fbf0d9;padding:6px 8px;border-radius:6px;margin-top:6px">This section is <b>not on the inspection link</b>. The office fills it in on the vehicle\'s report in Stock &amp; inspections (Edit report).</div>' : ''}
          <table class="pv-tbl" style="margin-top:6px;width:100%;${d.officeGroups.includes(g) ? 'opacity:.85' : ''}"><thead><tr><th style="width:26%">Question</th><th style="width:15%">Answer type</th><th>Choices / unit / help text</th><th style="width:105px">Answered by</th><th style="width:62px">Optional</th><th style="width:62px" title="Skipped when the inspector picks New">Not if new</th><th style="width:62px">For sale</th><th style="width:150px"></th></tr></thead><tbody>
          ${d.fields.map((f, i) => [f, i]).filter(([f]) => f.group === g).map(([f, i]) => f.special ? `<tr style="background:#f6f8fc"><td><b>${esc(SPECIALS[f.special] || f.special)}</b></td><td colspan="2" class="small muted">${f.special === 'tread' ? `<label><input type="checkbox" data-q="${i}" data-k="mode" ${f.mode === 'axle' ? 'checked' : ''}> One reading per axle (lowest), instead of each side</label>` : 'Number of compartments and the size of each (litres)'}</td><td class="small muted">Inspector</td><td></td><td style="text-align:center"><input type="checkbox" data-q="${i}" data-k="notNew" ${f.notNew ? 'checked' : ''}></td><td>${f.special === 'compartments' ? `<input type="checkbox" data-q="${i}" data-k="sale" ${f.sale ? 'checked' : ''}>` : ''}</td>
            <td style="white-space:nowrap"><button class="mini" data-qi="${i}" data-a="up">▲</button><button class="mini" data-qi="${i}" data-a="dn">▼</button>${grpSel(i, g)}<button class="mini" data-qi="${i}" data-a="del">✕</button></td></tr>` : `<tr>
            <td><input data-q="${i}" data-k="label" value="${esc(f.label)}" style="width:100%;padding:5px"></td>
            <td><select data-q="${i}" data-k="type" style="width:100%;padding:5px">${ATYPES.map(([k, v]) => `<option value="${k}" ${k === f.type ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
            <td>${f.type === 'select' ? `<input data-q="${i}" data-k="options" value="${esc((f.options || []).join(', '))}" placeholder="Choices, separated by commas" style="width:100%;padding:5px">` : ''}
              ${f.type === 'number' ? `<input data-q="${i}" data-k="unitx" value="${esc(f.units ? f.units.join(', ') : (f.unit || ''))}" placeholder="Unit, e.g. kg – or a choice: litres, gallons" style="width:100%;padding:5px">` : ''}
              <input data-q="${i}" data-k="hint" value="${esc(f.hint || f.ph || '')}" placeholder="Help text / example (optional)" style="width:100%;padding:5px;margin-top:3px;font-size:12px"></td>
            <td>${d.officeGroups.includes(g) ? '<span class="small muted">Office (section)</span>' : `<select data-q="${i}" data-k="office" style="width:100%;padding:5px;${f.office ? 'background:#fbf0d9' : ''}"><option value="">Inspector</option><option value="1" ${f.office ? 'selected' : ''}>Office</option></select>`}</td>
            <td style="text-align:center">${offQ(f) ? '' : `<input type="checkbox" data-q="${i}" data-k="optional" ${f.optional ? 'checked' : ''}>`}</td>
            <td style="text-align:center">${offQ(f) || f.id === 'condition' ? '' : `<input type="checkbox" data-q="${i}" data-k="notNew" ${f.notNew ? 'checked' : ''}>`}</td>
            <td style="text-align:center"><input type="checkbox" data-q="${i}" data-k="sale" ${f.sale ? 'checked' : ''}></td>
            <td style="white-space:nowrap"><button class="mini" data-qi="${i}" data-a="up">▲</button><button class="mini" data-qi="${i}" data-a="dn">▼</button>${grpSel(i, g)}<button class="mini" data-qi="${i}" data-a="del" title="Remove">✕</button></td></tr>`).join('')}
          </tbody></table><button class="mini" data-gs="${gi}" data-a="add" style="margin-top:6px">+ Add question to ${esc(g)}</button>
          ${Object.keys(SPECIALS).filter((k) => !d.fields.some((f) => f.special === k)).map((k) => ` <button class="mini" data-gs="${gi}" data-a="sp" data-sp="${k}">+ ${esc(SPECIALS[k])}</button>`).join('')}</div>`).join('')}
        <button class="mini" id="iq_addgrp" style="margin-top:12px">+ Add question section</button></div>`;
      wire(body);
    }
    const grpSel = (i, g) => `<select data-qi="${i}" data-a="grp" class="mini" title="Move to section">${cur.def.groups.map((x) => `<option ${x === g ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
    const touch = () => { dirty = true; const m = el.querySelector('#iq_msg'); if (m) m.innerHTML = '<span style="color:#b3261e">Unsaved changes</span>'; };
    function wire(body) {
      const d = cur.def, q = (s) => body.querySelector(s);
      body.querySelectorAll('[data-p]').forEach((inp) => inp.onchange = () => { const p = d.photos[+inp.dataset.p], k = inp.dataset.k;
        if (k === 'count') { const n = Math.max(1, Math.min(6, parseInt(inp.value) || 1)); if (n > 1) { p.count = n; p.subs = Array.from({ length: n }, (_, i) => (p.subs || [])[i] || 'Shot ' + (i + 1)); } else { delete p.count; delete p.subs; } touch(); draw(); return; }
        if (k === 'notNew') { if (inp.checked) p.notNew = true; else delete p.notNew; touch(); return; }
        if (k === 'subs') p.subs = inp.value.split('\n'); else p[k] = inp.value; touch(); });
      body.querySelectorAll('[data-pi]').forEach((b) => (b.tagName === 'SELECT' ? b.onchange = act : b.onclick = act));
      function act(e) { const b = e.target, i = +b.dataset.pi, a = b.dataset.a, p = d.photos[i];
        if (a === 'up' || a === 'dn') { const same = d.photos.map((x, k) => [x, k]).filter(([x]) => x.section === p.section).map(([, k]) => k); const pos = same.indexOf(i), to = same[pos + (a === 'up' ? -1 : 1)]; if (to == null) return; [d.photos[i], d.photos[to]] = [d.photos[to], d.photos[i]]; }
        if (a === 'sec') { p.section = b.value; d.photos.splice(i, 1); d.photos.push(p); }
        if (a === 'del') { if (KEEP.has(p.id) && !confirm('This is one of the main walkaround shots used for adverts and sales photos. Remove it anyway?')) return; if (!confirm('Remove the photo “' + p.label + '”?')) return; d.photos.splice(i, 1); }
        touch(); draw(); }
      body.querySelectorAll('[data-ps]').forEach((b) => b.onclick = () => { const si = +b.dataset.ps, a = b.dataset.a, sec = d.photoSections[si];
        if (a === 'up' || a === 'dn') mv(d.photoSections, si, a === 'up' ? -1 : 1);
        if (a === 'ren') { const n = (prompt('New name for this photo section', sec) || '').trim(); if (!n || d.photoSections.includes(n)) return; d.photoSections[si] = n; d.photos.forEach((p) => { if (p.section === sec) p.section = n; }); }
        if (a === 'del') { const n = d.photos.filter((p) => p.section === sec).reduce((t, p) => t + (p.count || 1), 0); if (!confirm('Delete the section “' + sec + '”' + (n ? ' and its ' + n + ' photo' + (n > 1 ? 's' : '') : '') + '?')) return; d.photos = d.photos.filter((p) => p.section !== sec); d.photoSections.splice(si, 1); }
        if (a === 'add') { const l = (prompt('Name of the new photo', '') || '').trim(); if (!l) return; d.photos.push({ id: slug(l), label: l, section: sec, tip: '' }); }
        touch(); draw(); });
      q('#iq_addsec').onclick = () => { const n = (prompt('Name of the new photo section', '') || '').trim(); if (!n || d.photoSections.includes(n)) return; d.photoSections.push(n); touch(); draw(); };
      body.querySelectorAll('[data-q]').forEach((inp) => inp.onchange = () => { const f = d.fields[+inp.dataset.q], k = inp.dataset.k;
        if (k === 'optional' || k === 'sale') { if (inp.checked) f[k] = k === 'optional' ? 1 : true; else delete f[k]; touch(); return; }
        if (k === 'office') { if (inp.value) f.office = true; else delete f.office; touch(); draw(); return; }
        if (k === 'notNew') { if (inp.checked) f.notNew = true; else delete f.notNew; touch(); return; }
        if (k === 'mode') { if (inp.checked) f.mode = 'axle'; else delete f.mode; touch(); return; }
        if (k === 'type') { f.type = inp.value; if (f.type !== 'select') delete f.options; if (f.type !== 'number') { delete f.unit; delete f.units; } touch(); draw(); return; }
        if (k === 'options') { f.options = inp.value.split(',').map((x) => x.trim()).filter(Boolean); touch(); return; }
        if (k === 'unitx') { const u = inp.value.split(',').map((x) => x.trim()).filter(Boolean); delete f.unit; delete f.units; if (u.length > 1) f.units = u; else if (u.length) f.unit = u[0]; touch(); return; }
        if (k === 'hint') { delete f.ph; if (inp.value.trim()) f.hint = inp.value.trim(); else delete f.hint; touch(); return; }
        f[k] = inp.value; touch(); });
      body.querySelectorAll('[data-qi]').forEach((b) => (b.tagName === 'SELECT' ? b.onchange = qact : b.onclick = qact));
      function qact(e) { const b = e.target, i = +b.dataset.qi, a = b.dataset.a, f = d.fields[i];
        if (a === 'up' || a === 'dn') { const same = d.fields.map((x, k) => [x, k]).filter(([x]) => x.group === f.group).map(([, k]) => k); const pos = same.indexOf(i), to = same[pos + (a === 'up' ? -1 : 1)]; if (to == null) return; [d.fields[i], d.fields[to]] = [d.fields[to], d.fields[i]]; }
        if (a === 'grp') { f.group = b.value; d.fields.splice(i, 1); d.fields.push(f); }
        if (a === 'del') { if (!confirm('Remove “' + (f.label || SPECIALS[f.special]) + '”?')) return; d.fields.splice(i, 1); }
        touch(); draw(); }
      body.querySelectorAll('select[data-gs]').forEach((b) => b.onchange = () => { const g = d.groups[+b.dataset.gs]; d.officeGroups = d.officeGroups.filter((x) => x !== g); if (b.value) d.officeGroups.push(g); touch(); draw(); });
      body.querySelectorAll('button[data-gs]').forEach((b) => b.onclick = () => { const gi = +b.dataset.gs, a = b.dataset.a, g = d.groups[gi];
        if (a === 'up' || a === 'dn') mv(d.groups, gi, a === 'up' ? -1 : 1);
        if (a === 'ren') { const n = (prompt('New name for this question section', g) || '').trim(); if (!n || d.groups.includes(n)) return; d.groups[gi] = n; d.officeGroups = d.officeGroups.map((x) => (x === g ? n : x)); d.fields.forEach((f) => { if (f.group === g) f.group = n; }); }
        if (a === 'del') { const n = d.fields.filter((f) => f.group === g).length; if (!confirm('Delete the section “' + g + '”' + (n ? ' and its ' + n + ' question' + (n > 1 ? 's' : '') : '') + '?')) return; d.fields = d.fields.filter((f) => f.group !== g); d.officeGroups = d.officeGroups.filter((x) => x !== g); d.groups.splice(gi, 1); }
        if (a === 'add') { const l = (prompt('The new question, as the inspector will see it', '') || '').trim(); if (!l) return; d.fields.push({ id: slug(l), label: l, group: g, type: 'text' }); }
        if (a === 'sp') { const sp = b.dataset.sp; d.fields.push(sp === 'tread' ? { id: 'tread', label: 'Tyre tread depths', group: g, special: 'tread', mode: 'axle' } : { id: 'compartments', label: 'Compartments and sizes', group: g, special: 'compartments' }); }
        touch(); draw(); });
      q('#iq_addgrp').onclick = () => { const n = (prompt('Name of the new question section', '') || '').trim(); if (!n || d.groups.includes(n)) return; d.groups.push(n); touch(); draw(); };
      q('#iq_undo').onclick = () => { if (!dirty || confirm('Discard your changes?')) load(); };
      q('#iq_try').onclick = () => { if (dirty) { alert('Save first – the inspection app uses the saved version.'); return; } const j = { v: 1, id: 'TRY' + Date.now().toString(36).toUpperCase(), type: cur.vehicle_type, reg: 'TEST', stock: '', inspector: '', where: '', notes: 'Practice run – nothing is sent to the office.', created: new Date().toISOString().slice(0, 10) };
        window.open(location.origin + location.pathname.replace(/[^/]*$/, '') + 'inspect/#j=' + b64e(j), '_blank'); };
      q('#iq_save').onclick = async () => { const m = q('#iq_msg');
        const bad = d.fields.filter((f) => !f.special && (!String(f.label || '').trim() || (f.type === 'select' && !(f.options || []).length)));
        if (bad.length) { m.innerHTML = '<span style="color:#b3261e">Every question needs wording, and every drop-down needs at least one choice: ' + esc(bad.map((f) => f.label || '(blank)').join(', ')) + '</span>'; return; }
        d.groups = d.groups.filter((g) => d.fields.some((f) => f.group === g)); d.officeGroups = d.officeGroups.filter((g) => d.groups.includes(g)); d.photoSections = d.photoSections.filter((s) => d.photos.some((p) => p.section === s));
        try { m.textContent = 'Saving…'; const s = await X.session(); const who = (s && s.user && (s.user.user_metadata?.name || s.user.email)) || null;
          const done = await api('inspection_templates?vehicle_type=eq.' + cur.vehicle_type + '&version=eq.' + cur.version, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ def: d, updated_by: who }) });
          if (!done || !done.length) { m.innerHTML = '<span style="color:#b3261e">Not saved – someone else changed this question set after you opened it. Press <b>Discard changes</b> to load the latest version, then make your change again.</span>'; return; }
          await load(); el.querySelector('#iq_msg').innerHTML = '<span style="color:#1b7f4b">Saved ✓ – new inspection links use this now</span>';
        } catch (e) { m.innerHTML = '<span style="color:#b3261e">Could not save: ' + esc(e.message) + '</span>'; } };
      q('#iq_hist').onclick = async () => { const box = q('#iq_histbox'); if (box.innerHTML) { box.innerHTML = ''; return; }
        const h = await api('inspection_template_history?select=id,version,saved_at,saved_by&vehicle_type=eq.' + cur.vehicle_type + '&order=version.desc&limit=20');
        box.innerHTML = `<div class="card"><b>Earlier versions</b>${h.length ? `<ul style="margin:6px 0 0 18px">${h.map((x) => `<li>Version ${x.version} – ${new Date(x.saved_at).toLocaleString('en-GB')}${x.saved_by ? ' by ' + esc(x.saved_by) : ''} <a href="#" data-rs="${x.id}">Load this version</a></li>`).join('')}</ul><div class="hint">Loading a version puts it on screen; press Save to make it live again.</div>` : '<div class="hint">No earlier versions yet.</div>'}</div>`;
        box.querySelectorAll('[data-rs]').forEach((a) => a.onclick = async (e) => { e.preventDefault(); const r = await api('inspection_template_history?select=def&id=eq.' + a.dataset.rs); if (r[0]) { cur.def = r[0].def; dirty = true; draw(); } }); };
    }
    load();
  };
})();
