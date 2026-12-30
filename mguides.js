/* MAINTENANCE GUIDES – what customers see on each unit's maintenance guide link (daily checks, guidance, due dates, report a defect).
   A unit's guide = the general guide + every guide for its group + any kit guide whose words appear in its spec. Also lists defects customers report. */
(function () {
  const X = window.CT; if (!X || !X.routes) return;
  const { api, esc } = X;
  const $ = (id) => document.getElementById(id);
  let G = [], CATS = [], TAB = 'guides', EL = null;
  const base = () => location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '');
  const lines = (t) => String(t || '').split('\n').map((x) => x.trim()).filter(Boolean);
  const me = async () => { try { const s = await X.session(); const r = await api('staff?select=name&user_id=eq.' + s.user.id); return (r[0] && r[0].name) || s.user.email; } catch (e) { return null; } };

  X.routes['p-mguides'] = async function (el) {
    EL = el; el.innerHTML = X.head('Maintenance guides', '') + '<div class="empty">Loading…</div>';
    try { [G, CATS] = await Promise.all([api('maint_guides?select=*&order=sort.asc,id.asc'), api('asset_categories?select=id,name,active&order=sort.asc,name.asc')]); } catch (e) { el.innerHTML = X.head('Maintenance guides', '') + `<div class="card"><div class="hint">Could not load: ${esc(e.message)}</div></div>`; return; }
    const prm = new URLSearchParams(location.hash.split('?')[1] || ''); if (prm.get('tab')) TAB = prm.get('tab');
    TAB === 'defects' ? defects() : list();
  };
  const tabs = () => `<div style="display:flex;gap:6px;margin-bottom:10px"><button class="${TAB === 'guides' ? 'pri2' : ''}" id="mg_tg">Guides</button><button class="${TAB === 'defects' ? 'pri2' : ''}" id="mg_td">Defects reported</button></div>`;
  const wireTabs = () => { $('mg_tg').onclick = () => { TAB = 'guides'; list(); }; $('mg_td').onclick = () => { TAB = 'defects'; defects(); }; };
  const catNames = (ids) => (ids || []).map((i) => (CATS.find((c) => c.id === i) || {}).name).filter(Boolean);

  async function list() {
    if (X.fleetReg && !X.fleetReg.units().length) { try { await X.fleetReg.load(); } catch (e) {} }
    const units = (X.fleetReg && X.fleetReg.units()) || [];
    EL.innerHTML = X.head('Maintenance guides', 'What customers see on each unit’s maintenance guide (linked from the hire agreement): the daily checks to tick, the guidance, the unit’s due dates and a button to report a defect. A unit gets the general guide, every guide for its group, and any kit guide whose words appear in its spec.') + `<div class="card">${tabs()}
      <table><thead><tr><th>Guide</th><th>Applies to</th><th>Daily checks</th><th>Sections</th><th>Last changed</th></tr></thead><tbody>${G.map((g) => `<tr data-ed="${g.id}" style="cursor:pointer;${g.active ? '' : 'opacity:.5'}"><td><b>${esc(g.title)}</b>${g.active ? '' : ' <span class="small muted">(off)</span>'}</td>
        <td class="small">${!(g.category_ids || []).length && !g.match ? 'Every unit' : esc(catNames(g.category_ids).join(', ') || '')}${g.match ? '<div class="muted">+ units whose spec mentions: ' + esc(g.match.replace(/\|/g, ', ')) + '</div>' : ''}</td><td>${(g.daily || []).length}</td><td>${(g.sections || []).length}</td><td class="small muted">${g.updated_at ? new Date(g.updated_at).toLocaleDateString('en-GB') : ''} ${esc(g.updated_by || '')}</td></tr>`).join('')}</tbody></table>
      <div style="display:flex;gap:8px;align-items:center;margin-top:10px;flex-wrap:wrap"><button class="pri2" id="mg_new">+ New guide</button><span class="small muted">See a unit’s guide as the customer does:</span><select id="mg_u" style="width:auto"><option value="">pick a unit…</option>${units.filter((u) => u.guide_token).map((u) => `<option value="${esc(u.guide_token)}">${esc(u.unit)}</option>`).join('')}</select><a class="small" href="${base()}maintenance/" target="_blank">General page ›</a></div></div><div id="mg_ed"></div>`;
    wireTabs();
    EL.querySelectorAll('[data-ed]').forEach((r) => (r.onclick = () => edit(G.find((g) => g.id === +r.dataset.ed))));
    $('mg_new').onclick = () => edit({ title: '', sort: 50, category_ids: [], match: null, intro: '', daily: [], sections: [{ h: '', items: [] }], active: true });
    $('mg_u').onchange = (e) => { if (e.target.value) window.open(base() + 'maintenance/#' + e.target.value, '_blank'); e.target.value = ''; };
  }

  function edit(g0) {
    const g = JSON.parse(JSON.stringify(g0)), box = $('mg_ed');
    const draw = () => {
      box.innerHTML = `<div class="card"><h3>${g.id ? 'Edit guide' : 'New guide'}</h3><div class="form" style="display:grid;grid-template-columns:2fr 1fr;gap:8px">
        <label>Title<input id="mg_ti" value="${esc(g.title)}" placeholder="e.g. Vacuum tankers – waste"></label><label>Order on the page<input id="mg_so" type="number" value="${g.sort ?? 50}"></label>
        <label style="grid-column:span 2">Short intro (optional)<input id="mg_in" value="${esc(g.intro || '')}"></label></div>
        <div style="margin-top:10px"><b class="small">Applies to these groups</b> <span class="small muted">– none ticked and no words below = every unit</span><div style="display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:4px">${CATS.map((c) => `<label class="small" style="display:flex;gap:5px;align-items:center"><input type="checkbox" data-cat="${c.id}" ${(g.category_ids || []).includes(c.id) ? 'checked' : ''} style="width:auto">${esc(c.name)}</label>`).join('')}</div></div>
        <label class="small" style="display:block;margin-top:8px">…and any unit whose spec or description mentions <span class="muted">(words separated by | – e.g. jurop|donkey engine)</span><input id="mg_ma" value="${esc(g.match || '')}"></label>
        <label class="small" style="display:block;margin-top:10px"><b>Daily checks</b> – one per line, the customer ticks these off<textarea id="mg_da" rows="${Math.max(3, (g.daily || []).length + 1)}" style="width:100%">${esc((g.daily || []).join('\n'))}</textarea></label>
        <div style="margin-top:10px"><b class="small">Guidance sections</b>${(g.sections || []).map((s, i) => `<div class="box2" style="padding:8px;margin-top:6px"><div style="display:flex;gap:6px"><input data-sh="${i}" value="${esc(s.h)}" placeholder="Heading" style="flex:1"><button class="mini" data-sx="${i}">Remove</button></div><textarea data-si="${i}" rows="${Math.max(2, (s.items || []).length + 1)}" style="width:100%;margin-top:4px" placeholder="One point per line">${esc((s.items || []).join('\n'))}</textarea></div>`).join('')}<button class="mini" id="mg_as" style="margin-top:6px">+ Add a section</button></div>
        <label class="small" style="display:flex;gap:6px;align-items:center;margin-top:10px"><input type="checkbox" id="mg_ac" ${g.active ? 'checked' : ''} style="width:auto"> Show this guide to customers</label>
        <div style="display:flex;gap:8px;margin-top:10px;align-items:center"><button class="pri2" id="mg_sv">Save</button><button id="mg_x">Close</button><span id="mg_m" class="small muted"></span></div></div>`;
      const read = () => { g.title = $('mg_ti').value.trim(); g.sort = +$('mg_so').value || 50; g.intro = $('mg_in').value.trim() || null; g.match = $('mg_ma').value.trim() || null; g.daily = lines($('mg_da').value); g.active = $('mg_ac').checked;
        g.category_ids = [...box.querySelectorAll('[data-cat]:checked')].map((x) => +x.dataset.cat);
        g.sections = (g.sections || []).map((s, i) => ({ h: box.querySelector(`[data-sh="${i}"]`).value.trim(), items: lines(box.querySelector(`[data-si="${i}"]`).value) })); };
      $('mg_as').onclick = () => { read(); g.sections.push({ h: '', items: [] }); draw(); };
      box.querySelectorAll('[data-sx]').forEach((b) => (b.onclick = () => { read(); g.sections.splice(+b.dataset.sx, 1); draw(); }));
      $('mg_x').onclick = () => (box.innerHTML = '');
      $('mg_sv').onclick = async () => { read(); if (!g.title) { $('mg_m').textContent = 'Give it a title.'; return; }
        if (g.match) { try { new RegExp(g.match, 'i'); } catch (e) { $('mg_m').textContent = 'Check the words – separate them with |'; return; } }
        const body = { title: g.title, sort: g.sort, category_ids: g.category_ids, match: g.match, intro: g.intro, daily: g.daily, sections: g.sections.filter((s) => s.h || s.items.length), active: g.active, updated_at: new Date().toISOString(), updated_by: await me() };
        try { if (g.id) await api('maint_guides?id=eq.' + g.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(body) });
          else { const r = await api('maint_guides', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(body) }); g.id = r[0].id; }
          G = await api('maint_guides?select=*&order=sort.asc,id.asc'); list(); edit(G.find((x) => x.id === g.id)); $('mg_m').textContent = 'Saved ✓ – customers see it straight away'; }
        catch (e) { $('mg_m').textContent = 'Could not save: ' + e.message; } };
    };
    draw(); box.scrollIntoView({ block: 'start' });
  }

  async function defects() {
    EL.innerHTML = X.head('Maintenance guides', 'Defects customers report from a unit’s maintenance guide.') + `<div class="card">${tabs()}<div id="mg_dl" class="empty">Loading…</div></div>`; wireTabs();
    let D = []; try { D = await api('defect_reports?select=*&order=created_at.desc&limit=200'); } catch (e) { $('mg_dl').innerHTML = '<div class="hint">' + esc(e.message) + '</div>'; return; }
    const paths = D.flatMap((d) => d.photos || []); let urls = {};
    if (paths.length) try { const cfg = window.SUPABASE_CONFIG, ss = await X.session(); const r = await fetch(cfg.url + '/storage/v1/object/sign/inspections', { method: 'POST', headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 3600, paths }) });
      (await r.json()).forEach((x) => { if (x.signedURL) urls[x.path] = cfg.url + '/storage/v1' + x.signedURL; }); } catch (e) {}
    const col = { New: '#B91C1C', 'In hand': '#B45309', Closed: '#15803D' };
    $('mg_dl').className = ''; $('mg_dl').innerHTML = D.length ? D.map((d) => `<div class="box2" style="padding:10px;margin-bottom:8px"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><div><b>${esc(d.unit || '')}</b> ${d.customer ? '· ' + esc(d.customer) : ''} <span class="small muted">· ${new Date(d.created_at).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${esc(d.name || '')}${d.phone ? ' · <a href="tel:' + esc(d.phone) + '">' + esc(d.phone) + '</a>' : ''}</span></div>
        <select data-st="${d.id}" style="width:auto;color:${col[d.status]};font-weight:600">${['New', 'In hand', 'Closed'].map((s) => `<option ${s === d.status ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
        <div style="margin-top:4px;white-space:pre-wrap">${esc(d.description || '')}</div>${(d.photos || []).length ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">${d.photos.map((p) => `<a href="${esc(urls[p] || '#')}" target="_blank"><img src="${esc(urls[p] || '')}" alt="" style="width:110px;height:80px;object-fit:cover;border-radius:6px;background:#EEF0F3"></a>`).join('')}</div>` : ''}</div>`).join('') : '<div class="small muted">No defects reported yet.</div>';
    $('mg_dl').querySelectorAll('[data-st]').forEach((s) => (s.onchange = async () => { try { await api('defect_reports?id=eq.' + s.dataset.st, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: s.value, updated_at: new Date().toISOString() }) }); s.style.color = col[s.value]; } catch (e) { alert(e.message); } }));
  }
})();
