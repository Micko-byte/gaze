// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from './route';

const id = '11111111-1111-4111-8111-111111111111';
const call = (body: unknown) => POST(new Request('https://shop.example/api/orders/pay', { method: 'POST', body: JSON.stringify(body) }));
const stub = (gateway: () => Response, opened: () => Response = () => Response.json([{ payment_id: 'pay-1', amount: 24620, order_no: 'GF-261215-ABCD' }])) => {
  const f = vi.fn(async (url: string | URL, _init?: RequestInit) => {
    void _init;
    const u = String(url);
    return u.includes('/rpc/start_payment') ? opened() : u.includes('supabase.co') ? new Response(null, { status: 204 }) : gateway();
  });
  vi.stubGlobal('fetch', f);
  return f;
};

describe('/api/orders/pay', () => {
  beforeEach(() => {
    Object.assign(process.env, { SUPABASE_URL: 'https://proj.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k', NEXURA_API_KEY: 'nexura-key' });
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    for (const k of ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'NEXURA_API_KEY']) delete process.env[k];
  });

  it('is off without the key', async () => {
    delete process.env.NEXURA_API_KEY;
    expect((await call({ id, phone: '0712345678' })).status).toBe(503);
  });

  it('asks Nexura for the saved deposit, with the key alone set', async () => {
    const f = stub(() => Response.json({ merchant_request_id: 'MR-1' }));
    expect((await call({ id, phone: '0712 345 678', amount: 1 })).status).toBe(200);
    const [url, init] = f.mock.calls[1];
    expect(String(url)).toBe('https://nexura.biz/api/payments/stk-push');
    expect(init?.redirect).toBe('error');
    expect(JSON.parse(String(init?.body))).toMatchObject({ amount: 24620, phone: '+254712345678', callback_url: 'https://shop.example/api/payments/nexura' });
    expect(JSON.parse(String(f.mock.calls[2][1]?.body))).toMatchObject({ merchant_request_id: 'MR-1' });
  });

  it('closes the payment when Nexura refuses, so the buyer can try again', async () => {
    const f = stub(() => Response.json({ message: 'bad key' }, { status: 401 }));
    expect((await call({ id, phone: '0712345678' })).status).toBe(502);
    expect(JSON.parse(String(f.mock.calls[2][1]?.body))).toMatchObject({ status: 'failed' });
  });

  it('never reaches Nexura for a paid order or a bad number', async () => {
    const f = stub(() => Response.json({}), () => Response.json({ message: 'ALREADY_PAID' }, { status: 400 }));
    expect((await call({ id, phone: '0712345678' })).status).toBe(409);
    expect((await call({ id, phone: '12' })).status).toBe(422);
    expect(f).toHaveBeenCalledTimes(1);
  });
});
