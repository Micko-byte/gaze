/**
 * The site's everyday forms (bookings, orders, sign-ups, requests) and the rules for what each may send. Every form
 * posts to /api/enquiries, which keeps one row per submission in Supabase. Signed engagements have their own table
 * and rules (lib/engagements.ts).
 */
export type Division = 'holdings' | 'furnishings' | 'institute' | 'press' | 'hergaze';
type Upload = { accept: string[]; max: number; required: boolean };
type FormRule = { division: Division; label: string; upload?: Upload; nameOptional?: boolean };

const DESIGNS = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.gif', '.pdf'];

export const enquiryForms = {
  'director-booking': { division: 'holdings', label: 'Request the Director' },
  'book-order': { division: 'press', label: 'Book order' },
  'publishing-agreement': { division: 'press', label: 'Publishing & Literary Commission Agreement', upload: { accept: ['.pdf', '.doc', '.docx'], max: 1, required: true } },
  'furnishings-newsletter': { division: 'furnishings', label: 'Newsletter sign-up', nameOptional: true },
  'swatch-samples': { division: 'furnishings', label: 'Swatch samples' },
  commission: { division: 'furnishings', label: 'Commission', upload: { accept: DESIGNS, max: 20, required: false } },
  'gli-application': { division: 'institute', label: 'Application' },
  'gli-corporate': { division: 'institute', label: 'Corporate training request' },
  'gli-message': { division: 'institute', label: 'Message' },
  'gli-prophetic': { division: 'institute', label: 'Prophetic intake' },
} satisfies Record<string, FormRule>;

export type FormId = keyof typeof enquiryForms;
export type FileMeta = { name: string; size: number; type: string };
export type Enquiry = { form: FormId; data: Record<string, unknown>; files?: FileMeta[] };

const MB = 1024 * 1024;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+?[\d\s()-]{7,20}$/;
const SIGNATURE = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
/** Who wrote in: forms call the name field name, author or signed-name. */
export const contactOf = (data: Record<string, unknown>) => ({
  name: text(data.name) || text(data.author) || text(data['signed-name']),
  email: text(data.email),
  phone: text(data.phone),
});

/** What is wrong with a submission, or null when it can be saved. */
export function checkEnquiry(e: Enquiry): string | null {
  const rule: FormRule | undefined = enquiryForms[e?.form as FormId];
  if (!rule) return 'That form is not recognised.';
  const data = e.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return 'That submission could not be read.';
  const entries = Object.entries(data);
  if (entries.length > 60) return 'That submission has too many fields.';
  for (const [k, v] of entries) {
    if (!['string', 'number', 'boolean'].includes(typeof v)) return `The field ${k} could not be read.`;
    if (k === 'signature') {
      if (!SIGNATURE.test(String(v)) || String(v).length > 400_000) return 'The signature could not be read. Please sign again.';
    } else if (String(v).length > 5000) return `The field ${k} is too long.`;
  }
  const c = contactOf(data);
  if (!rule.nameOptional && c.name.length < 2) return 'Please enter your name.';
  if (c.email && !EMAIL.test(c.email)) return 'Please enter an email address like name@example.com.';
  if (c.phone && !PHONE.test(c.phone)) return 'Please enter a phone number, with the country code.';
  if (!c.email && !c.phone) return 'Please give an email address or phone number so we can reply.';

  const files = e.files ?? [];
  if (!rule.upload) return files.length ? 'This form takes no files.' : null;
  if (rule.upload.required && !files.length) return 'Please attach your file.';
  if (files.length > rule.upload.max) return `Please attach at most ${rule.upload.max} file${rule.upload.max > 1 ? 's' : ''}.`;
  for (const f of files) {
    if (!rule.upload.accept.some((x) => String(f?.name).toLowerCase().endsWith(x))) return `${f?.name} is not a ${rule.upload.accept.join(', ')} file.`;
    if (!(f.size > 0) || f.size > 50 * MB) return `${f.name} is over 50 MB.`;
  }
  return null;
}

/** For the forms: send, upload any files, and return the reference. Throws an Error to show the visitor. */
export async function sendEnquiry(form: FormId, data: Record<string, unknown>, files: File[] = []): Promise<string> {
  const meta = files.map((f) => ({ name: f.name, size: f.size, type: f.type }));
  let j: { reference?: string; error?: string; uploads?: { name: string; url: string }[] };
  try {
    const r = await fetch('/api/enquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ form, data, files: meta }) });
    j = await r.json();
    if (!r.ok) throw new Error(j.error);
  } catch (err) {
    throw new Error(`${(err as Error).message || 'This didn’t send.'} Please try again, or message us on WhatsApp on +254 706 338 791.`);
  }
  for (const u of j.uploads ?? []) {
    const body = new FormData();
    body.append('cacheControl', '3600');
    body.append('', files.find((f) => f.name === u.name)!);
    const up = await fetch(u.url, { method: 'PUT', body }).catch(() => null);
    if (!up?.ok) throw new Error(`Your details are saved (reference ${j.reference}), but ${u.name} did not upload. Please email it to us with that reference.`);
  }
  return j.reference!;
}

/** A form's fields as plain values. Ticked boxes that share a name are joined; files travel as uploads instead. */
export function fieldsOf(form: HTMLFormElement): Record<string, string> {
  const out: Record<string, string> = {};
  new FormData(form).forEach((v, k) => {
    if (typeof v === 'string') out[k] = k in out ? `${out[k]}, ${v}` : v;
  });
  return out;
}
