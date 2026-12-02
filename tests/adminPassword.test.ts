import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../server/app.ts';
import { SecurityStore } from '../server/data/securityStore.ts';

class PasswordTestClient {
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

  clearAccessToken() {
    this.accessToken = null;
  }

  async request<T = any>(
    method: string,
    path: string,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<{ status: number; data: T }> {
    const headers: Record<string, string> = {
      'User-Agent': 'AdminPasswordTest/1.0',
      ...extraHeaders
    };
    if (this.cookies.size > 0) {
      headers.Cookie = Array.from(this.cookies.entries())
        .map(([k, v]) => `${k}=${v}`)
        .join('; ');
    }
    if (this.accessToken && !headers.Authorization) {
      headers.Authorization = `Bearer ${this.accessToken}`;
    }
    const csrf = this.cookies.get('thesteps_csrf');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase()) && csrf && !headers['X-CSRF-Token']) {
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

describe('Admin Password Setup, Reset & Team Credential Management', () => {
  let server: http.Server;
  let baseUrl = '';
  let store: SecurityStore;
  const savedBootstrapEnvPass = process.env.SUPERADMIN_BOOTSTRAP_PASSWORD;

  before(async () => {
    delete process.env.SUPERADMIN_BOOTSTRAP_PASSWORD;
    store = new SecurityStore({
      persistPath: null
    });

    const { app } = createApp({
      store,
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
    if (savedBootstrapEnvPass !== undefined) {
      process.env.SUPERADMIN_BOOTSTRAP_PASSWORD = savedBootstrapEnvPass;
    }
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('supports one-time first-run initial admin password setup and permanently locks once claimed', async () => {
    const client = new PasswordTestClient(baseUrl);
    await client.ensureCsrf();

    const statusBefore = await client.request('GET', '/api/admin/auth/bootstrap-status');
    assert.equal(statusBefore.status, 200);
    assert.equal(statusBefore.data.needsInitialPasswordSetup, true);
    assert.equal(statusBefore.data.adminEmail, 'faruk017@gmail.com');

    // Weak password rejected
    const weakAttempt = await client.request('POST', '/api/admin/auth/setup-initial-password', {
      newPassword: 'short'
    });
    assert.equal(weakAttempt.status, 400);
    assert.equal(weakAttempt.data.error, 'WEAK_PASSWORD');

    // Valid strong password succeeds
    const ownerPass = 'SummitHarbor!Vault#9042';
    const setupOk = await client.request('POST', '/api/admin/auth/setup-initial-password', {
      newPassword: ownerPass
    });
    assert.equal(setupOk.status, 201);
    assert.equal(setupOk.data.success, true);

    // Bootstrap status now false and repeat claim returns 409
    const statusAfter = await client.request('GET', '/api/admin/auth/bootstrap-status');
    assert.equal(statusAfter.status, 200);
    assert.equal(statusAfter.data.needsInitialPasswordSetup, false);

    const repeatClaim = await client.request('POST', '/api/admin/auth/setup-initial-password', {
      newPassword: 'AnotherStrong!Password#9911'
    });
    assert.equal(repeatClaim.status, 409);
    assert.equal(repeatClaim.data.error, 'INITIAL_PASSWORD_ALREADY_SET');

    // Owner can now sign in at /api/admin/auth/login with the configured password
    const loginRes = await client.request('POST', '/api/admin/auth/login', {
      identifier: 'faruk017@gmail.com',
      password: ownerPass
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.data.authenticated, true);
    assert.equal(loginRes.data.user.hasPassword, true);
  });

  it('supports admin password reset flow and revokes prior admin sessions', async () => {
    const adminClient = new PasswordTestClient(baseUrl);
    await adminClient.ensureCsrf();
    const firstPass = 'SummitHarbor!Vault#9042';

    const loginRes = await adminClient.request('POST', '/api/admin/auth/login', {
      identifier: 'faruk017@gmail.com',
      password: firstPass
    });
    assert.equal(loginRes.status, 200);

    // Issue admin password reset token
    const forgotRes = await adminClient.request('POST', '/api/admin/auth/forgot-password', {
      identifier: 'faruk017@gmail.com'
    });
    assert.equal(forgotRes.status, 200);
    assert.ok(forgotRes.data.resetTokenPreview);
    const token = forgotRes.data.resetTokenPreview;

    // Validate token
    const validateRes = await adminClient.request(
      'GET',
      `/api/auth/reset-password/validate?token=${encodeURIComponent(token)}`
    );
    assert.equal(validateRes.status, 200);
    assert.equal(validateRes.data.valid, true);
    assert.equal(validateRes.data.isPrivileged, true);

    // Apply reset password
    const rotatedPass = 'AlpineCedar!Compass#7718';
    const resetRes = await adminClient.request('POST', '/api/auth/reset-password', {
      token,
      newPassword: rotatedPass
    });
    assert.equal(resetRes.status, 200);
    assert.equal(resetRes.data.success, true);

    // Prior session must be revoked
    const meAfterReset = await adminClient.request('GET', '/api/admin/auth/me');
    assert.equal(meAfterReset.status, 401);

    // Sign in with new password succeeds
    adminClient.clearAccessToken();
    const relogin = await adminClient.request('POST', '/api/admin/auth/login', {
      identifier: 'faruk017@gmail.com',
      password: rotatedPass
    });
    assert.equal(relogin.status, 200);
    assert.equal(relogin.data.authenticated, true);
  });

  it('allows superadmin to assign subordinate password, enforces hierarchy & password history, and revokes target sessions', async () => {
    const superClient = new PasswordTestClient(baseUrl);
    await superClient.ensureCsrf();
    const superLogin = await superClient.request('POST', '/api/admin/auth/login', {
      identifier: 'faruk017@gmail.com',
      password: 'AlpineCedar!Compass#7718'
    });
    assert.equal(superLogin.status, 200);
    const superUid = superLogin.data.user.uid;

    // Create a subordinate administrator
    const adminInitialPass = 'CanyonRiver!Beacon#4401';
    const createAdmin = await superClient.request('POST', '/api/admin/users', {
      mode: 'direct',
      fullName: 'Ops Manager',
      username: 'ops_manager_1',
      email: 'ops.manager@thesteps.test',
      password: adminInitialPass,
      roleIds: ['role_administrator'],
      accountStatus: 'active'
    });
    assert.equal(createAdmin.status, 201);
    const targetAdminUid = createAdmin.data.user.uid;

    // Subordinate admin signs in
    const subClient = new PasswordTestClient(baseUrl);
    await subClient.ensureCsrf();
    const subLogin = await subClient.request('POST', '/api/admin/auth/login', {
      identifier: 'ops.manager@thesteps.test',
      password: adminInitialPass
    });
    assert.equal(subLogin.status, 200);

    // Subordinate admin cannot set SuperAdmin password (hierarchy protection)
    const escalationAttempt = await subClient.request('POST', `/api/admin/users/${superUid}/set-password`, {
      newPassword: 'Attempt!Override#8821'
    });
    assert.equal(escalationAttempt.status, 403);
    assert.equal(escalationAttempt.data.error, 'FORBIDDEN_HIERARCHY');

    // SuperAdmin cannot use set-password on self
    const selfAttempt = await superClient.request('POST', `/api/admin/users/${superUid}/set-password`, {
      newPassword: 'SelfAttempt!Pass#8821'
    });
    assert.equal(selfAttempt.status, 400);
    assert.equal(selfAttempt.data.error, 'SELF_PASSWORD_USE_PROFILE');

    // Password history check: cannot reassign subordinate's current password
    const reuseAttempt = await superClient.request('POST', `/api/admin/users/${targetAdminUid}/set-password`, {
      newPassword: adminInitialPass
    });
    assert.equal(reuseAttempt.status, 400);
    assert.equal(reuseAttempt.data.error, 'PASSWORD_REUSE_FORBIDDEN');

    // SuperAdmin sets a new password for subordinate admin
    const adminNewPass = 'GlacierPine!Harbor#5539';
    const setRes = await superClient.request('POST', `/api/admin/users/${targetAdminUid}/set-password`, {
      newPassword: adminNewPass
    });
    assert.equal(setRes.status, 200);
    assert.equal(setRes.data.success, true);
    assert.equal(setRes.data.revokedSessions, 1);

    // Subordinate's prior session must be revoked
    const subMeAfter = await subClient.request('GET', '/api/admin/auth/me');
    assert.equal(subMeAfter.status, 401);

    // Subordinate signs in with new password assigned by SuperAdmin
    subClient.clearAccessToken();
    const subRelogin = await subClient.request('POST', '/api/admin/auth/login', {
      identifier: 'ops.manager@thesteps.test',
      password: adminNewPass
    });
    assert.equal(subRelogin.status, 200);
    assert.equal(subRelogin.data.authenticated, true);
  });
});
