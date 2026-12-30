import crypto from 'node:crypto';
import { Router, type NextFunction, type Response } from 'express';
import { z } from 'zod';
import { CommerceStore } from '../data/commerceStore.ts';
import { SecurityStore } from '../data/securityStore.ts';
import {
  createAuthMiddleware,
  extractAccessToken,
  getClientIp,
  getUserAgent,
  validateCsrfToken,
  type AuthContextRequest
} from '../middleware/authMiddleware.ts';
import { verifyJwt } from '../security/crypto.ts';
import { isValidHeroBannerImageUrl } from '../../src/utils/heroBannerUtils.ts';
import type { HeroBannerSlide, OrderStatus, PaymentMethod, ReturnStatus, StoreCategory } from '../../src/types/index.ts';

const PaymentMethodEnum = z.enum([
  'bkash',
  'nagad',
  'rocket',
  'ok_wallet',
  'meghna_pay',
  'sheba_pay',
  'islamic_wallet',
  'upay',
  'tap',
  'mcash',
  'visa',
  'mastercard',
  'amex',
  'dbbl_visa',
  'dbbl_master',
  'card',
  'southeast_bank',
  'meghna_bank',
  'islami_bank',
  'al_arafah_bank',
  'sonali',
  'bank_transfer',
  'cod'
]);

const CartItemSchema = z.object({
  productId: z.string().min(1).max(128),
  productName: z.string().min(1).max(200),
  variantId: z.string().min(1).max(128),
  variantSku: z.string().min(1).max(128),
  size: z.string().min(1).max(64),
  color: z.string().min(1).max(100),
  image: z.string().max(500_000).optional().default(''),
  regularPrice: z.number().nonnegative(),
  discountedPrice: z.number().positive(),
  purchasePrice: z.number().nonnegative().optional().default(0),
  quantity: z.number().int().min(1).max(100),
  maxStock: z.number().int().nonnegative().optional().default(999),
  freeDelivery: z.boolean().optional()
});

const AddressSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(10).max(24),
  altPhone: z.string().trim().max(24).optional(),
  email: z.string().trim().max(200).optional().default('customer@thesteps.com.bd'),
  division: z.string().trim().min(2).max(60),
  district: z.string().trim().min(2).max(60),
  upazila: z.string().trim().min(2).max(80),
  detailedAddress: z.string().trim().min(4).max(400),
  postcode: z.string().trim().max(20).optional(),
  deliveryNotes: z.string().trim().max(300).optional()
});

export interface CommerceRoutesOptions {
  exposeDebugTokens?: boolean;
}

export function createCommerceRoutes(
  securityStore: SecurityStore,
  commerceStore: CommerceStore,
  options: CommerceRoutesOptions = {}
): Router {
  const router = Router();
  const { authenticateUser, authenticateAdmin, requirePermission } = createAuthMiddleware(securityStore);
  const exposeOtp = options.exposeDebugTokens ?? process.env.NODE_ENV !== 'production';

  const attachOptionalUser = (req: AuthContextRequest, _res: Response, next: NextFunction): void => {
    const token = extractAccessToken(req);
    const claims = verifyJwt(token);
    if (claims && claims.type === 'access') {
      const session = securityStore.findSessionById(claims.sid);
      const user = session && !session.revokedAt ? securityStore.findUserById(claims.sub) : undefined;
      if (user && user.status === 'active') {
        req.authUser = user;
        req.authSession = session;
        req.authRoles = securityStore.getUserRoles(user.id);
        req.authPermissions = securityStore.getEffectivePermissions(user.id);
      }
    }
    next();
  };

  const HeroBannerSlideSchema = z.object({
    id: z.string().trim().min(1).max(80),
    badge: z.string().trim().min(1).max(80),
    title: z.string().trim().min(2).max(160),
    subtitle: z.string().trim().max(320).default(''),
    cta: z.string().trim().min(1).max(50),
    category: z.string().trim().min(1).max(80),
    image: z.string().trim().refine(isValidHeroBannerImageUrl, {
      message: 'Banner image must be an http(s) URL, preset key, or safe raster data URL.'
    }),
    isActive: z.boolean().default(true),
    sortOrder: z.number().int().min(0).max(50).optional().default(0)
  });

  // Public storefront Hero Banner slides
  router.get('/hero-banners', (_req, res) => {
    res.json({ slides: commerceStore.getHeroBanners() });
  });

  // Admin: update storefront Hero Banner slides
  router.put(
    '/hero-banners',
    validateCsrfToken,
    authenticateAdmin,
    requirePermission('products.manage'),
    (req: AuthContextRequest, res) => {
      const parsed = z
        .object({
          slides: z.array(HeroBannerSlideSchema).min(1).max(10)
        })
        .safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'Please provide valid hero banner slide details (at least 1 active slide with a valid image).',
          details: parsed.error.flatten()
        });
        return;
      }

      const previousSlides = commerceStore.getHeroBanners();
      const updated = commerceStore.updateHeroBanners(parsed.data.slides as HeroBannerSlide[]);

      securityStore.recordAuditLog({
        userId: req.authUser?.id || null,
        action: 'HERO_BANNERS_UPDATED',
        module: 'Storefront',
        targetRecordId: 'hero-banners',
        previousValue: { slideCount: previousSlides.length },
        newValue: {
          slideCount: updated.length,
          activeCount: updated.filter((s) => s.isActive).length
        },
        ipAddress: getClientIp(req),
        userAgent: getUserAgent(req),
        result: 'success',
        additionalContext: `Updated ${updated.length} storefront hero banner slide(s) (${updated.filter((s) => s.isActive).length} active)`
      });

      res.json({ slides: updated });
    }
  );

  // Admin: reset Hero Banner slides to defaults
  router.post(
    '/hero-banners/reset',
    validateCsrfToken,
    authenticateAdmin,
    requirePermission('products.manage'),
    (req: AuthContextRequest, res) => {
      const slides = commerceStore.resetHeroBanners();

      securityStore.recordAuditLog({
        userId: req.authUser?.id || null,
        action: 'HERO_BANNERS_RESET',
        module: 'Storefront',
        targetRecordId: 'hero-banners',
        ipAddress: getClientIp(req),
        userAgent: getUserAgent(req),
        result: 'success',
        additionalContext: 'Reset storefront hero banners to default campaign slides'
      });

      res.json({ slides });
    }
  );

  // Public storefront categories
  const StoreCategorySchema = z.object({
    id: z.string().trim().min(1).max(64),
    name: z.string().trim().min(2).max(80),
    nameBn: z.string().trim().max(80).optional().default(''),
    icon: z.string().trim().min(1).max(40).optional().default('Tag'),
    description: z.string().trim().max(200).optional().default(''),
    isActive: z.boolean().default(true),
    isFeatured: z.boolean().default(false),
    sortOrder: z.number().int().min(0).max(100).optional().default(0)
  });

  router.get('/categories', (_req, res) => {
    res.json({ categories: commerceStore.getCategories() });
  });

  router.put(
    '/categories',
    validateCsrfToken,
    authenticateAdmin,
    requirePermission('products.manage'),
    (req: AuthContextRequest, res) => {
      const parsed = z.object({ categories: z.array(StoreCategorySchema).min(1).max(50) }).safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid categories payload.', details: parsed.error.flatten() });
        return;
      }
      try {
        const categories = commerceStore.updateCategories(parsed.data.categories as StoreCategory[]);
        securityStore.recordAuditLog({
          userId: req.authUser?.id || null,
          action: 'CATEGORIES_UPDATED',
          module: 'Catalog',
          targetRecordId: 'categories',
          ipAddress: getClientIp(req),
          userAgent: getUserAgent(req),
          result: 'success',
          additionalContext: `Updated ${categories.length} store categories`
        });
        res.json({ categories });
      } catch (err: any) {
        res.status(err.status || 400).json({ error: err.code || 'CATEGORIES_UPDATE_FAILED', message: err.message });
      }
    }
  );

  // Public website settings
  const WebsiteSettingsSchema = z.object({
    siteName: z.string().trim().min(2).max(80).optional(),
    tagline: z.string().trim().max(160).optional(),
    announcementEnabled: z.boolean().optional(),
    announcementText: z.string().trim().max(240).optional(),
    supportPhone: z.string().trim().min(6).max(32).optional(),
    supportPhoneHours: z.string().trim().max(80).optional(),
    supportEmail: z.string().trim().email().max(160).optional(),
    address: z.string().trim().max(240).optional(),
    currencySymbol: z.string().trim().min(1).max(6).optional(),
    insideDhakaShippingFee: z.number().min(0).max(10000).optional(),
    outsideDhakaShippingFee: z.number().min(0).max(10000).optional(),
    freeDeliveryThreshold: z.number().min(0).max(500000).optional(),
    taxRatePercent: z.number().min(0).max(30).optional(),
    facebookUrl: z.string().trim().max(300).refine((v) => !v || /^https?:\/\//i.test(v), 'Must be an http(s) URL').optional(),
    instagramUrl: z.string().trim().max(300).refine((v) => !v || /^https?:\/\//i.test(v), 'Must be an http(s) URL').optional(),
    whatsappNumber: z.string().trim().max(20).optional(),
    footerCopyright: z.string().trim().max(160).optional(),
    locale: z.enum(['en', 'bn']).optional(),
    timezone: z.string().trim().max(64).optional(),
    dateFormat: z.string().trim().max(32).optional(),
    paymentConfig: z
      .object({
        merchantAccount: z.object({
          merchantName: z.string().trim().min(2).max(120),
          merchantId: z.string().trim().max(64),
          businessCategory: z.string().trim().max(80),
          settlementEmail: z.string().trim().refine((v) => !v || z.string().email().safeParse(v).success, 'Must be a valid email'),
          enabled: z.boolean()
        }),
        paymentGateway: z.object({
          provider: z.enum(['eps', 'sslcommerz', 'shurjopay', 'aamarpay', 'sonali_bank', 'manual']),
          displayName: z.string().trim().min(2).max(100),
          mode: z.enum(['sandbox', 'live']),
          storeId: z.string().trim().max(80),
          callbackBaseUrl: z.string().trim().max(300).refine((v) => !v || /^https?:\/\//i.test(v), 'Must be an http(s) URL'),
          enabled: z.boolean()
        }),
        digitalAccounts: z
          .array(
            z.object({
              id: z.string().trim().min(1).max(64),
              provider: z.enum(['bkash', 'nagad', 'rocket', 'upay', 'cellfin', 'tap', 'okwallet']),
              accountType: z.enum(['agent', 'merchant', 'personal']),
              accountNumber: z.string().trim().min(6).max(20),
              accountLabel: z.string().trim().max(80),
              instructions: z.string().trim().max(240),
              enabled: z.boolean()
            })
          )
          .max(20),
        bankAccounts: z
          .array(
            z.object({
              id: z.string().trim().min(1).max(64),
              bankName: z.string().trim().min(2).max(120),
              branchName: z.string().trim().max(120),
              accountName: z.string().trim().min(2).max(120),
              accountNumber: z.string().trim().min(4).max(48),
              routingNumber: z.string().trim().max(24),
              swiftCode: z.string().trim().max(16).optional(),
              accountType: z.enum(['corporate', 'current', 'savings']),
              onlineBankingEnabled: z.boolean(),
              enabled: z.boolean()
            })
          )
          .max(15)
      })
      .optional(),
    printSetup: z
      .object({
        printerName: z.string().trim().min(1).max(100),
        printerType: z.enum(['laser', 'inkjet', 'thermal_pos']),
        defaultFormat: z.enum(['a4', 'a4-landscape', 'thermal']),
        receiptWidthMm: z.union([z.literal(58), z.literal(80)]),
        marginMm: z.number().int().min(2).max(25),
        copies: z.number().int().min(1).max(10),
        defaultAction: z.enum(['direct_print', 'open_pdf']),
        showSku: z.boolean(),
        showTax: z.boolean(),
        showFooter: z.boolean(),
        autoPrintPdf: z.boolean(),
        invoiceFooterNote: z.string().trim().max(240)
      })
      .optional()
  });

  router.get('/settings', (_req, res) => {
    res.json({ settings: commerceStore.getWebsiteSettings() });
  });

  router.put(
    '/settings',
    validateCsrfToken,
    authenticateAdmin,
    requirePermission('products.manage'),
    (req: AuthContextRequest, res) => {
      const parsed = z.object({ settings: WebsiteSettingsSchema }).safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid website settings payload.', details: parsed.error.flatten() });
        return;
      }
      const settings = commerceStore.updateWebsiteSettings(parsed.data.settings);
      securityStore.recordAuditLog({
        userId: req.authUser?.id || null,
        action: 'WEBSITE_SETTINGS_UPDATED',
        module: 'Settings',
        targetRecordId: 'website-settings',
        ipAddress: getClientIp(req),
        userAgent: getUserAgent(req),
        result: 'success',
        additionalContext: `Updated website settings (${settings.siteName})`
      });
      res.json({ settings });
    }
  );

  // Customer Support Messages (public submit, admin inbox management)
  router.post('/support-messages', validateCsrfToken, (req, res) => {
    const parsed = z
      .object({
        name: z.string().trim().min(2).max(120),
        email: z.string().trim().email().max(180),
        phone: z.string().trim().max(32).optional(),
        subject: z.string().trim().min(3).max(140),
        orderNumber: z.string().trim().max(48).optional(),
        message: z.string().trim().min(10).max(2000)
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Please fill out all required support message fields.', details: parsed.error.flatten() });
      return;
    }
    const ticket = commerceStore.addSupportMessage(parsed.data);
    res.status(201).json({ ticket });
  });

  router.get('/support-messages', authenticateAdmin, requirePermission('orders.manage'), (_req, res) => {
    res.json({ messages: commerceStore.getSupportMessages() });
  });

  router.patch(
    '/support-messages/:id',
    validateCsrfToken,
    authenticateAdmin,
    requirePermission('orders.manage'),
    (req: AuthContextRequest, res) => {
      const parsed = z
        .object({
          status: z.enum(['open', 'in_progress', 'resolved']),
          adminNote: z.string().max(500).optional()
        })
        .safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid ticket update payload.' });
        return;
      }
      try {
        const ticket = commerceStore.updateSupportMessageStatus(
          req.params.id,
          parsed.data.status,
          parsed.data.adminNote
        );
        res.json({ ticket });
      } catch (err: any) {
        res.status(err.status || 400).json({ error: err.code || 'TICKET_UPDATE_FAILED', message: err.message });
      }
    }
  );

  // Return & Refund Requests (customer submit/track, admin manage)
  router.post('/returns', validateCsrfToken, attachOptionalUser, (req: AuthContextRequest, res) => {
    const parsed = z
      .object({
        orderNumber: z.string().trim().min(4).max(48),
        customerName: z.string().trim().max(120).optional(),
        customerEmail: z.string().trim().email().max(180).optional(),
        customerPhone: z.string().trim().max(32).optional(),
        reason: z.string().trim().min(3).max(140),
        resolution: z.enum(['refund', 'exchange', 'store_credit']).default('refund'),
        details: z.string().trim().min(10).max(1500),
        refundMethod: z.string().trim().max(60).optional()
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Please provide a valid order number, reason, and detailed explanation.',
        details: parsed.error.flatten()
      });
      return;
    }
    try {
      const returnRequest = commerceStore.submitReturnRequest({
        userId: req.authUser?.id || 'guest-cust',
        ...parsed.data
      });
      securityStore.recordAuditLog({
        userId: req.authUser?.id || null,
        action: 'RETURN_REQUESTED',
        module: 'Returns',
        targetRecordId: returnRequest.returnNumber,
        ipAddress: getClientIp(req),
        userAgent: getUserAgent(req),
        result: 'success',
        additionalContext: `Return ${returnRequest.returnNumber} created for ${returnRequest.orderNumber}`
      });
      res.status(201).json({ returnRequest });
    } catch (err: any) {
      res.status(err.status || 400).json({ error: err.code || 'RETURN_FAILED', message: err.message });
    }
  });

  router.get('/returns/mine', authenticateUser, (req: AuthContextRequest, res) => {
    const returns = commerceStore.getReturnRequestsForUser(
      req.authUser!.id,
      req.authUser!.email,
      req.authUser!.phoneNumber
    );
    res.json({ returns });
  });

  router.get('/returns/track/:query', (req, res) => {
    const found = commerceStore.trackReturnRequest(String(req.params.query || ''));
    if (!found) {
      res.status(404).json({ error: 'RETURN_NOT_FOUND', message: 'No matching return request found.' });
      return;
    }
    res.json({ returnRequest: found });
  });

  router.get('/returns', authenticateAdmin, requirePermission('orders.manage'), (_req, res) => {
    res.json({ returns: commerceStore.getReturnRequests() });
  });

  router.patch(
    '/returns/:id',
    validateCsrfToken,
    authenticateAdmin,
    requirePermission('orders.manage'),
    (req: AuthContextRequest, res) => {
      const parsed = z
        .object({
          status: z.enum(['requested', 'reviewing', 'approved', 'pickup_scheduled', 'refunded', 'rejected']),
          adminNote: z.string().max(500).optional()
        })
        .safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid return update payload.' });
        return;
      }
      try {
        const returnRequest = commerceStore.updateReturnRequestStatus(
          req.params.id,
          parsed.data.status as ReturnStatus,
          parsed.data.adminNote,
          req.authUser?.fullName || req.authUser?.email || 'Admin'
        );
        securityStore.recordAuditLog({
          userId: req.authUser?.id || null,
          action: 'RETURN_STATUS_UPDATED',
          module: 'Returns',
          targetRecordId: returnRequest.returnNumber,
          ipAddress: getClientIp(req),
          userAgent: getUserAgent(req),
          result: 'success',
          additionalContext: `Return ${returnRequest.returnNumber} updated to ${returnRequest.status}`
        });
        res.json({ returnRequest });
      } catch (err: any) {
        res.status(err.status || 400).json({ error: err.code || 'RETURN_UPDATE_FAILED', message: err.message });
      }
    }
  );

  // Coupons CRUD
  router.get('/coupons', (_req, res) => {
    res.json({ coupons: commerceStore.getCoupons() });
  });

  const CouponCreateSchema = z.object({
    code: z.string().trim().min(2).max(40),
    title: z.string().trim().max(120).optional(),
    shopName: z.string().trim().max(100).optional(),
    discountType: z.enum(['percentage', 'fixed']),
    discountValue: z.number().positive().max(100000),
    minOrderAmount: z.number().min(0).max(500000).default(0),
    maxDiscount: z.number().positive().max(100000).optional(),
    expiryDate: z.string().trim().min(4).max(32),
    usageLimit: z.number().int().min(0).max(1000000).default(100),
    isActive: z.boolean().default(true),
    terms: z.string().trim().max(300).optional()
  });

  router.post(
    '/coupons',
    validateCsrfToken,
    authenticateAdmin,
    requirePermission('products.manage'),
    (req: AuthContextRequest, res) => {
      const parsed = CouponCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid coupon details.', details: parsed.error.flatten() });
        return;
      }
      try {
        const coupon = commerceStore.addCoupon(parsed.data);
        securityStore.recordAuditLog({
          userId: req.authUser?.id || null,
          action: 'COUPON_CREATED',
          module: 'Promotions',
          targetRecordId: coupon.code,
          ipAddress: getClientIp(req),
          userAgent: getUserAgent(req),
          result: 'success',
          additionalContext: `Created coupon ${coupon.code}`
        });
        res.status(201).json({ coupon });
      } catch (err: any) {
        res.status(err.status || 400).json({ error: err.code || 'COUPON_CREATE_FAILED', message: err.message });
      }
    }
  );

  router.patch(
    '/coupons/:id',
    validateCsrfToken,
    authenticateAdmin,
    requirePermission('products.manage'),
    (req: AuthContextRequest, res) => {
      const parsed = CouponCreateSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid coupon update payload.', details: parsed.error.flatten() });
        return;
      }
      try {
        const coupon = commerceStore.updateCoupon(req.params.id, parsed.data);
        res.json({ coupon });
      } catch (err: any) {
        res.status(err.status || 400).json({ error: err.code || 'COUPON_UPDATE_FAILED', message: err.message });
      }
    }
  );

  router.delete(
    '/coupons/:id',
    validateCsrfToken,
    authenticateAdmin,
    requirePermission('products.manage'),
    (req: AuthContextRequest, res) => {
      const deleted = commerceStore.deleteCoupon(req.params.id);
      if (!deleted) {
        res.status(404).json({ error: 'COUPON_NOT_FOUND', message: 'Coupon not found.' });
        return;
      }
      res.json({ deleted: true });
    }
  );

  // Validate voucher against server rules
  router.post('/coupons/validate', validateCsrfToken, (req, res) => {
    const parsed = z
      .object({
        code: z.string().trim().min(2).max(40),
        subtotal: z.number().nonnegative()
      })
      .safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid voucher validation payload.' });
      return;
    }

    const result = commerceStore.validateCoupon(parsed.data.code, parsed.data.subtotal);
    if (!result.valid) {
      res.status(400).json({ error: 'INVALID_COUPON', message: result.error || 'Voucher is invalid.' });
      return;
    }
    res.json({ valid: true, coupon: result.coupon, discount: result.discount });
  });

  // Initiate EPS payment session (computes authoritative payable total & creates invoice SD-26-...)
  router.post('/payments/initiate', validateCsrfToken, attachOptionalUser, (req: AuthContextRequest, res) => {
    const schema = z.object({
      paymentMethod: PaymentMethodEnum,
      items: z.array(CartItemSchema).min(1).max(50),
      division: z.string().trim().min(2).max(60).default('Dhaka'),
      couponCode: z.string().trim().max(40).optional(),
      customerName: z.string().trim().min(2).max(120),
      contactNumber: z.string().trim().min(10).max(24),
      email: z.string().trim().max(200).optional().default('customer@thesteps.com.bd'),
      emiPlan: z.enum(['full', '3m', '6m', '12m']).optional()
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Invalid payment initiation details.',
        details: parsed.error.flatten()
      });
      return;
    }

    try {
      const session = commerceStore.initiatePaymentSession({
        userId: req.authUser?.id || 'guest-cust',
        paymentMethod: parsed.data.paymentMethod as PaymentMethod,
        items: parsed.data.items,
        division: parsed.data.division,
        couponCode: parsed.data.couponCode,
        customerName: parsed.data.customerName,
        contactNumber: parsed.data.contactNumber,
        email: parsed.data.email,
        emiPlan: parsed.data.emiPlan
      });

      res.status(201).json({
        paymentSessionId: session.id,
        orderNumber: session.orderNumber,
        paymentMethod: session.paymentMethod,
        gatewayFlow: session.gatewayFlow,
        subtotal: session.subtotal,
        discount: session.discount,
        shippingFee: session.shippingFee,
        amount: session.amount,
        emiPlan: session.emiPlan,
        expiresAt: session.expiresAt,
        ...(exposeOtp ? { debugOtp: session.otpCode } : {})
      });
    } catch (err: any) {
      res.status(err.status || 400).json({
        error: err.code || 'PAYMENT_INITIATION_FAILED',
        message: err.message || 'Unable to initiate payment session.'
      });
    }
  });

  // Resend 6-digit verification OTP for active payment session
  router.post('/payments/resend-otp', validateCsrfToken, (req, res) => {
    const parsed = z.object({ paymentSessionId: z.string().min(5).max(100) }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid payment session identifier.' });
      return;
    }
    try {
      const session = commerceStore.resendPaymentOtp(parsed.data.paymentSessionId);
      res.json({
        paymentSessionId: session.id,
        resent: true,
        ...(exposeOtp ? { debugOtp: session.otpCode } : {})
      });
    } catch (err: any) {
      res.status(err.status || 400).json({
        error: err.code || 'OTP_RESEND_FAILED',
        message: err.message || 'Could not resend OTP.'
      });
    }
  });

  // Authorize EPS payment session (MFS / Luhn Card + 3DS / iBanking / Corporate Bank Slip)
  router.post('/payments/authorize', validateCsrfToken, (req, res) => {
    const schema = z.object({
      paymentSessionId: z.string().min(5).max(100),
      paymentMethod: PaymentMethodEnum,
      walletNumber: z.string().max(24).optional(),
      acceptedTos: z.boolean().optional(),
      otp: z.string().max(12).optional(),
      pin: z.string().max(12).optional(),
      cardHolder: z.string().max(120).optional(),
      cardNumber: z.string().max(32).optional(),
      cardExpiry: z.string().max(10).optional(),
      cardCvv: z.string().max(6).optional(),
      emiPlan: z.enum(['full', '3m', '6m', '12m']).optional(),
      bankUserId: z.string().max(100).optional(),
      bankPass: z.string().max(100).optional(),
      bankRef: z.string().max(100).optional(),
      slipAttached: z.boolean().optional()
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid payment authorization payload.' });
      return;
    }

    try {
      const { session, paymentStatus } = commerceStore.authorizePaymentSession({
        sessionId: parsed.data.paymentSessionId,
        paymentMethod: parsed.data.paymentMethod as PaymentMethod,
        walletNumber: parsed.data.walletNumber,
        acceptedTos: parsed.data.acceptedTos,
        otp: parsed.data.otp,
        pin: parsed.data.pin,
        cardHolder: parsed.data.cardHolder,
        cardNumber: parsed.data.cardNumber,
        cardExpiry: parsed.data.cardExpiry,
        cardCvv: parsed.data.cardCvv,
        emiPlan: parsed.data.emiPlan,
        bankUserId: parsed.data.bankUserId,
        bankPass: parsed.data.bankPass,
        bankRef: parsed.data.bankRef,
        slipAttached: parsed.data.slipAttached
      });

      res.json({
        paymentSessionId: session.id,
        orderNumber: session.orderNumber,
        transactionId: session.transactionId,
        paymentStatus,
        amount: session.amount,
        emiPlan: session.emiPlan,
        authorizedAt: session.authorizedAt
      });
    } catch (err: any) {
      res.status(err.status || 400).json({
        error: err.code || 'PAYMENT_AUTHORIZATION_FAILED',
        message: err.message || 'Payment authorization declined.'
      });
    }
  });

  // Cancel active EPS payment session cleanly
  router.post('/payments/cancel', validateCsrfToken, (req, res) => {
    const parsed = z.object({ paymentSessionId: z.string().min(5).max(100) }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid payment session identifier.' });
      return;
    }
    const cancelled = commerceStore.cancelPaymentSession(parsed.data.paymentSessionId);
    res.json({ cancelled: Boolean(cancelled), status: cancelled?.status || 'not_found' });
  });

  // Create order (verifies EPS session or COD, recomputes totals, deducts stock idempotently)
  router.post('/orders', validateCsrfToken, attachOptionalUser, (req: AuthContextRequest, res) => {
    const schema = z.object({
      customerName: z.string().trim().min(2).max(120),
      contactNumber: z.string().trim().min(10).max(24),
      email: z.string().trim().max(200).optional().default('customer@thesteps.com.bd'),
      shippingAddress: AddressSchema,
      billingAddress: AddressSchema,
      items: z.array(CartItemSchema).min(1).max(50),
      couponCode: z.string().trim().max(40).optional(),
      paymentMethod: PaymentMethodEnum,
      paymentSessionId: z.string().max(100).optional(),
      transactionId: z.string().max(100).optional(),
      remarks: z.string().max(400).optional(),
      idempotencyKey: z.string().max(120).optional()
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Invalid order details.',
        details: parsed.error.flatten()
      });
      return;
    }

    try {
      const order = commerceStore.createOrder({
        userId: req.authUser?.id || 'guest-cust',
        customerName: parsed.data.customerName,
        contactNumber: parsed.data.contactNumber,
        email: parsed.data.email,
        shippingAddress: parsed.data.shippingAddress,
        billingAddress: parsed.data.billingAddress,
        items: parsed.data.items,
        couponCode: parsed.data.couponCode,
        paymentMethod: parsed.data.paymentMethod as PaymentMethod,
        paymentSessionId: parsed.data.paymentSessionId,
        transactionId: parsed.data.transactionId,
        remarks: parsed.data.remarks,
        idempotencyKey: parsed.data.idempotencyKey
      });

      // Automatically record/update customer profile in User Management
      securityStore.upsertCustomerFromOrder({
        email: order.email,
        fullName: order.customerName,
        phoneNumber: order.contactNumber,
        shippingAddress: order.shippingAddress as unknown as Record<string, unknown>
      });

      securityStore.recordAuditLog({
        userId: req.authUser?.id || null,
        action: 'ORDER_CREATED',
        module: 'Checkout',
        targetRecordId: order.orderNumber,
        ipAddress: getClientIp(req),
        userAgent: getUserAgent(req),
        result: 'success',
        additionalContext: `Order ${order.orderNumber} placed (${order.paymentMethod}, ${order.paymentStatus}) total ৳${order.grandTotal}`
      });

      res.status(201).json({ order });
    } catch (err: any) {
      res.status(err.status || 400).json({
        error: err.code || 'ORDER_CREATION_FAILED',
        message: err.message || 'Unable to create order.'
      });
    }
  });

  // Get authenticated user's order history
  router.get('/orders/mine', authenticateUser, (req: AuthContextRequest, res) => {
    const orders = commerceStore.listOrdersForUser(
      req.authUser!.id,
      req.authUser!.email,
      req.authUser!.phoneNumber
    );
    res.json({ orders });
  });

  // Public order tracking lookup
  router.get('/orders/track/:query', (req, res) => {
    const rawQuery = String(req.params.query || '');
    const order = commerceStore.trackOrder(rawQuery);
    if (!order) {
      res.status(404).json({ error: 'ORDER_NOT_FOUND', message: 'No matching order found.' });
      return;
    }
    res.json({ order });
  });

  // Admin status update
  router.patch(
    '/orders/:id/status',
    validateCsrfToken,
    authenticateAdmin,
    requirePermission('orders.manage'),
    (req: AuthContextRequest, res) => {
      const parsed = z
        .object({
          status: z.enum([
            'pending_payment',
            'paid',
            'confirmed',
            'processing',
            'packed',
            'shipped',
            'delivered',
            'cancelled',
            'returned',
            'refunded'
          ]),
          note: z.string().max(300).optional()
        })
        .safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid order status.' });
        return;
      }

      try {
        const order = commerceStore.updateOrderStatus(
          req.params.id,
          parsed.data.status as OrderStatus,
          req.authUser!.fullName || req.authUser!.email,
          parsed.data.note
        );
        res.json({ order });
      } catch (err: any) {
        res.status(err.status || 400).json({ error: err.code || 'ORDER_UPDATE_FAILED', message: err.message });
      }
    }
  );

  // Cancel order (owner or admin with orders.manage)
  router.post('/orders/:id/cancel', validateCsrfToken, attachOptionalUser, (req: AuthContextRequest, res) => {
    const parsed = z
      .object({
        reason: z.string().trim().min(2).max(300).default('Cancelled by requester')
      })
      .safeParse(req.body || {});

    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid cancellation request.' });
      return;
    }

    const order = commerceStore.getOrderById(req.params.id);
    if (!order) {
      res.status(404).json({ error: 'ORDER_NOT_FOUND', message: 'Order not found.' });
      return;
    }

    const isAdminUpdater = Boolean(
      req.authSession?.isAdminSession && req.authPermissions?.includes('orders.manage')
    );
    const isOrderOwner = Boolean(
      req.authUser &&
        (order.customerId === req.authUser.id ||
          order.email.toLowerCase() === req.authUser.email.toLowerCase())
    );

    if (!isAdminUpdater && !isOrderOwner && order.customerId !== 'guest-cust') {
      res.status(403).json({
        error: 'FORBIDDEN',
        message: 'You are not authorized to cancel this order.'
      });
      return;
    }

    try {
      const cancelled = commerceStore.cancelOrder(
        order.id,
        parsed.data.reason,
        req.authUser?.fullName || req.authUser?.email || 'Customer'
      );
      res.json({ order: cancelled });
    } catch (err: any) {
      res.status(err.status || 400).json({ error: err.code || 'CANCEL_FAILED', message: err.message });
    }
  });

  // ===== Expenses & Profit/Loss API (Module 12) =====
  const ExpenseCategoryEnum = z.enum([
    'Product Purchasing',
    'Marketing',
    'Delivery',
    'Packaging',
    'Employee Salary',
    'Office Rent',
    'Hosting',
    'Electricity',
    'Internet',
    'Other Expenses'
  ]);

  router.get('/expenses', authenticateAdmin, requirePermission('orders.manage'), (_req, res) => {
    res.json({ expenses: commerceStore.getExpenses() });
  });

  router.post('/expenses', validateCsrfToken, authenticateAdmin, requirePermission('orders.manage'), (req: AuthContextRequest, res) => {
    const parsed = z
      .object({
        category: ExpenseCategoryEnum,
        description: z.string().trim().min(2).max(240),
        amount: z.number().finite().min(0).max(50000000),
        paymentMethod: z.string().trim().min(2).max(60).default('bKash'),
        reference: z.string().trim().max(80).optional(),
        expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format')
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid expense details.', details: parsed.error.flatten() });
      return;
    }
    const expense = commerceStore.addExpense({
      ...parsed.data,
      createdBy: req.authUser?.fullName || req.authUser?.email || 'Admin'
    });
    securityStore.recordAuditLog({
      userId: req.authUser?.id || null,
      action: 'EXPENSE_CREATED',
      module: 'Finance',
      targetRecordId: expense.id,
      ipAddress: getClientIp(req),
      userAgent: getUserAgent(req),
      result: 'success',
      additionalContext: `Logged expense ${expense.category} ৳${expense.amount}`
    });
    res.status(201).json({ expense });
  });

  router.put('/expenses/:id', validateCsrfToken, authenticateAdmin, requirePermission('orders.manage'), (req: AuthContextRequest, res) => {
    const parsed = z
      .object({
        category: ExpenseCategoryEnum.optional(),
        description: z.string().trim().min(2).max(240).optional(),
        amount: z.number().finite().min(0).max(50000000).optional(),
        paymentMethod: z.string().trim().min(2).max(60).optional(),
        reference: z.string().trim().max(80).optional(),
        expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid expense update.' });
      return;
    }
    try {
      const expense = commerceStore.updateExpense(req.params.id, parsed.data);
      res.json({ expense });
    } catch (err: any) {
      res.status(err.status || 400).json({ error: err.code || 'EXPENSE_UPDATE_FAILED', message: err.message });
    }
  });

  router.delete('/expenses/:id', validateCsrfToken, authenticateAdmin, requirePermission('orders.manage'), (req: AuthContextRequest, res) => {
    const deleted = commerceStore.deleteExpense(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'EXPENSE_NOT_FOUND', message: 'Expense not found.' });
      return;
    }
    securityStore.recordAuditLog({
      userId: req.authUser?.id || null,
      action: 'EXPENSE_DELETED',
      module: 'Finance',
      targetRecordId: req.params.id,
      ipAddress: getClientIp(req),
      userAgent: getUserAgent(req),
      result: 'success',
      additionalContext: `Deleted expense ${req.params.id}`
    });
    res.json({ deleted: true });
  });

  router.get('/finance/profit-loss', authenticateAdmin, requirePermission('orders.manage'), (req, res) => {
    const startDate = typeof req.query.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.startDate) ? req.query.startDate : undefined;
    const endDate = typeof req.query.endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.endDate) ? req.query.endDate : undefined;
    res.json({ summary: commerceStore.getProfitLossSummary(startDate, endDate) });
  });

  // ===== Shipping & Courier Management API (Module 07) =====
  router.get('/couriers', authenticateAdmin, requirePermission('orders.manage'), (_req, res) => {
    res.json({ couriers: commerceStore.getCouriers() });
  });

  router.put('/couriers', validateCsrfToken, authenticateAdmin, requirePermission('orders.manage'), (req: AuthContextRequest, res) => {
    const parsed = z
      .object({
        couriers: z
          .array(
            z.object({
              id: z.string().trim().min(1).max(48),
              name: z.string().trim().min(2).max(100),
              insideDhakaCharge: z.number().finite().min(0).max(5000),
              outsideDhakaCharge: z.number().finite().min(0).max(10000),
              codChargePercent: z.number().finite().min(0).max(10),
              trackingUrlTemplate: z.string().trim().max(300).refine((v) => !v || /^https?:\/\//i.test(v), 'Must be an http(s) URL'),
              supportPhone: z.string().trim().max(32),
              enabled: z.boolean()
            })
          )
          .min(1)
          .max(25)
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid courier configuration.' });
      return;
    }
    const couriers = commerceStore.updateCouriers(parsed.data.couriers);
    res.json({ couriers });
  });

  router.get('/shipments', authenticateAdmin, requirePermission('orders.manage'), (_req, res) => {
    res.json({ shipments: commerceStore.getShipments() });
  });

  router.post('/shipments', validateCsrfToken, authenticateAdmin, requirePermission('orders.manage'), (req: AuthContextRequest, res) => {
    const parsed = z
      .object({
        orderNumber: z.string().trim().min(4).max(48),
        courierId: z.string().trim().min(1).max(48),
        trackingNumber: z.string().trim().min(3).max(64),
        shippingCost: z.number().finite().min(0).max(50000).optional(),
        notes: z.string().trim().max(300).optional()
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid shipment payload.' });
      return;
    }
    try {
      const shipment = commerceStore.createShipment(parsed.data);
      securityStore.recordAuditLog({
        userId: req.authUser?.id || null,
        action: 'SHIPMENT_ASSIGNED',
        module: 'Shipping',
        targetRecordId: shipment.trackingNumber,
        ipAddress: getClientIp(req),
        userAgent: getUserAgent(req),
        result: 'success',
        additionalContext: `Assigned ${shipment.courierName} (${shipment.trackingNumber}) to ${shipment.orderNumber}`
      });
      res.status(201).json({ shipment });
    } catch (err: any) {
      res.status(err.status || 400).json({ error: err.code || 'SHIPMENT_FAILED', message: err.message });
    }
  });

  router.patch('/shipments/:id', validateCsrfToken, authenticateAdmin, requirePermission('orders.manage'), (req: AuthContextRequest, res) => {
    const parsed = z
      .object({
        status: z.enum(['pending', 'assigned', 'picked_up', 'in_transit', 'out_for_delivery', 'delivered', 'failed', 'returned']).optional(),
        trackingNumber: z.string().trim().min(3).max(64).optional(),
        shippingCost: z.number().finite().min(0).max(50000).optional(),
        notes: z.string().trim().max(300).optional()
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid shipment update.' });
      return;
    }
    try {
      const shipment = commerceStore.updateShipment(req.params.id, parsed.data);
      res.json({ shipment });
    } catch (err: any) {
      res.status(err.status || 400).json({ error: err.code || 'SHIPMENT_UPDATE_FAILED', message: err.message });
    }
  });

  // ===== Product Reviews Moderation API (Module 14) =====
  router.get('/reviews', authenticateAdmin, requirePermission('products.manage'), (_req, res) => {
    res.json({ reviews: commerceStore.getProductReviews() });
  });

  router.post('/reviews', validateCsrfToken, attachOptionalUser, (req: AuthContextRequest, res) => {
    const parsed = z
      .object({
        productId: z.string().trim().min(1).max(64),
        productName: z.string().trim().min(2).max(160),
        customerName: z.string().trim().min(2).max(120),
        customerEmail: z.string().trim().email().max(180).optional(),
        rating: z.number().finite().min(1).max(5),
        title: z.string().trim().min(2).max(140),
        comment: z.string().trim().min(5).max(1500)
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Please provide a valid rating and review.' });
      return;
    }
    const review = commerceStore.addProductReview({
      ...parsed.data,
      customerEmail: parsed.data.customerEmail || req.authUser?.email
    });
    res.status(201).json({ review });
  });

  router.patch('/reviews/:id', validateCsrfToken, authenticateAdmin, requirePermission('products.manage'), (req: AuthContextRequest, res) => {
    const parsed = z
      .object({
        status: z.enum(['pending', 'approved', 'rejected']).optional(),
        adminReply: z.string().trim().max(600).optional()
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid review update.' });
      return;
    }
    try {
      const review = commerceStore.moderateProductReview(req.params.id, parsed.data);
      res.json({ review });
    } catch (err: any) {
      res.status(err.status || 400).json({ error: err.code || 'REVIEW_UPDATE_FAILED', message: err.message });
    }
  });

  router.delete('/reviews/:id', validateCsrfToken, authenticateAdmin, requirePermission('products.manage'), (req, res) => {
    const deleted = commerceStore.deleteProductReview(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'REVIEW_NOT_FOUND', message: 'Review not found.' });
      return;
    }
    res.json({ deleted: true });
  });

  // ===== SEO & Search Settings API (Module 19) =====
  router.get('/seo', (_req, res) => {
    res.json({ seo: commerceStore.getSeoSettings() });
  });

  router.put('/seo', validateCsrfToken, authenticateAdmin, requirePermission('products.manage'), (req: AuthContextRequest, res) => {
    const parsed = z
      .object({
        seo: z.object({
          metaTitle: z.string().trim().min(2).max(160),
          metaDescription: z.string().trim().max(320),
          canonicalBaseUrl: z.string().trim().max(300).refine((v) => !v || /^https?:\/\//i.test(v), 'Must be an http(s) URL'),
          ogImageUrl: z.string().trim().max(300).refine((v) => !v || /^https?:\/\//i.test(v), 'Must be an http(s) URL'),
          robotsIndex: z.boolean(),
          googleAnalyticsId: z.string().trim().max(64),
          searchConsoleVerification: z.string().trim().max(128),
          defaultKeywords: z.string().trim().max(500)
        })
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid SEO settings payload.' });
      return;
    }
    const seo = commerceStore.updateSeoSettings(parsed.data.seo);
    securityStore.recordAuditLog({
      userId: req.authUser?.id || null,
      action: 'SEO_SETTINGS_UPDATED',
      module: 'SEO',
      targetRecordId: 'seo-settings',
      ipAddress: getClientIp(req),
      userAgent: getUserAgent(req),
      result: 'success',
      additionalContext: `Updated SEO metadata (${seo.metaTitle})`
    });
    res.json({ seo });
  });

  // ===== Ephemeral Inline PDF Preview API (opens real PDF in browser tab, no download) =====
  const PDF_PREVIEW_TTL_MS = 5 * 60 * 1000;
  const PDF_PREVIEW_MAX_BYTES = 5 * 1024 * 1024;
  const PDF_PREVIEW_MAX_ENTRIES = 25;
  const pdfPreviewStore = new Map<string, { bytes: Buffer; fileName: string; expiresAt: number }>();

  const prunePdfPreviewStore = () => {
    const now = Date.now();
    for (const [key, entry] of pdfPreviewStore.entries()) {
      if (entry.expiresAt <= now) {
        pdfPreviewStore.delete(key);
      }
    }
    while (pdfPreviewStore.size > PDF_PREVIEW_MAX_ENTRIES) {
      const oldestKey = pdfPreviewStore.keys().next().value;
      if (!oldestKey) break;
      pdfPreviewStore.delete(oldestKey);
    }
  };

  router.post('/pdf-preview', validateCsrfToken, (req, res) => {
    prunePdfPreviewStore();
    const parsed = z
      .object({
        fileName: z.string().trim().min(1).max(140),
        pdfBase64: z.string().min(16).max(7_200_000)
      })
      .safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid PDF preview payload.' });
      return;
    }

    const base64Body = parsed.data.pdfBase64.replace(/^data:application\/pdf;base64,/i, '').replace(/\s+/g, '');
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64Body)) {
      res.status(400).json({ error: 'INVALID_PDF_ENCODING', message: 'PDF payload must be valid base64.' });
      return;
    }

    const pdfBytes = Buffer.from(base64Body, 'base64');
    if (pdfBytes.length < 5 || pdfBytes.length > PDF_PREVIEW_MAX_BYTES) {
      res.status(400).json({ error: 'INVALID_PDF_SIZE', message: 'PDF must be between 5 bytes and 5 MB.' });
      return;
    }
    // Verify genuine PDF file header (%PDF-)
    if (pdfBytes.subarray(0, 5).toString('ascii') !== '%PDF-') {
      res.status(400).json({ error: 'INVALID_PDF_HEADER', message: 'Uploaded content is not a valid PDF document.' });
      return;
    }

    const baseName = parsed.data.fileName
      .replace(/\.pdf$/i, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'document';
    const safeFileName = `${baseName}.pdf`;

    const token = crypto.randomBytes(24).toString('hex');
    pdfPreviewStore.set(token, {
      bytes: pdfBytes,
      fileName: safeFileName,
      expiresAt: Date.now() + PDF_PREVIEW_TTL_MS
    });
    prunePdfPreviewStore();

    res.status(201).json({
      url: `/api/commerce/pdf-preview/${token}`,
      fileName: safeFileName,
      expiresInSeconds: Math.round(PDF_PREVIEW_TTL_MS / 1000)
    });
  });

  router.get('/pdf-preview/:token', (req, res) => {
    prunePdfPreviewStore();
    const token = String(req.params.token || '');
    if (!/^[a-f0-9]{48}$/.test(token)) {
      res.status(400).json({ error: 'INVALID_TOKEN', message: 'Invalid PDF preview link.' });
      return;
    }

    const entry = pdfPreviewStore.get(token);
    if (!entry) {
      res.status(404).send('This PDF preview link has expired. Please click Open PDF or Print again.');
      return;
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${entry.fileName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Length', String(entry.bytes.length));
    res.status(200).send(entry.bytes);
  });

  return router;
}
