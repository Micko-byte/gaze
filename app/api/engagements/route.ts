import { randomUUID } from 'node:crypto';
import { pathways, scheduleFor, validate, type Submission } from '@/lib/engagements';

/**
 * Signed engagements (Her Gaze pathways, the Gaze Press eBook package) go to Supabase: one row per signature, with the
 * server's time, the signer's IP and the terms version, and any files uploaded straight to a private bucket through
 * signed URLs (so large manuscripts never pass through this function).
 *
 * Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the host, and supabase/migrations applied. Without them GET says
 * so and the form offers WhatsApp instead. Payment is not taken here: the row waits as 'awaiting_payment'.
 */
const BUCKET = 'engagement-files';
const reply = (body: unknown, status: number) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const config = () => {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? { url, key } : null;
};

export async function GET() {
  return reply({ configured: Boolean(config()) }, 200);
}

const safeName = (name: string) => name.normalize('NFKD').replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').slice(-80);

export async function POST(request: Request) {
  const sb = config();
  if (!sb) return reply({ error: 'Online submission is not switched on yet.', configured: false }, 503);

  let s: Submission & { website?: string };
  try {
    s = await request.json();
  } catch {
    return reply({ error: 'That submission could not be read.' }, 400);
  }
  // a field people never see: anything in it came from a bot
  if (s.website) return reply({ reference: 'GZ-RECEIVED' }, 200);

  const today = new Date().toISOString().slice(0, 10);
  const errors = validate(s, today);
  if (Object.keys(errors).length) return reply({ error: 'Some details need attention.', errors }, 422);

  const p = pathways[s.pathway];
  const id = randomUUID();
  const reference = `${p.division === 'press' ? 'GP' : 'HG'}-${id.slice(0, 6).toUpperCase()}`;
  const files = (s.files ?? []).map((f) => ({ ...f, path: `${s.pathway}/${reference}/${safeName(f.name)}` }));
  const headers = { apikey: sb.key, Authorization: `Bearer ${sb.key}`, 'Content-Type': 'application/json' };

  // the row keeps the signature, consent and files in their own columns; `details` is the rest of the intake
  const details: Record<string, unknown> = { ...s };
  for (const k of ['website', 'files', 'agreed', 'signature']) delete details[k];
  const row = {
    id,
    reference,
    division: p.division,
    pathway: s.pathway,
    details,
    schedule: scheduleFor(s, today),
    files,
    pay_method: s.payMethod,
    terms_version: p.termsVersion,
    agreed_text: p.consent,
    signature_name: s.signature.trim(),
    ip: request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || null,
    user_agent: request.headers.get('user-agent')?.slice(0, 400) ?? null,
  };

  const saved = await fetch(`${sb.url}/rest/v1/engagements`, { method: 'POST', headers: { ...headers, Prefer: 'return=minimal' }, body: JSON.stringify(row) });
  if (!saved.ok) return reply({ error: 'Your submission could not be saved. Please try again in a moment.' }, 502);

  const uploads = [];
  for (const f of files) {
    const signed = await fetch(`${sb.url}/storage/v1/object/upload/sign/${BUCKET}/${f.path}`, { method: 'POST', headers, body: '{}' });
    if (!signed.ok) return reply({ error: 'Your details are saved, but the upload could not be prepared. Please send the file by email.', reference }, 502);
    const { url } = (await signed.json()) as { url: string };
    uploads.push({ name: f.name, url: `${sb.url}/storage/v1${url}` });
  }
  return reply({ reference, schedule: row.schedule, uploads }, 200);
}
