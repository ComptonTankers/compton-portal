/* BACKGROUND JOBS – long picture conversions keep running while you use the rest of the portal.
   A small badge in the bottom-right corner shows each one; click it to go back to the page when it's done.
   X.bg.start(key, { label, link, open, total }) → false if one is already running for that key
   X.bg.step(key, done, text) · X.bg.finish(key, results, text) · X.bg.get(key) · X.bg.clear(key) · X.bg.watch(key, fn) */
(function () {
  const X = window.CT = window.CT || {};
  const J = new Map(), W = new Map();
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let host = null;
  const css = () => { if (document.getElementById('bgj_css')) return; const s = document.createElement('style'); s.id = 'bgj_css';
    s.textContent = `#bgj{position:fixed;right:16px;bottom:16px;z-index:9998;display:flex;flex-direction:column;gap:8px;align-items:flex-end;font-family:Poppins,Arial,sans-serif}
      #bgj .bj{display:flex;align-items:center;gap:10px;background:#0B2A66;color:#fff;border-radius:999px;padding:8px 10px 8px 12px;box-shadow:0 6px 20px rgba(8,41,86,.35);cursor:pointer;font-size:13px;max-width:360px}
      #bgj .bj.ok{background:#15803D}#bgj .bj.bad{background:#B3261E}#bgj .bj b{font-weight:700}#bgj .bj .t{line-height:1.25;min-width:0}#bgj .bj .t div{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#bgj .bj .s{font-size:11px;opacity:.85}
      #bgj .sp{width:18px;height:18px;border:3px solid rgba(255,255,255,.3);border-top-color:#F15C16;border-radius:50%;animation:bgjr 1s linear infinite;flex:none}@keyframes bgjr{to{transform:rotate(360deg)}}
      #bgj .x{background:rgba(255,255,255,.18);border:0;color:#fff;border-radius:50%;width:22px;height:22px;cursor:pointer;flex:none;font-size:13px;line-height:22px;padding:0}`;
    document.head.appendChild(s); };
  const draw = () => { css(); if (!host) { host = document.createElement('div'); host.id = 'bgj'; document.body.appendChild(host); }
    const list = [...J.values()];
    host.innerHTML = list.map((j) => `<div class="bj ${j.status === 'done' ? (j.failed ? 'bad' : 'ok') : ''}" data-k="${esc(j.key)}" title="${j.status === 'done' ? 'Click to open' : 'Still working – you can carry on using the portal. Click to go to the page.'}">
      ${j.status === 'done' ? '<span style="font-size:16px">' + (j.failed ? '!' : '✓') + '</span>' : '<span class="sp"></span>'}
      <span class="t"><div><b>${esc(j.label)}</b></div><div class="s">${esc(j.status === 'done' ? (j.text || 'Done – click to check') : (j.text || '') + (j.total ? ` (${Math.min(j.done + 1, j.total)} of ${j.total})` : ''))}</div></span>
      ${j.status === 'done' ? `<button class="x" data-x="${esc(j.key)}" title="Hide">✕</button>` : ''}</div>`).join('');
    host.style.display = list.length ? '' : 'none';
    host.querySelectorAll('[data-k]').forEach((b) => (b.onclick = (e) => { if (e.target.dataset.x) return; go(J.get(b.dataset.k)); }));
    host.querySelectorAll('[data-x]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const j = J.get(b.dataset.x); if (j && j.results && j.results.length && !j.failed && !confirm('Hide this? The converted pictures that have not been saved yet will be lost.')) return; clear(b.dataset.x); })); };
  // go back to the job's page, then open the part of the page it belongs to
  const go = (j) => { if (!j) return; if (location.hash !== j.link) location.hash = j.link; else if (X.routes) { const r = (j.link.replace(/^#\/?/, '').split('?')[0]); if (X.routes[r]) X.routes[r](document.getElementById('main')); }
    if (j.open) { let n = 0; const t = setInterval(() => { const e = typeof j.open === 'string' ? document.querySelector(j.open) : null; if (e) { clearInterval(t); e.click(); } else if (++n > 60) clearInterval(t); }, 150); } };
  const tell = (key) => { (W.get(key) || []).filter((fn) => !fn.el || document.contains(fn.el)).forEach((fn) => { try { fn(J.get(key)); } catch (e) { /* page gone */ } }); draw(); };
  const clear = (key) => { J.delete(key); W.delete(key); draw(); };
  X.bg = {
    start(key, o) { const cur = J.get(key); if (cur && cur.status === 'running') return false; J.set(key, Object.assign({ key, status: 'running', done: 0, total: 0, text: 'Starting…', results: [] }, o || {})); W.delete(key); draw(); return true; },
    step(key, done, text) { const j = J.get(key); if (!j) return; j.done = done; if (text != null) j.text = text; tell(key); },
    finish(key, results, text, failed) { const j = J.get(key); if (!j) return; j.status = 'done'; j.results = results || []; j.text = text || 'Done – click to check'; j.failed = !!failed; tell(key); },
    get: (key) => J.get(key) || null,
    clear,
    // a page that is showing a job listens for progress; it stops when the page is gone (its element is no longer in the document)
    watch(key, fn, el) { const L = (W.get(key) || []).filter((f) => !f.el || document.contains(f.el)); fn.el = el || null; L.push(fn); W.set(key, L); },
    busy: () => [...J.values()].some((j) => j.status === 'running')
  };
  addEventListener('beforeunload', (e) => { if (X.bg.busy()) { e.preventDefault(); e.returnValue = 'Pictures are still converting. If you leave or refresh the page they will stop.'; return e.returnValue; } });
})();
