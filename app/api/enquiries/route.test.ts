// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from './route';

const post = (body: unknown) =>
  POST(new Request('http://x/api/enquiries', { method: 'POST', body: JSON.stringify(body), headers: { 'x-forwarded-for': '41.90.1.2, 10.0.0.1', 'user-agent': 'test' } }));
const agreement = {
  form: 'publishing-agreement',
  data: { author: 'Amina Otieno', title: 'Rain Season', email: 'amina@example.com', phone: '+254700000000', country: 'Kenya', agree: 'on', signature: 'data:image/png;base64,iVBORw0KGgo=' },
  files: [{ name: 'Rain Season draft.docx', size: 120000, type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }],
};

describe('/api/enquiries', () => {
  beforeEach(() => {
    process.env.SUPABASE_URL = 'https://proj.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key';
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  it('is off without the Supabase keys', async () => {
    delete process.env.SUPABASE_URL;
    expect((await post(agreement)).status).toBe(503);
  });

  it('saves the row with who wrote in, then signs an upload for each file', async () => {
    const calls: { url: string; body: unknown }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init.body)) });
      if (url.includes('/storage/')) return Response.json({ url: '/object/upload/sign/engagement-files/x?token=t' });
      return new Response(null, { status: 201 });
    }));
    const r = await post(agreement);
    const j = await r.json();
    expect(r.status).toBe(200);
    expect(j.reference).toMatch(/^GP-[0-9A-F]{6}$/);
    expect(calls[0].url).toBe('https://proj.supabase.co/rest/v1/enquiries');
    expect(calls[0].body).toMatchObject({ division: 'press', form: 'publishing-agreement', name: 'Amina Otieno', email: 'amina@example.com', ip: '41.90.1.2' });
    expect(calls[1].url).toBe(`https://proj.supabase.co/storage/v1/object/upload/sign/engagement-files/enquiries/publishing-agreement/${j.reference}/Rain-Season-draft.docx`);
    expect(j.uploads).toHaveLength(1);
  });

  it('refuses bad submissions without saving anything', async () => {
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    for (const bad of [
      { ...agreement, form: 'nope' },
      { ...agreement, files: [] },
      { ...agreement, files: [{ name: 'virus.exe', size: 10, type: '' }] },
      { ...agreement, data: { ...agreement.data, email: '', phone: '' } },
      { ...agreement, data: { ...agreement.data, signature: '<script>' } },
      { form: 'book-order', data: { name: 'A', phone: '0700000000', address: 'x' } },
      { form: 'furnishings-newsletter', data: { email: 'me@example.com' }, files: [{ name: 'a.pdf', size: 1, type: '' }] },
    ]) expect((await post(bad)).status).toBe(422);
    expect(f).not.toHaveBeenCalled();
  });

  it('takes a newsletter sign-up with only an email', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 201 })));
    const r = await post({ form: 'furnishings-newsletter', data: { email: 'me@example.com', consent: 'on' } });
    expect(r.status).toBe(200);
    expect((await r.json()).reference).toMatch(/^GF-/);
  });
});
