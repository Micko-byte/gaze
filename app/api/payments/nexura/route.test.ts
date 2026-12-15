// @vitest-environment node
import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from './route';

const event = { event: { merchant_request_id: 'MR-1', status: 'completed', amount: 174000, mpesa_receipt_number: 'TLF1ABC', payment_id: 'p1' } };
const call = (body: unknown, { key = 'nexura-key', at = Math.floor(Date.now() / 1000), sent = JSON.stringify(body) } = {}) => {
  const signature = createHmac('sha256', key).update(`${at}.${JSON.stringify(body)}`).digest('hex');
  return POST(new Request('http://x/api/payments/nexura', { method: 'POST', body: sent, headers: { 'x-nexura-timestamp': String(at), 'x-nexura-signature-v2': signature } }));
};
const answers = (result: string) => {
  const f = vi.fn(async (...[]: [url: string, init: RequestInit]) => Response.json(result));
  vi.stubGlobal('fetch', f);
  return f;
};

describe('/api/payments/nexura', () => {
  beforeEach(() => {
    Object.assign(process.env, { SUPABASE_URL: 'https://proj.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k', NEXURA_API_KEY: 'nexura-key' });
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    for (const k of ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'NEXURA_API_KEY']) delete process.env[k];
  });

  it('records a signed payment', async () => {
    const f = answers('ok');
    expect((await call(event)).status).toBe(200);
    expect(f.mock.calls[0][0]).toBe('https://proj.supabase.co/rest/v1/rpc/settle_payment');
    expect(JSON.parse(String(f.mock.calls[0][1].body))).toEqual({ p_request: 'MR-1', p_status: 'completed', p_amount: 174000, p_receipt: 'TLF1ABC', p_provider_id: 'p1' });
  });

  it('believes nothing that is forged, altered or old', async () => {
    const f = answers('ok');
    expect((await call(event, { key: 'guess' })).status).toBe(401);
    expect((await call(event, { sent: JSON.stringify(event).replace('MR-1', 'MR-2') })).status).toBe(401);
    expect((await call(event, { at: Math.floor(Date.now() / 1000) - 900 })).status).toBe(401);
    expect((await POST(new Request('http://x', { method: 'POST', body: JSON.stringify(event) }))).status).toBe(401);
    expect(f).not.toHaveBeenCalled();
  });

  it('answers with an error when the payment is unknown or the amount is wrong', async () => {
    answers('unknown');
    expect((await call(event)).status).toBe(404);
    answers('amount');
    expect((await call(event)).status).toBe(422);
  });
});
