import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../server/app.ts';
import { SecurityStore } from '../server/data/securityStore.ts';
import { CommerceStore } from '../server/data/commerceStore.ts';
import { HERO_BANNERS_SEED } from '../src/config/commerceSeed.ts';
import {
  isValidHeroBannerImageUrl,
  sanitizeHeroBannerImageUrl,
  resolveHeroBannerImage
} from '../src/utils/heroBannerUtils.ts';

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
      'User-Agent': 'HeroBannerTestSuite/1.0'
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

describe('Hero Banner URL Validation & Media Resolution', () => {
  it('accepts safe presets, http(s) URLs, relative paths, and raster data URLs', () => {
    assert.equal(isValidHeroBannerImageUrl('preset:heroTheStepsCampaign'), true);
    assert.equal(isValidHeroBannerImageUrl('https://cdn.example.com/banners/eid.webp'), true);
    assert.equal(isValidHeroBannerImageUrl('http://localhost:3000/assets/hero.jpg'), true);
    assert.equal(isValidHeroBannerImageUrl('/images/hero.png'), true);
    assert.equal(
      isValidHeroBannerImageUrl('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='),
      true
    );
  });

  it('rejects XSS schemes, SVG data URIs, unknown presets, credentials in URL, and protocol-relative URLs', () => {
    assert.equal(isValidHeroBannerImageUrl('javascript:alert(1)'), false);
    assert.equal(isValidHeroBannerImageUrl('vbscript:msgbox(1)'), false);
    assert.equal(isValidHeroBannerImageUrl('data:image/svg+xml;base64,PHN2Zy8+'), false);
    assert.equal(isValidHeroBannerImageUrl('data:text/html,<script>alert(1)</script>'), false);
    assert.equal(isValidHeroBannerImageUrl('preset:doesNotExist'), false);
    assert.equal(isValidHeroBannerImageUrl('//evil.example.com/banner.jpg'), false);
    assert.equal(isValidHeroBannerImageUrl('https://user:pass@example.com/banner.jpg'), false);
    assert.equal(isValidHeroBannerImageUrl(''), false);
  });

  it('sanitizes and resolves preset and external images safely', () => {
    assert.equal(
      sanitizeHeroBannerImageUrl('javascript:alert(1)'),
      'preset:heroTheStepsCampaign'
    );
    const mockAssets = {
      heroTheStepsCampaign: '/assets/hero-default.jpg',
      prodSmartwatchPro: '/assets/watch.jpg'
    };
    assert.equal(resolveHeroBannerImage('preset:prodSmartwatchPro', mockAssets), '/assets/watch.jpg');
    assert.equal(resolveHeroBannerImageImageFallback('javascript:alert(1)', mockAssets), '/assets/hero-default.jpg');
  });
});

function resolveHeroBannerImageImageFallback(img: string, assets: Record<string, string>) {
  return resolveHeroBannerImage(img, assets);
}

describe('Storefront Hero Banner Admin API & RBAC', () => {
  let server: http.Server;
  let baseUrl = '';
  let securityStore: SecurityStore;
  let commerceStore: CommerceStore;

  const ADMIN_EMAIL = 'banner-admin@thesteps.test';
  const ADMIN_PASS = 'Banner!AdminSecurePass#2026';
  const CUSTOMER_EMAIL = 'banner-cust@thesteps.test';
  const CUSTOMER_PASS = 'Customer!BannerPass#2026';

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

    // Register & verify a standard customer account for negative RBAC test
    const custClient = new TestClient(baseUrl);
    await custClient.ensureCsrf();
    const reg = await custClient.request('POST', '/api/auth/register', {
      fullName: 'Regular Shopper',
      email: CUSTOMER_EMAIL,
      phoneNumber: '01755667788',
      password: CUSTOMER_PASS
    });
    if (reg.data?.debugVerificationToken) {
      await custClient.request('POST', '/api/auth/verify-email', {
        token: reg.data.debugVerificationToken
      });
    }
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('serves default hero banners publicly and blocks unauthenticated or customer edits', async () => {
    const publicClient = new TestClient(baseUrl);
    await publicClient.ensureCsrf();

    const listRes = await publicClient.request('GET', '/api/commerce/hero-banners');
    assert.equal(listRes.status, 200);
    assert.equal(Array.isArray(listRes.data.slides), true);
    assert.equal(listRes.data.slides.length, HERO_BANNERS_SEED.length);

    // Guest cannot update hero banners
    const guestUpdate = await publicClient.request('PUT', '/api/commerce/hero-banners', {
      slides: HERO_BANNERS_SEED
    });
    assert.equal(guestUpdate.status, 401);

    // Logged-in customer cannot update hero banners
    const custClient = new TestClient(baseUrl);
    await custClient.ensureCsrf();
    const custLogin = await custClient.request('POST', '/api/auth/login', {
      identifier: CUSTOMER_EMAIL,
      password: CUSTOMER_PASS
    });
    assert.equal(custLogin.status, 200);

    const custUpdate = await custClient.request('PUT', '/api/commerce/hero-banners', {
      slides: HERO_BANNERS_SEED
    });
    assert.equal(custUpdate.status, 403);
  });

  it('allows admin with products.manage to validate, update, persist, audit, and reset hero banners', async () => {
    const adminClient = new TestClient(baseUrl);
    await adminClient.ensureCsrf();
    const login = await adminClient.request('POST', '/api/admin/auth/login', {
      identifier: ADMIN_EMAIL,
      password: ADMIN_PASS
    });
    assert.equal(login.status, 200);

    // Reject unsafe image payload
    const invalidRes = await adminClient.request('PUT', '/api/commerce/hero-banners', {
      slides: [
        {
          id: 'hero-bad',
          badge: 'BAD',
          title: 'Malicious Slide',
          subtitle: 'Should be rejected',
          cta: 'Click',
          category: 'all',
          image: 'javascript:alert(1)',
          isActive: true,
          sortOrder: 0
        }
      ]
    });
    assert.equal(invalidRes.status, 400);

    // Update hero banners with valid payload
    const newSlides = [
      {
        id: 'hero-eid-campaign',
        badge: 'EID COLLECTION 2026',
        title: 'Festive Luxury Panjabi & Tech Drop',
        subtitle: 'Exclusive 15% cashback via bKash and Nagad EPS checkout.',
        cta: 'Explore Collection',
        category: 'mens-fashion',
        image: 'preset:prodMensPanjabi',
        isActive: true,
        sortOrder: 0
      },
      {
        id: 'hero-external-banner',
        badge: 'FLASH PROMO',
        title: 'Verified Partner Electronics',
        subtitle: 'Up to 40% off flagship wearables with same-day Dhaka delivery.',
        cta: 'Shop Gadgets',
        category: 'electronics',
        image: 'https://cdn.example.com/banners/electronics.jpg',
        isActive: false,
        sortOrder: 1
      }
    ];

    const updateRes = await adminClient.request('PUT', '/api/commerce/hero-banners', {
      slides: newSlides
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.data.slides.length, 2);
    assert.equal(updateRes.data.slides[0].title, 'Festive Luxury Panjabi & Tech Drop');
    assert.equal(updateRes.data.slides[1].isActive, false);

    // Public GET reflects updated banners
    const publicGet = await new TestClient(baseUrl).request('GET', '/api/commerce/hero-banners');
    assert.equal(publicGet.status, 200);
    assert.equal(publicGet.data.slides.length, 2);
    assert.equal(publicGet.data.slides[0].id, 'hero-eid-campaign');

    // Audit log recorded update
    const logsAfterUpdate = securityStore.listAuditLogs();
    assert.ok(logsAfterUpdate.some((l) => l.action === 'HERO_BANNERS_UPDATED'));

    // Reset hero banners back to seed defaults
    const resetRes = await adminClient.request('POST', '/api/commerce/hero-banners/reset');
    assert.equal(resetRes.status, 200);
    assert.equal(resetRes.data.slides.length, HERO_BANNERS_SEED.length);
    assert.equal(resetRes.data.slides[0].id, HERO_BANNERS_SEED[0].id);

    const logsAfterReset = securityStore.listAuditLogs();
    assert.ok(logsAfterReset.some((l) => l.action === 'HERO_BANNERS_RESET'));
  });
});
