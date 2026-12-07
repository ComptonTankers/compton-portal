// Haulier transport jobs – the public side of a shipment's per-unit transport job.
// The haulier opens /job/#<token>; this function (no login, the token is the key) returns the job,
// signed links to the documents and photos, takes the driver's photos, and records collection and delivery.
// On each step it updates the shipment (unit status + history) and the dealership stock location.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const URL_ = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const H = { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' };
const BUCKET = 'inspections';

async function rest(path: string, init: RequestInit = {}) {
  const r = await fetch(URL_ + '/rest/v1/' + path, { ...init, headers: { ...H, Prefer: 'return=representation', ...(init.headers || {}) } });
  const t = await r.text(); if (!r.ok) throw new Error('db ' + r.status + ' ' + t.slice(0, 200));
  return t ? JSON.parse(t) : null;
}
async function sign(paths: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {}; const p = [...new Set(paths.filter(Boolean))]; if (!p.length) return out;
  const r = await fetch(URL_ + '/storage/v1/object/sign/' + BUCKET, { method: 'POST', headers: H, body: JSON.stringify({ expiresIn: 60 * 60 * 24, paths: p }) });
  const j = await r.json().catch(() => []);
  (Array.isArray(j) ? j : []).forEach((x: { path?: string; signedURL?: string }) => { if (x.path && x.signedURL) out[x.path] = URL_ + '/storage/v1' + x.signedURL; });
  return out;
}
const now = () => new Date().toISOString();
const clean = (s: unknown, n = 500) => String(s ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

// what the haulier may see – never the customer's money, prices or our internal notes
function publicJob(j: any, links: Record<string, string>) {
  const ph = (st: any) => ((st && st.photos) || []).map((p: any) => ({ path: p.path, label: p.label || '', at: p.at, url: links[p.path] || null }));
  return {
    ref: j.ref, status: j.status, haulier: j.haulier, haulier_ref: j.haulier_ref, info: j.info || {},
    docs: (j.docs || []).map((d: any) => ({ name: d.name, kind: d.kind || '', url: links[d.path] || null })),
    viewed_at: j.viewed_at, collected_at: j.collected_at, delivered_at: j.delivered_at,
    collect: { ...(j.collect || {}), photos: ph(j.collect) }, deliver: { ...(j.deliver || {}), photos: ph(j.deliver) },
  };
}

// keep the shipment in step: the unit's status, the history, and where the stock unit now is
async function syncShipment(j: any, unitStatus: string, what: string, stockLocation: string | null) {
  if (!j.shipment_id) return;
  const [s] = await rest('shipments?id=eq.' + j.shipment_id + '&select=id,ref,units,history');
  if (!s) return;
  const units = (s.units || []).map((u: any) => (u.uid === j.unit_uid ? { ...u, status: unitStatus, job_status: j.status } : u));
  const history = [...(s.history || []), { at: now(), by: (j.haulier || 'Haulier') + ' (job link)', what }];
  await rest('shipments?id=eq.' + s.id, { method: 'PATCH', body: JSON.stringify({ units, history, updated_at: now() }) });
  if (j.stock_id && stockLocation) await rest('stock?id=eq.' + j.stock_id, { method: 'PATCH', body: JSON.stringify({ location: stockLocation, location_id: null }) }).catch(() => null);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  try {
    const b = await req.json().catch(() => ({}));
    const t = String(b.t || '');
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t)) return json({ error: 'not_found' }, 404);
    const [j] = await rest('ship_jobs?token=eq.' + t + '&select=*');
    if (!j || j.status === 'cancelled') return json({ error: 'not_found', message: 'This job link is no longer active. Please contact Compton Tankers on 01525 371 707.' }, 404);
    const unitName = (j.info && j.info.unit && (j.info.unit.fleet || j.info.unit.title)) || 'the unit';

    if (b.action === 'get') {
      if (!j.viewed_at) {
        const ev = [...(j.events || []), { at: now(), what: 'Link opened' }];
        const [u] = await rest('ship_jobs?id=eq.' + j.id, { method: 'PATCH', body: JSON.stringify({ viewed_at: now(), status: j.status === 'issued' ? 'viewed' : j.status, events: ev, updated_at: now() }) });
        Object.assign(j, u);
      }
      const links = await sign([...(j.docs || []).map((d: any) => d.path), ...((j.collect || {}).photos || []).map((p: any) => p.path), ...((j.deliver || {}).photos || []).map((p: any) => p.path)]);
      return json({ job: publicJob(j, links) });
    }

    const stage = b.stage === 'deliver' ? 'deliver' : b.stage === 'collect' ? 'collect' : '';
    if (b.action === 'photo') {
      if (!stage) return json({ error: 'stage' }, 400);
      if ((stage === 'collect' && j.collected_at) || (stage === 'deliver' && j.delivered_at)) return json({ error: 'done', message: 'This step has already been completed.' }, 409);
      const raw = String(b.data || '').replace(/^data:image\/\w+;base64,/, '');
      const bytes = Uint8Array.from(atob(raw), (c) => c.charCodeAt(0));
      if (bytes.length < 1000 || bytes.length > 8 * 1024 * 1024) return json({ error: 'size', message: 'That photo could not be used – please try again.' }, 400);
      const path = 'hauljobs/' + j.id + '/' + stage + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + '.jpg';
      const up = await fetch(URL_ + '/storage/v1/object/' + BUCKET + '/' + path, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'image/jpeg' }, body: bytes });
      if (!up.ok) return json({ error: 'upload', message: 'The photo did not upload – please try again.' }, 500);
      const st = { ...(j[stage] || {}) }; st.photos = [...(st.photos || []), { path, label: clean(b.label, 60), at: now() }];
      await rest('ship_jobs?id=eq.' + j.id, { method: 'PATCH', body: JSON.stringify({ [stage]: st, updated_at: now() }) });
      const links = await sign([path]);
      return json({ ok: true, photo: { path, label: clean(b.label, 60), url: links[path] || null } });
    }
    if (b.action === 'photo_remove') {
      if (!stage) return json({ error: 'stage' }, 400);
      if ((stage === 'collect' && j.collected_at) || (stage === 'deliver' && j.delivered_at)) return json({ error: 'done' }, 409);
      const st = { ...(j[stage] || {}) }; st.photos = (st.photos || []).filter((p: any) => p.path !== b.path);
      await rest('ship_jobs?id=eq.' + j.id, { method: 'PATCH', body: JSON.stringify({ [stage]: st, updated_at: now() }) });
      return json({ ok: true });
    }
    if (b.action === 'complete') {
      if (!stage) return json({ error: 'stage' }, 400);
      if (stage === 'collect' && j.collected_at) return json({ error: 'done', message: 'Collection has already been confirmed.' }, 409);
      if (stage === 'deliver' && !j.collected_at) return json({ error: 'order', message: 'Please confirm the collection first.' }, 409);
      if (stage === 'deliver' && j.delivered_at) return json({ error: 'done', message: 'Delivery has already been confirmed.' }, 409);
      const st = { ...(j[stage] || {}) };
      if (!(st.photos || []).length) return json({ error: 'photos', message: 'Please add at least one photo first.' }, 400);
      if (!clean(b.name)) return json({ error: 'name', message: 'Please enter your name.' }, 400);
      Object.assign(st, { name: clean(b.name, 80), vehicle: clean(b.vehicle, 30).toUpperCase(), notes: clean(b.notes, 1000), receiver: clean(b.receiver, 80), lat: typeof b.lat === 'number' ? b.lat : null, lng: typeof b.lng === 'number' ? b.lng : null, at: now() });
      const info = j.info || {}, where = stage === 'collect' ? info.collect || {} : info.deliver || {};
      const patch: any = { [stage]: st, updated_at: now(), events: [...(j.events || []), { at: now(), what: (stage === 'collect' ? 'Collected' : 'Delivered') + ' – ' + st.name + (st.vehicle ? ' (' + st.vehicle + ')' : '') }] };
      if (stage === 'collect') { patch.collected_at = now(); patch.status = 'collected'; } else { patch.delivered_at = now(); patch.status = 'delivered'; }
      const [u] = await rest('ship_jobs?id=eq.' + j.id, { method: 'PATCH', body: JSON.stringify(patch) });
      const toPort = (info.deliver || {}).kind === 'port';
      await syncShipment(u, stage === 'collect' ? 'collected' : toPort ? 'port' : 'delivered',
        stage === 'collect' ? unitName + ' collected by ' + (j.haulier || 'haulier') + ' – ' + st.name + ' · ' + (st.photos || []).length + ' photos' : unitName + ' delivered to ' + (where.name || 'destination') + ' – ' + st.name + ' · ' + (st.photos || []).length + ' photos',
        stage === 'collect' ? 'In transit (' + (j.ref || 'shipment') + ')' : (where.name || 'Delivered') + (toPort ? ' – awaiting shipping' : ''));
      const links = await sign([...((u.collect || {}).photos || []).map((p: any) => p.path), ...((u.deliver || {}).photos || []).map((p: any) => p.path), ...(u.docs || []).map((d: any) => d.path)]);
      return json({ ok: true, job: publicJob(u, links) });
    }
    if (b.action === 'problem') {
      const text = clean(b.text, 1000); if (!text) return json({ error: 'text' }, 400);
      const ev = [...(j.events || []), { at: now(), what: 'Problem reported: ' + text, by: clean(b.name, 80) }];
      await rest('ship_jobs?id=eq.' + j.id, { method: 'PATCH', body: JSON.stringify({ events: ev, updated_at: now() }) });
      const [s] = j.shipment_id ? await rest('shipments?id=eq.' + j.shipment_id + '&select=id,history') : [null];
      if (s) await rest('shipments?id=eq.' + s.id, { method: 'PATCH', body: JSON.stringify({ history: [...(s.history || []), { at: now(), by: (j.haulier || 'Haulier') + ' (job link)', what: '⚠ ' + unitName + ': ' + text }], updated_at: now() }) });
      return json({ ok: true });
    }
    return json({ error: 'action' }, 400);
  } catch (e) {
    return json({ error: 'server', message: 'Something went wrong – please try again, or call 01525 371 707.' }, 500);
  }
});
