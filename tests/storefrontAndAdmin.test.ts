import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../server/app.ts';
import { SecurityStore } from '../server/data/securityStore.ts';
import { CommerceStore } from '../server/data/commerceStore.ts';

class TestClient {
  private baseUrl: string;
  private cookies = new Map<string, string>();
  private accessToken: string | null = null;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  private captureCookies(headers: Headers) {
    const getSetCookie = (headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
    const rawList = getSetCookie ? getSetCookie.call(headers) : [];
    for (const raw of rawList) {
      const [pair] = raw.split(';');
      const eqIdx = pair.indexOf('=');
      if (eqIdx === -1) continue;
      const name = pair.slice(0, eqIdx).trim();
      const val = pair.slice(eqIdx + 1).trim();
      if (!val || raw.toLowerCase().includes('max-age=0')) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, val);
      }
    }
  }

  async ensureCsrf() {
    await this.request('GET', '/api/auth/csrf');
  }

  async request<T = any>(
    method: string,
    path: string,
    body?: unknown
  ): Promise<{ status: number; data: T }> {
    const headers: Record<string, string> = {
      'User-Agent': 'StorefrontAdminTest/1.0'
    };
    if (this.cookies.size > 0) {
      headers.Cookie = Array.from(this.cookies.entries())
        .map(([k, v]) => `${k}=${v}`)
        .join('; ');
    }
    if (this.accessToken) {
      headers.Authorization = `Bearer ${this.accessToken}`;
    }
    const csrf = this.cookies.get('thesteps_csrf');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase()) && csrf) {
      headers['X-CSRF-Token'] = csrf;
    }
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    this.captureCookies(res.headers);
    const data = await res.json().catch(() => null);
    if (data && typeof data === 'object' && typeof (data as any).accessToken === 'string') {
      this.accessToken = (data as any).accessToken;
    }
    return { status: res.status, data };
  }
}

describe('Storefront & Admin Modules API (Categories, Settings, Support, Coupons)', () => {
  let server: http.Server;
  let baseUrl = '';
  let securityStore: SecurityStore;
  let commerceStore: CommerceStore;

  const ADMIN_EMAIL = 'admin-modules@thesteps.test';
  const ADMIN_PASS = 'Modules!AdminPass#2026';

  before(async () => {
    securityStore = new SecurityStore({
      persistPath: null,
      bootstrapSuperadminEmail: ADMIN_EMAIL,
      bootstrapSuperadminPassword: ADMIN_PASS
    });
    commerceStore = new CommerceStore({ persistPath: null });

    const { app } = createApp({
      store: securityStore,
      commerceStore,
      backupDir: null,
      exposeDebugTokens: true
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  async function loginAdmin(): Promise<TestClient> {
    const client = new TestClient(baseUrl);
    await client.ensureCsrf();
    const res = await client.request('POST', '/api/admin/auth/login', {
      identifier: ADMIN_EMAIL,
      password: ADMIN_PASS
    });
    if (res.data?.mfaRequired && res.data?.debugCode) {
      await client.request('POST', '/api/admin/auth/verify-mfa', {
        challengeId: res.data.challengeId,
        code: res.data.debugCode
      });
    }
    return client;
  }

  it('serves categories publicly and enforces admin auth on PUT /api/commerce/categories', async () => {
    const anon = new TestClient(baseUrl);
    await anon.ensureCsrf();
    const getRes = await anon.request('GET', '/api/commerce/categories');
    assert.equal(getRes.status, 200);
    assert.ok(Array.isArray(getRes.data.categories) && getRes.data.categories.length >= 10);

    const deny = await anon.request('PUT', '/api/commerce/categories', {
      categories: getRes.data.categories
    });
    assert.equal(deny.status, 401);

    const admin = await loginAdmin();
    const nextCats = [
      ...getRes.data.categories,
      {
        id: 'gaming-gear',
        name: 'Gaming Gear',
        nameBn: 'গেমিং গিয়ার',
        icon: 'Cpu',
        description: 'Keyboards, controllers, headsets',
        isActive: true,
        isFeatured: true,
        sortOrder: getRes.data.categories.length
      }
    ];
    const putRes = await admin.request('PUT', '/api/commerce/categories', { categories: nextCats });
    assert.equal(putRes.status, 200);
    assert.ok(putRes.data.categories.some((c: any) => c.id === 'gaming-gear'));
  });

  it('serves and updates website settings with URL validation and dynamic shipping fee effect', async () => {
    const admin = await loginAdmin();
    const getRes = await admin.request('GET', '/api/commerce/settings');
    assert.equal(getRes.status, 200);
    assert.equal(getRes.data.settings.siteName, 'TheSteps');

    // Reject javascript: social URL
    const badRes = await admin.request('PUT', '/api/commerce/settings', {
      settings: { facebookUrl: 'javascript:alert(1)' }
    });
    assert.equal(badRes.status, 400);

    // Valid update
    const okRes = await admin.request('PUT', '/api/commerce/settings', {
      settings: {
        siteName: 'TheSteps BD',
        insideDhakaShippingFee: 75,
        freeDeliveryThreshold: 3000
      }
    });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.data.settings.siteName, 'TheSteps BD');
    assert.equal(okRes.data.settings.insideDhakaShippingFee, 75);

    // Verify dynamic shipping fee applies in calculateTotals
    const totals = commerceStore.calculateTotals({
      items: [
        {
          productId: 'prod-002',
          productName: 'MKB E60 True Wireless ANC Earbuds',
          variantId: 'var-201',
          variantSku: 'EAR-E60-BLK',
          size: 'Standard',
          color: 'Matte Charcoal',
          image: '',
          regularPrice: 2750,
          discountedPrice: 1970,
          purchasePrice: 1250,
          quantity: 1,
          maxStock: 45,
          freeDelivery: false
        }
      ],
      division: 'Dhaka'
    });
    assert.equal(totals.shippingFee, 75);

    // Reject unsafe callback URL inside paymentConfig
    const badPayUrl = await admin.request('PUT', '/api/commerce/settings', {
      settings: {
        paymentConfig: {
          merchantAccount: {
            merchantName: 'TheSteps BD',
            merchantId: 'MID-1',
            businessCategory: 'Retail',
            settlementEmail: 'finance@thesteps.com.bd',
            enabled: true
          },
          paymentGateway: {
            provider: 'eps',
            displayName: 'EPS Bangladesh',
            mode: 'sandbox',
            storeId: 'EPS-1',
            callbackBaseUrl: 'javascript:alert(1)',
            enabled: true
          },
          digitalAccounts: [],
          bankAccounts: []
        }
      }
    });
    assert.equal(badPayUrl.status, 400);

    // Persist valid merchant, gateway, agent wallet, and online bank accounts
    const okPayRes = await admin.request('PUT', '/api/commerce/settings', {
      settings: {
        paymentConfig: {
          merchantAccount: {
            merchantName: 'TheSteps Retail Ltd',
            merchantId: 'TS-MID-9001',
            businessCategory: 'E-Commerce',
            settlementEmail: 'accounts@thesteps.com.bd',
            enabled: true
          },
          paymentGateway: {
            provider: 'sslcommerz',
            displayName: 'SSLCommerz Bangladesh',
            mode: 'sandbox',
            storeId: 'SSL-THESTEPS',
            callbackBaseUrl: 'https://www.thesteps.com.bd/payment/callback',
            enabled: true
          },
          digitalAccounts: [
            {
              id: 'mfs-test-1',
              provider: 'bkash',
              accountType: 'agent',
              accountNumber: '01711223344',
              accountLabel: 'Main bKash Agent',
              instructions: 'Cash out to agent number and enter TrxID.',
              enabled: true
            }
          ],
          bankAccounts: [
            {
              id: 'bank-test-1',
              bankName: 'BRAC Bank PLC',
              branchName: 'Savar Branch',
              accountName: 'TheSteps Retail Ltd',
              accountNumber: '15012044556677',
              routingNumber: '060260432',
              swiftCode: 'BRAKBDDH',
              accountType: 'corporate',
              onlineBankingEnabled: true,
              enabled: true
            }
          ]
        }
      }
    });
    assert.equal(okPayRes.status, 200);
    assert.equal(okPayRes.data.settings.paymentConfig.merchantAccount.merchantId, 'TS-MID-9001');
    assert.equal(okPayRes.data.settings.paymentConfig.paymentGateway.provider, 'sslcommerz');
    assert.equal(okPayRes.data.settings.paymentConfig.digitalAccounts[0].accountNumber, '01711223344');
    assert.equal(okPayRes.data.settings.paymentConfig.bankAccounts[0].bankName, 'BRAC Bank PLC');
  });

  it('accepts public support messages and gates inbox listing/updates to admins', async () => {
    const anon = new TestClient(baseUrl);
    await anon.ensureCsrf();

    const submit = await anon.request('POST', '/api/commerce/support-messages', {
      name: 'Nadia Islam',
      email: 'nadia@example.com',
      subject: 'Order delivery ETA',
      orderNumber: 'SD-26-8891',
      message: 'Hello, when will my smartwatch order arrive in Gulshan?'
    });
    assert.equal(submit.status, 201);
    assert.ok(submit.data.ticket.ticketNumber.startsWith('SUP-'));

    const denyList = await anon.request('GET', '/api/commerce/support-messages');
    assert.equal(denyList.status, 401);

    const admin = await loginAdmin();
    const list = await admin.request('GET', '/api/commerce/support-messages');
    assert.equal(list.status, 200);
    assert.ok(list.data.messages.some((m: any) => m.id === submit.data.ticket.id));

    const patch = await admin.request('PATCH', `/api/commerce/support-messages/${submit.data.ticket.id}`, {
      status: 'resolved',
      adminNote: 'Dispatched via Steadfast courier'
    });
    assert.equal(patch.status, 200);
    assert.equal(patch.data.ticket.status, 'resolved');
  });

  it('supports admin CRUD for coupons and blocks duplicates', async () => {
    const admin = await loginAdmin();
    const createRes = await admin.request('POST', '/api/commerce/coupons', {
      code: 'WINTER25',
      title: 'Winter 25% Off',
      discountType: 'percentage',
      discountValue: 25,
      minOrderAmount: 1000,
      maxDiscount: 800,
      expiryDate: '2026-12-31',
      usageLimit: 50,
      isActive: true
    });
    assert.equal(createRes.status, 201);
    const id = createRes.data.coupon.id;

    const dupRes = await admin.request('POST', '/api/commerce/coupons', {
      code: 'WINTER25',
      discountType: 'fixed',
      discountValue: 200,
      minOrderAmount: 500,
      expiryDate: '2026-12-31',
      usageLimit: 10
    });
    assert.equal(dupRes.status, 409);

    const patchRes = await admin.request('PATCH', `/api/commerce/coupons/${id}`, {
      isActive: false
    });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.data.coupon.isActive, false);

    const delRes = await admin.request('DELETE', `/api/commerce/coupons/${id}`);
    assert.equal(delRes.status, 200);
    assert.equal(delRes.data.deleted, true);
  });

  it('supports return/refund requests with server-side refund total, duplicate guard, tracking, and admin RBAC', async () => {
    const anon = new TestClient(baseUrl);
    await anon.ensureCsrf();

    const admin = await loginAdmin();
    const orderRes = await anon.request('GET', '/api/commerce/orders/track/SD-26-8891');
    assert.equal(orderRes.status, 200);
    const targetOrder = orderRes.data.order;
    assert.ok(targetOrder, 'Expected seeded order SD-26-8891');

    // Submit return with tampered refundAmount — server must derive refundAmount from order.grandTotal
    const created = await anon.request('POST', '/api/commerce/returns', {
      orderNumber: targetOrder.orderNumber,
      customerName: 'Return Tester',
      customerEmail: targetOrder.email,
      reason: 'Size mismatch',
      resolution: 'refund',
      details: 'Received size L instead of M, requesting a full refund.',
      refundAmount: 999999
    });
    assert.equal(created.status, 201);
    const ret = created.data.returnRequest;
    assert.ok(ret.returnNumber.startsWith('RET-'));
    assert.equal(ret.refundAmount, targetOrder.grandTotal);

    // Duplicate active request blocked with 409
    const dup = await anon.request('POST', '/api/commerce/returns', {
      orderNumber: targetOrder.orderNumber,
      reason: 'Duplicate request',
      resolution: 'refund',
      details: 'Attempting to file a duplicate return request for the same order.'
    });
    assert.equal(dup.status, 409);

    // Track by RET-* number
    const track = await anon.request('GET', `/api/commerce/returns/track/${ret.returnNumber}`);
    assert.equal(track.status, 200);
    assert.equal(track.data.returnRequest.id, ret.id);

    // Anonymous blocked from listing/updating admin returns
    const denyList = await anon.request('GET', '/api/commerce/returns');
    assert.equal(denyList.status, 401);
    const denyPatch = await anon.request('PATCH', `/api/commerce/returns/${ret.id}`, { status: 'approved' });
    assert.equal(denyPatch.status, 401);

    // Admin lists and approves return request
    const list = await admin.request('GET', '/api/commerce/returns');
    assert.equal(list.status, 200);
    assert.ok(list.data.returns.some((r: any) => r.id === ret.id));

    const updated = await admin.request('PATCH', `/api/commerce/returns/${ret.id}`, {
      status: 'approved',
      adminNote: 'Courier pickup scheduled from Savar hub'
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.returnRequest.status, 'approved');
  });

  it('supports expenses CRUD and profit/loss summary with RBAC protection', async () => {
    const anon = new TestClient(baseUrl);
    await anon.ensureCsrf();
    assert.equal((await anon.request('GET', '/api/commerce/expenses')).status, 401);
    assert.equal((await anon.request('GET', '/api/commerce/finance/profit-loss')).status, 401);

    const admin = await loginAdmin();
    const createRes = await admin.request('POST', '/api/commerce/expenses', {
      description: 'Facebook Ramadan Campaign',
      category: 'Marketing',
      amount: 15000,
      paymentMethod: 'bKash Merchant',
      reference: 'FB-2026-01',
      expenseDate: '2026-05-01'
    });
    assert.equal(createRes.status, 201);
    const expId = createRes.data.expense.id;

    const pnlRes = await admin.request('GET', '/api/commerce/finance/profit-loss');
    assert.equal(pnlRes.status, 200);
    assert.ok(pnlRes.data.summary.operatingExpenses >= 15000);
    assert.equal(typeof pnlRes.data.summary.netProfit, 'number');

    const delRes = await admin.request('DELETE', `/api/commerce/expenses/${expId}`);
    assert.equal(delRes.status, 200);
    assert.equal(delRes.data.deleted, true);
  });

  it('supports courier directory and shipment creation/status updates', async () => {
    const anon = new TestClient(baseUrl);
    await anon.ensureCsrf();
    assert.equal((await anon.request('GET', '/api/commerce/shipments')).status, 401);

    const admin = await loginAdmin();
    const couriersRes = await admin.request('GET', '/api/commerce/couriers');
    assert.equal(couriersRes.status, 200);
    assert.ok(couriersRes.data.couriers.some((c: any) => c.id === 'steadfast'));

    const shipRes = await admin.request('POST', '/api/commerce/shipments', {
      orderNumber: 'SD-26-8891',
      courierId: 'steadfast',
      trackingNumber: 'SF-BD-998877',
      shippingCost: 80,
      notes: 'Fragile electronics parcel'
    });
    assert.equal(shipRes.status, 201);
    const shipId = shipRes.data.shipment.id;

    const patchRes = await admin.request('PATCH', `/api/commerce/shipments/${shipId}`, {
      status: 'in_transit',
      notes: 'Picked up from Savar hub'
    });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.data.shipment.status, 'in_transit');
  });

  it('supports product review submission, moderation, and deletion with RBAC', async () => {
    const anon = new TestClient(baseUrl);
    await anon.ensureCsrf();

    const submit = await anon.request('POST', '/api/commerce/reviews', {
      productId: 'prod-002',
      productName: 'MKB E60 True Wireless ANC Earbuds',
      customerName: 'Tanvir Ahmed',
      customerEmail: 'tanvir@example.com',
      rating: 5,
      title: 'Great sound quality',
      comment: 'Solid bass and fast delivery inside Dhaka.'
    });
    assert.equal(submit.status, 201);
    const revId = submit.data.review.id;
    assert.equal(submit.data.review.status, 'pending');
    assert.equal(submit.data.review.verifiedPurchase, false);

    assert.equal((await anon.request('GET', '/api/commerce/reviews')).status, 401);

    const admin = await loginAdmin();
    const patchRes = await admin.request('PATCH', `/api/commerce/reviews/${revId}`, {
      status: 'approved',
      adminReply: 'Thank you for shopping with TheSteps!'
    });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.data.review.status, 'approved');

    const delRes = await admin.request('DELETE', `/api/commerce/reviews/${revId}`);
    assert.equal(delRes.status, 200);
    assert.equal(delRes.data.deleted, true);
  });

  it('validates SEO settings URLs and supports Sonali Bank + localization settings', async () => {
    const anon = new TestClient(baseUrl);
    await anon.ensureCsrf();
    assert.equal((await anon.request('GET', '/api/commerce/seo')).status, 200);

    const admin = await loginAdmin();
    const badSeo = await admin.request('PUT', '/api/commerce/seo', {
      seo: {
        metaTitle: 'Bad SEO',
        metaDescription: '',
        canonicalBaseUrl: 'javascript:alert(1)',
        ogImageUrl: '',
        robotsIndex: true,
        googleAnalyticsId: '',
        searchConsoleVerification: '',
        defaultKeywords: ''
      }
    });
    assert.equal(badSeo.status, 400);

    const okSeo = await admin.request('PUT', '/api/commerce/seo', {
      seo: {
        metaTitle: 'TheSteps Bangladesh — Authentic Fashion & Tech',
        metaDescription: 'Shop authentic fashion and electronics across Bangladesh.',
        canonicalBaseUrl: 'https://www.thesteps.com.bd',
        ogImageUrl: 'https://www.thesteps.com.bd/og.png',
        robotsIndex: true,
        googleAnalyticsId: 'G-TEST123456',
        searchConsoleVerification: 'verify-token',
        defaultKeywords: 'bangladesh ecommerce, electronics, fashion'
      }
    });
    assert.equal(okSeo.status, 200);
    assert.equal(okSeo.data.seo.canonicalBaseUrl, 'https://www.thesteps.com.bd');

    const locRes = await admin.request('PUT', '/api/commerce/settings', {
      settings: {
        locale: 'bn',
        timezone: 'Asia/Dhaka',
        dateFormat: 'DD-MM-YYYY',
        paymentConfig: {
          merchantAccount: {
            merchantName: 'TheSteps BD',
            merchantId: 'TS-MID-1',
            businessCategory: 'Retail',
            settlementEmail: 'accounts@thesteps.com.bd',
            enabled: true
          },
          paymentGateway: {
            provider: 'sonali_bank',
            displayName: 'Sonali Bank eSheba',
            mode: 'sandbox',
            storeId: 'SONALI-01',
            callbackBaseUrl: 'https://www.thesteps.com.bd/payment/callback',
            enabled: true
          },
          digitalAccounts: [],
          bankAccounts: []
        }
      }
    });
    assert.equal(locRes.status, 200);
    assert.equal(locRes.data.settings.locale, 'bn');
    assert.equal(locRes.data.settings.paymentConfig.paymentGateway.provider, 'sonali_bank');
  });

  it('stores order customers in User Management with customer-only role and supports customer password reset', async () => {
    const admin = await loginAdmin();

    // Seeded order customer from SD-26-8891 must already appear in User Management with order metrics
    const usersRes = await admin.request('GET', '/api/admin/users?role=customer&pageSize=50');
    assert.equal(usersRes.status, 200);
    assert.ok(usersRes.data.users.length >= 1, 'Expected at least one synced customer');
    const synced = usersRes.data.users.find((u: any) => (u.orderCount || 0) >= 1);
    assert.ok(synced, 'Expected synced customer with orderCount >= 1');
    assert.equal(synced.role, 'customer');
    assert.ok(synced.totalSpent > 0);

    // Must never alter existing admin role or password when an order matches admin email
    const adminBefore = securityStore.findUserByIdentifier(ADMIN_EMAIL)!;
    const hashBefore = adminBefore.passwordHash;
    securityStore.upsertCustomerFromOrder({
      email: ADMIN_EMAIL,
      fullName: 'Injected Name',
      phoneNumber: '01700000000'
    });
    const adminAfter = securityStore.findUserByIdentifier(ADMIN_EMAIL)!;
    assert.equal(adminAfter.passwordHash, hashBefore);
    assert.ok(securityStore.userHasRoleSlug(adminAfter.id, 'superadmin'));

    // Customer can request and complete password reset via /api/auth/forgot-password & /api/auth/reset-password
    const anon = new TestClient(baseUrl);
    await anon.ensureCsrf();
    const forgotRes = await anon.request('POST', '/api/auth/forgot-password', {
      identifier: synced.email
    });
    assert.equal(forgotRes.status, 200);
    assert.ok(forgotRes.data.resetTokenPreview, 'Expected preview reset token');

    const resetRes = await anon.request('POST', '/api/auth/reset-password', {
      token: forgotRes.data.resetTokenPreview,
      newPassword: 'Customer#NewPass2026!'
    });
    assert.equal(resetRes.status, 200);
    assert.equal(resetRes.data.success, true);

    const loginRes = await anon.request('POST', '/api/auth/login', {
      identifier: synced.email,
      password: 'Customer#NewPass2026!'
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.data.authenticated, true);
  });

  it('serves validated ephemeral PDF previews inline in the browser without download', async () => {
    const anon = new TestClient(baseUrl);
    await anon.ensureCsrf();

    // Rejects non-PDF content
    const badRes = await anon.request('POST', '/api/commerce/pdf-preview', {
      fileName: 'evil.pdf',
      pdfBase64: Buffer.from('<script>alert(1)</script>').toString('base64')
    });
    assert.equal(badRes.status, 400);

    // Rejects malformed token
    const badTokenRes = await fetch(`${baseUrl}/api/commerce/pdf-preview/not-a-valid-token`);
    assert.equal(badTokenRes.status, 400);

    // Accepts genuine PDF bytes and serves inline with nosniff + sanitized filename
    const samplePdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n', 'ascii');
    const createRes = await anon.request('POST', '/api/commerce/pdf-preview', {
      fileName: 'Invoice-SD-26-251991.pdf',
      pdfBase64: samplePdf.toString('base64')
    });
    assert.equal(createRes.status, 201);
    assert.match(createRes.data.url, /^\/api\/commerce\/pdf-preview\/[a-f0-9]{48}$/);

    const getRes = await fetch(`${baseUrl}${createRes.data.url}`);
    assert.equal(getRes.status, 200);
    assert.equal(getRes.headers.get('content-type'), 'application/pdf');
    assert.equal(getRes.headers.get('content-disposition'), 'inline; filename="Invoice-SD-26-251991.pdf"');
    assert.equal(getRes.headers.get('x-content-type-options'), 'nosniff');
    const bytes = Buffer.from(await getRes.arrayBuffer());
    assert.equal(bytes.subarray(0, 5).toString('ascii'), '%PDF-');
  });

  it('validates and persists Print Setup defaults inside website settings', async () => {
    const admin = await loginAdmin();

    // Rejects invalid margin outside 2..25mm
    const badRes = await admin.request('PUT', '/api/commerce/settings', {
      settings: {
        printSetup: {
          printerName: 'Bad Printer',
          printerType: 'laser',
          defaultFormat: 'a4',
          receiptWidthMm: 80,
          marginMm: 99,
          copies: 1,
          defaultAction: 'direct_print',
          showSku: true,
          showTax: true,
          showFooter: true,
          autoPrintPdf: true,
          invoiceFooterNote: ''
        }
      }
    });
    assert.equal(badRes.status, 400);

    const okRes = await admin.request('PUT', '/api/commerce/settings', {
      settings: {
        printSetup: {
          printerName: 'Xprinter XP-80C POS',
          printerType: 'thermal_pos',
          defaultFormat: 'thermal',
          receiptWidthMm: 58,
          marginMm: 4,
          copies: 2,
          defaultAction: 'open_pdf',
          showSku: false,
          showTax: true,
          showFooter: true,
          autoPrintPdf: true,
          invoiceFooterNote: 'No exchange without receipt.'
        }
      }
    });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.data.settings.printSetup.printerName, 'Xprinter XP-80C POS');
    assert.equal(okRes.data.settings.printSetup.receiptWidthMm, 58);
    assert.equal(okRes.data.settings.printSetup.defaultAction, 'open_pdf');
    assert.equal(okRes.data.settings.printSetup.copies, 2);
  });
});
