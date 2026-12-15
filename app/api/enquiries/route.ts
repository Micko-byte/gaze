import { randomUUID } from 'node:crypto';
import { checkEnquiry, contactOf, enquiryForms, type Enquiry } from '@/lib/enquiries';

/**
 * The site's everyday forms post here. Each submission becomes one row in Supabase `enquiries`; any files go straight
 * from the browser to the private bucket through signed upload URLs. Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY,
 * and supabase/migrations applied.
 */
const BUCKET = 'engagement-files';
const PREFIX = { holdings: 'GH', furnishings: 'GF', institute: 'GLI', press: 'GP', hergaze: 'HG' } as const;
const reply = (body: unknown, status: number) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const safeName = (name: string) => name.normalize('NFKD').replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').slice(-80);

export async function POST(request: Request) {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return reply({ error: 'Sending is not switched on yet.' }, 503);

  let e: Enquiry;
  try {
    e = await request.json();
  } catch {
    return reply({ error: 'That submission could not be read.' }, 400);
  }
  const problem = checkEnquiry(e);
  if (problem) return reply({ error: problem }, 422);

  const division = enquiryForms[e.form].division;
  const id = randomUUID();
  const reference = `${PREFIX[division]}-${id.slice(0, 6).toUpperCase()}`;
  const files = (e.files ?? []).map((f) => ({ name: f.name, size: f.size, type: f.type, path: `enquiries/${e.form}/${reference}/${safeName(f.name)}` }));
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  const c = contactOf(e.data);

  const saved = await fetch(`${url}/rest/v1/enquiries`, {
    method: 'POST',
    headers: { ...headers, Prefer: 'return=minimal' },
    body: JSON.stringify({
      id,
      reference,
      division,
      form: e.form,
      name: c.name || null,
      email: c.email || null,
      phone: c.phone || null,
      details: e.data,
      files,
      ip: request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || null,
      user_agent: request.headers.get('user-agent')?.slice(0, 400) ?? null,
    }),
  });
  if (!saved.ok) return reply({ error: 'This could not be saved just now.' }, 502);

  const uploads = [];
  for (const f of files) {
    const signed = await fetch(`${url}/storage/v1/object/upload/sign/${BUCKET}/${f.path}`, { method: 'POST', headers, body: '{}' });
    if (!signed.ok) return reply({ error: 'Your details are saved, but the upload could not be prepared. Please email the file to us.', reference }, 502);
    uploads.push({ name: f.name, url: `${url}/storage/v1${((await signed.json()) as { url: string }).url}` });
  }
  return reply({ reference, uploads }, 200);
}
