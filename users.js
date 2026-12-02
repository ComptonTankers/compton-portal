/* USERS – admin screen to add people, set their role, reset passwords and remove access. Talks to the admin-users Edge Function; the secret key never reaches the browser. */
(function () {
  const X = window.CT; if (!X || !X.routes) return;
  const { esc } = X;
  const ROLES = { admin: 'Admin (everything, can manage users)', staff: 'Staff', accountant: 'Accountant' };
  const AREAS = [['hire', 'Hire'], ['sales', 'Sales'], ['parking', 'Parking']];
  async function call(body) {
    const s = await X.session(); if (!s) throw new Error('Please sign in again');
    const r = await fetch(X.base + '/functions/v1/admin-users', { method: 'POST', headers: { apikey: X.cfg.anonKey, Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Request failed (' + r.status + ')');
    return j;
  }
  const linkMsg = (email, link) => `Sign-in link for <b>${esc(email)}</b> – copy it and send it to them. It works once and expires in about an hour.
    <div style="display:flex;gap:8px;margin-top:8px"><input id="u-linkbox" readonly value="${esc(link)}" style="flex:1;padding:6px;font-size:13px" onclick="this.select()"><button class="btn" type="button" onclick="var i=document.getElementById('u-linkbox');i.select();(navigator.clipboard?navigator.clipboard.writeText(i.value):Promise.reject()).then(()=>{this.textContent='Copied ✓'}).catch(()=>{document.execCommand('copy');this.textContent='Copied ✓'})">Copy link</button></div>`;
  const d = (x) => (x ? new Date(x).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'never');
  const opts = (sel) => Object.keys(ROLES).map((k) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(ROLES[k])}</option>`).join('');
  X.routes['p-users'] = async function (el) {
    el.innerHTML = X.head('Users', 'Who can sign in to this portal') + '<div class="empty">Loading…</div>';
    let data;
    let AR = {};
    try { data = await call({ action: 'list' }); (await X.api('staff?select=user_id,areas')).forEach((r) => (AR[r.user_id] = r.areas)); }
    catch (e) { el.innerHTML = X.head('Users', 'Who can sign in to this portal') + `<div class="card"><div class="hint">${esc(e.message)}${/Admins only/.test(e.message) ? ' – ask Paul to add or change users.' : ''}</div></div>`; return; }
    const msg = el._msg || ''; el._msg = '';
    const rows = data.users.map((u) => `<tr data-id="${u.id}"><td>${esc(u.name || '–')}</td><td>${esc(u.email)}</td>
      <td>${u.has_access ? `<select class="u-role" ${u.id === data.me ? 'disabled' : ''}>${opts(u.role)}</select>` : '<span style="color:#b3261e">No access</span> <button class="u-grant">Give access</button>'}</td>
      <td>${!u.has_access ? '' : u.role === 'admin' ? '<span class="muted">Everything</span>' : `<span class="u-areas" style="display:flex;gap:10px;flex-wrap:wrap">${AREAS.map(([k, l]) => `<label style="white-space:nowrap;font-size:13px"><input type="checkbox" value="${k}" ${!AR[u.id] || AR[u.id].includes(k) ? 'checked' : ''} ${u.id === data.me ? 'disabled' : ''} style="width:auto"> ${l}</label>`).join('')}</span><div class="small muted">${!AR[u.id] ? 'Everything, including finance and admin' : 'Only ' + AR[u.id].map((a) => (AREAS.find((x) => x[0] === a) || [, a])[1]).join(', ')}</div>`}</td>
      <td>${u.last_sign_in_at ? d(u.last_sign_in_at) : '<span class="muted">not yet signed in</span>'}</td>
      <td style="white-space:nowrap">${u.id === data.me ? '(you)' : (u.has_access && window.CT.me && window.CT.me.role === 'admin' && !window.CT.realMe ? '<button class="u-view" title="See the portal exactly as this person does">View as</button> ' : '') + '<button class="u-link">Sign-in link</button> <button class="u-reset">New password</button> <button class="u-rm">Remove</button>'}</td></tr>`).join('');
    el.innerHTML = X.head('Users', 'Who can sign in to this portal') + (msg ? `<div class="card" style="border-left:4px solid #1b7f4b">${msg}</div>` : '') +
      `<div class="card"><h3 style="margin-top:0">Add a user</h3>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end">
        <label>Name<br><input id="u-name" style="padding:6px;min-width:160px"></label>
        <label>Email<br><input id="u-email" type="email" style="padding:6px;min-width:240px"></label>
        <label>Access<br><select id="u-newrole" style="padding:6px">${opts('staff')}</select></label>
        <label>How<br><select id="u-mode" style="padding:6px"><option value="link">Create a sign-in link to copy and send</option><option value="password">Create now with a temporary password</option><option value="invite">Email them an invite link (email not set up yet)</option></select></label>
        <button id="u-add" class="btn">Add user</button></div>
      <div class="hint" style="margin-top:6px">A sign-in link is shown once for you to copy into an email, Teams or WhatsApp. They open it and choose their own password. Each link works once and expires (about an hour), so send it straight away – if it runs out, press “Sign-in link” next to their name for a fresh one. Invite emails won’t arrive until the portal’s email sending is set up.</div></div>
      <div class="card"><table class="pv-tbl"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Areas they can use</th><th>Last sign-in</th><th></th></tr></thead><tbody>${rows}</tbody></table>
      <div class="hint" style="margin-top:6px"><b>Areas:</b> tick Hire, Sales and/or Parking. Someone with all three ticked sees everything, including Overview, Finance, Reporting and Admin. Untick any to limit them: they then only see the menus and pages for the areas left ticked. Admins always see everything.</div></div>`;
    const refresh = (m) => { el._msg = m || ''; X.routes['p-users'](el); };
    const guard = async (btn, fn) => { btn.disabled = true; try { await fn(); } catch (e) { alert(e.message); btn.disabled = false; } };
    el.querySelector('#u-add').onclick = (ev) => guard(ev.target, async () => {
      const r = await call({ action: 'create', name: el.querySelector('#u-name').value, email: el.querySelector('#u-email').value, role: el.querySelector('#u-newrole').value, mode: el.querySelector('#u-mode').value, redirectTo: location.origin + location.pathname });
      refresh(r.link ? linkMsg(r.email, r.link) : r.password ? `<b>${esc(r.email)}</b> created. Temporary password (shown once): <code style="font-size:15px;user-select:all">${esc(r.password)}</code>` : `Invite sent to <b>${esc(r.email)}</b>.`);
    });
    el.querySelectorAll('tr[data-id]').forEach((tr) => {
      const id = tr.dataset.id, q = (s) => tr.querySelector(s);
      if (q('.u-role')) q('.u-role').onchange = (ev) => guard(ev.target, async () => { await call({ action: 'setRole', id, role: ev.target.value }); refresh('Access updated.'); });
      tr.querySelectorAll('.u-areas input').forEach((cb) => (cb.onchange = () => guard(cb, async () => {
        const areas = [...tr.querySelectorAll('.u-areas input:checked')].map((x) => x.value);
        if (!areas.length) { alert('Leave at least one area ticked – to stop someone signing in, press Remove.'); cb.checked = true; cb.disabled = false; return; }
        const r = await X.api('rpc/set_staff_areas', { method: 'POST', body: JSON.stringify({ p_user: id, p_areas: areas }) }); if (r && r.ok === false) throw new Error(r.error);
        refresh('Areas updated. They see the change next time they open or refresh the portal.'); })));
      if (q('.u-view')) q('.u-view').onclick = () => { const x = data.users.find((y) => y.id === id); window.CTviewAs({ name: x.name || x.email, role: x.role, areas: x.role === 'admin' ? null : AR[id] || null }); };
      if (q('.u-grant')) q('.u-grant').onclick = (ev) => guard(ev.target, async () => { await call({ action: 'grant', id, role: 'staff' }); refresh('Access granted.'); });
      if (q('.u-link')) q('.u-link').onclick = (ev) => guard(ev.target, async () => { const r = await call({ action: 'link', id, redirectTo: location.origin + location.pathname }); refresh(linkMsg(r.email, r.link)); });
      if (q('.u-reset')) q('.u-reset').onclick = (ev) => { if (!confirm('Set a new temporary password for this user?')) return; guard(ev.target, async () => { const r = await call({ action: 'resetPassword', id }); refresh(`New temporary password (shown once): <code style="font-size:15px;user-select:all">${esc(r.password)}</code>`); }); };
      if (q('.u-rm')) q('.u-rm').onclick = (ev) => { if (!confirm('Remove this user\'s access to the portal?')) return; const del = confirm('Also delete their login completely? OK = delete login, Cancel = just remove portal access.'); guard(ev.target, async () => { await call({ action: 'remove', id, deleteLogin: del }); refresh(del ? 'User deleted.' : 'Access removed.'); }); };
    });
  };
})();
