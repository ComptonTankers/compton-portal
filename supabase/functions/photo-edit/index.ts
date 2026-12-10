// Converts one inspection photo for sales: keeps the vehicle exactly as it is and replaces only the background.
// Needs the secret OPENAI_API_KEY. The app adds the Compton logo (and the FOR SALE / FOR HIRE label) itself afterwards and makes every picture 1448×1086, so the AI never draws text or logos.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// the fixed script – every photo gets exactly the same instructions
const PROMPT = `Edit this photo of a commercial tanker vehicle for a sales listing.
STRICT RULES – follow every one:
0. If this photo is NOT the outside of a vehicle – for example the inside of the cab, seats, dashboard, engine bay, a plate or any close-up – change nothing at all and return the photo exactly as it is.
1. Keep the vehicle as it is – its shape, colours, wheels, equipment, dents and wear – with TWO changes only: (a) remove every company name, logo and livery graphic from the cab, tank and body, filling those areas with the plain base paint colour around them; (b) blur every number plate so it cannot be read. Keep hazard (ADR) plates, capacity plates and compartment numbers exactly as they are. Do not otherwise redraw, sharpen, clean or "improve" the vehicle.
2. Never cut off any part of the vehicle. Keep the same camera angle. Make the vehicle the clear focus: centred, filling about three quarters of the picture width, with the yard extended evenly on both sides and a little above and below, so no part of the vehicle touches the edges. Landscape picture.
3. Replace the background and the ground with a clean, realistic UK commercial yard: a modern grey industrial building behind, clean concrete hardstanding, soft overcast daylight and a natural sky.
4. Match the lighting on the vehicle and add a natural soft shadow under it so it sits realistically on the ground.
5. Do not add any people, other vehicles, text, logos, labels or watermarks.
6. Photorealistic, professional dealer-quality photograph.`;
const REF = `
7. The SECOND image is the approved reference. Use EXACTLY its background: the same building, doors, ground, sky, colours and lighting style, so every photo in the set matches. Do NOT copy anything else from the second image – the vehicle must come only from the FIRST image, unchanged. Never return the second image itself, and never put the vehicle from the second image into the picture.`;

// cut-out: the vehicle alone on pure white – the cover picture on quotes and packs (used for new machines that only have a manufacturer's picture)
const CUT = `Cut out this commercial tanker vehicle for use in a brochure.
Keep the vehicle as it is – its shape, colours, wheels, equipment, dents and wear – with TWO changes only: remove every company name, logo and livery graphic (fill those areas with the plain base paint colour around them), and blur every number plate so it cannot be read. Keep hazard (ADR) plates, capacity plates and compartment numbers as they are. Do not crop any part of the vehicle.
Remove the entire background and ground. Place the vehicle on a PURE WHITE background (#FFFFFF), with clean, precise edges and no halo, no shadow, no reflection, no floor and nothing else in the picture. No watermark or logo.
Keep the same camera angle. The vehicle centred, with an even white margin around it. No box, frame, border, shadow, text, watermark or logo of any kind.`;

const MODELS = (Deno.env.get('PHOTO_MODEL') || 'gpt-image-2.5-sunburst,gpt-image-2,gpt-image-1.5,gpt-image-1').split(',').map((s) => s.trim()).filter(Boolean);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const key = Deno.env.get('OPENAI_API_KEY');
    if (!key) return json({ error: 'not_configured', message: 'The OpenAI API key has not been added to Supabase yet (Edge Functions → Secrets → OPENAI_API_KEY).' });
    const auth = req.headers.get('Authorization') || '';
    const url = Deno.env.get('SUPABASE_URL')!; const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
    const who = await fetch(url + '/auth/v1/user', { headers: { apikey: anon, Authorization: auth } });
    if (!who.ok) return json({ error: 'not_signed_in', message: 'Please sign in again.' }, 401);
    const { job_id, library_id, path, check, mode, note } = await req.json(); const CUTOUT = mode === 'cut';
    const one = String(note || '').trim().slice(0, 600);   // a one-off instruction for this unit only
    if (check) {   // free test: is the key valid, and which image model can this account use?
      let msg = '';
      for (const m of MODELS) { const r = await fetch('https://api.openai.com/v1/models/' + encodeURIComponent(m), { headers: { Authorization: 'Bearer ' + key } }); if (r.ok) return json({ ok: true, model: m }); const o = await r.json().catch(() => ({})); msg = o?.error?.message || ('error ' + r.status); if (r.status === 401) break; }
      return json({ error: 'key_problem', message: msg });
    }
    if ((!job_id && !library_id) || !path) return json({ error: 'bad_request', message: 'Missing job or picture.' }, 400);
    // the picture must belong to this inspection, or to this Spec library entry
    if (job_id) {
      const jr = await fetch(url + '/rest/v1/jobs?id=eq.' + encodeURIComponent(job_id) + '&select=id,data', { headers: { apikey: anon, Authorization: auth } });
      const job = jr.ok ? (await jr.json())[0] : null;
      if (!job) return json({ error: 'no_job', message: 'Could not open that inspection.' }, 403);
      const known = new Set([...(job.data?.photos || []), ...(job.data?.archive || [])].map((p: any) => p && p.path).filter(Boolean));
      if (!known.has(path)) return json({ error: 'not_in_job', message: 'That picture is not part of this inspection.' }, 403);
    } else {
      const lr = await fetch(url + '/rest/v1/spec_library?id=eq.' + encodeURIComponent(library_id) + '&select=id,photos', { headers: { apikey: anon, Authorization: auth } });
      const lib = lr.ok ? (await lr.json())[0] : null;
      if (!lib) return json({ error: 'no_entry', message: 'Could not open that Spec library entry – save it first.' }, 403);
      const known = new Set((lib.photos || []).flatMap((p: any) => [p && p.path, p && p.orig]).filter(Boolean));
      if (!known.has(path)) return json({ error: 'not_in_entry', message: 'That picture is not part of this Spec library entry – save the entry first.' }, 403);
    }
    const ir = await fetch(url + '/storage/v1/object/authenticated/inspections/' + path.split('/').map(encodeURIComponent).join('/'), { headers: { apikey: anon, Authorization: auth } });
    if (!ir.ok) return json({ error: 'no_picture', message: 'Could not read the picture.' }, 404);
    const ct = (ir.headers.get('content-type') || 'image/jpeg').split(';')[0];
    const img = new Blob([await ir.arrayBuffer()], { type: ct });
    // the approved reference background (and any extra rules) from Admin
    let ref: Blob | null = null, extra = '';
    if (!CUTOUT) try { const sr = await fetch(url + '/rest/v1/photo_settings?id=eq.1&select=reference_path,rules', { headers: { apikey: anon, Authorization: auth } });
      const st = sr.ok ? (await sr.json())[0] : null; extra = (st && st.rules) || '';
      if (st && st.reference_path) { const rr = await fetch(url + '/storage/v1/object/authenticated/inspections/' + st.reference_path.split('/').map(encodeURIComponent).join('/'), { headers: { apikey: anon, Authorization: auth } });
        if (rr.ok) ref = new Blob([await rr.arrayBuffer()], { type: (rr.headers.get('content-type') || 'image/png').split(';')[0] }); } } catch (_e) { /* convert without the reference */ }
    const prompt = (CUTOUT ? CUT : PROMPT + (ref ? REF : '') + (extra ? '\nEXTRA RULES:\n' + extra : '')) + (one ? '\nFOR THIS VEHICLE ONLY:\n' + one : '');

    let last = '';
    for (const model of MODELS) {
      for (const full of [true, false]) {   // retry without the optional settings if a model does not accept them
        const fd = new FormData();
        fd.append('model', model); fd.append('prompt', prompt);
        if (ref) { fd.append('image[]', img, 'photo.' + (ct.includes('png') ? 'png' : 'jpg')); fd.append('image[]', ref, 'reference.png'); } else fd.append('image', img, 'photo.' + (ct.includes('png') ? 'png' : 'jpg'));
        if (full) { fd.append('quality', 'high'); fd.append('size', '1536x1024'); }   // landscape; the portal then makes every picture 1448×1086
        const r = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: 'Bearer ' + key }, body: fd });
        const out = await r.json().catch(() => ({}));
        if (r.ok && out?.data?.[0]?.b64_json) return json({ image: out.data[0].b64_json, model, reference: !!ref });
        last = out?.error?.message || ('error ' + r.status);
        if (/billing|quota|credit|verif|invalid_api_key|incorrect api key|safety|rejected/i.test(last)) return json({ error: 'ai_failed', message: last });
        if (/model/i.test(last) && /not|exist|access|support/i.test(last)) break;   // try the next model
      }
    }
    return json({ error: 'ai_failed', message: last || 'The picture could not be converted.' });
  } catch (e) {
    return json({ error: 'failed', message: String((e as Error).message || e) }, 500);
  }
});
