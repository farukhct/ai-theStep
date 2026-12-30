import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  CATEGORIES_SEED as INITIAL_CATEGORIES,
  COUPONS_SEED as INITIAL_COUPONS,
  DEFAULT_COURIERS,
  DEFAULT_PAYMENT_CONFIG,
  DEFAULT_PRINT_SETUP,
  DEFAULT_SEO_SETTINGS,
  DEFAULT_WEBSITE_SETTINGS,
  HERO_BANNERS_SEED as INITIAL_HERO_BANNERS,
  ORDERS_SEED as INITIAL_ORDERS,
  PRODUCTS_SEED as INITIAL_PRODUCTS
} from '../../src/config/commerceSeed.ts';
import { sanitizeHeroBannerImageUrl } from '../../src/utils/heroBannerUtils.ts';
import { dedupeProducts, isDuplicateOfAny } from '../../src/utils/productUniqueness.ts';
import type {
  BangladeshAddress,
  CartItem,
  Coupon,
  HeroBannerSlide,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  ReturnRequest,
  ReturnStatus,
  StoreCategory,
  SupportMessage,
  BankAccountConfig,
  CourierCompany,
  DigitalPaymentAccount,
  ExpenseCategory,
  ExpenseRecord,
  PaymentConfig,
  PrintSetupConfig,
  ProductReviewRecord,
  ProfitLossSummary,
  ReviewModerationStatus,
  SeoSettings,
  ShipmentRecord,
  ShipmentStatus,
  WebsiteSettings
} from '../../src/types/index.ts';

export type PaymentSessionStatus =
  | 'initiated'
  | 'authorized'
  | 'pending_verification'
  | 'cancelled'
  | 'expired'
  | 'consumed';

export interface PaymentSessionRecord {
  id: string;
  orderNumber: string;
  userId: string;
  paymentMethod: PaymentMethod;
  gatewayFlow: 'card' | 'ibanking' | 'mfs' | 'bank_slip' | 'cod';
  subtotal: number;
  discount: number;
  shippingFee: number;
  amount: number;
  couponCode?: string;
  emiPlan: 'full' | '3m' | '6m' | '12m';
  items: CartItem[];
  division: string;
  customerName: string;
  contactNumber: string;
  email: string;
  otpCode: string;
  status: PaymentSessionStatus;
  transactionId?: string;
  consumedOrderId?: string;
  bankRef?: string;
  slipAttached?: boolean;
  createdAt: string;
  expiresAt: string;
  authorizedAt?: string;
}

interface PersistedCommerceData {
  products: Product[];
  coupons: Coupon[];
  orders: Order[];
  paymentSessions: PaymentSessionRecord[];
  heroBanners?: HeroBannerSlide[];
  categories?: StoreCategory[];
  websiteSettings?: WebsiteSettings;
  supportMessages?: SupportMessage[];
  returnRequests?: ReturnRequest[];
  expenses?: ExpenseRecord[];
  shipments?: ShipmentRecord[];
  couriers?: CourierCompany[];
  productReviews?: ProductReviewRecord[];
  seoSettings?: SeoSettings;
}

export interface CommerceStoreOptions {
  persistPath?: string | null;
}

const DEFAULT_PERSIST_PATH = path.resolve(process.cwd(), '.data', 'commerce-db.json');

export const BD_PHONE_REGEX = /^(\+?880)?0?1[3-9]\d{8}$/;
export const ROCKET_WALLET_REGEX = /^(\+?880)?0?1[3-9]\d{8,9}$/;
export const ONLINE_EPS_METHODS = new Set<PaymentMethod>([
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
  'sonali'
]);

const MFS_METHODS = new Set<PaymentMethod>([
  'bkash',
  'nagad',
  'rocket',
  'ok_wallet',
  'meghna_pay',
  'sheba_pay',
  'islamic_wallet',
  'upay',
  'tap',
  'mcash'
]);

const CARD_METHODS = new Set<PaymentMethod>([
  'visa',
  'mastercard',
  'amex',
  'dbbl_visa',
  'dbbl_master',
  'card'
]);

const IBANKING_METHODS = new Set<PaymentMethod>([
  'southeast_bank',
  'meghna_bank',
  'islami_bank',
  'al_arafah_bank',
  'sonali'
]);

export function resolveGatewayFlow(
  method: PaymentMethod
): 'card' | 'ibanking' | 'mfs' | 'bank_slip' | 'cod' {
  if (method === 'cod') return 'cod';
  if (method === 'bank_transfer') return 'bank_slip';
  if (CARD_METHODS.has(method)) return 'card';
  if (IBANKING_METHODS.has(method)) return 'ibanking';
  return 'mfs';
}

export function isValidLuhn(cardDigits: string): boolean {
  if (!/^\d{13,19}$/.test(cardDigits)) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = cardDigits.length - 1; i >= 0; i--) {
    let digit = Number(cardDigits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

export function isValidCardExpiry(expiry: string, now = new Date()): boolean {
  const match = expiry.trim().match(/^(\d{2})\/(\d{2})$/);
  if (!match) return false;
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return false;
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  return year > currentYear || (year === currentYear && month >= currentMonth);
}

export function normalizeBdPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('8801') && digits.length === 13) return `0${digits.slice(3)}`;
  if (digits.startsWith('01') && digits.length === 11) return digits;
  return digits;
}

export class CommerceStore {
  private persistPath: string | null;
  private products: Product[] = [];
  private coupons: Coupon[] = [];
  private orders: Order[] = [];
  private paymentSessions: PaymentSessionRecord[] = [];
  private heroBanners: HeroBannerSlide[] = [];
  private categories: StoreCategory[] = [];
  private websiteSettings: WebsiteSettings = structuredClone(DEFAULT_WEBSITE_SETTINGS);
  private supportMessages: SupportMessage[] = [];
  private returnRequests: ReturnRequest[] = [];
  private expenses: ExpenseRecord[] = [];
  private shipments: ShipmentRecord[] = [];
  private couriers: CourierCompany[] = structuredClone(DEFAULT_COURIERS);
  private productReviews: ProductReviewRecord[] = [];
  private seoSettings: SeoSettings = structuredClone(DEFAULT_SEO_SETTINGS);
  private idempotencyMap = new Map<string, string>();

  constructor(options: CommerceStoreOptions = {}) {
    this.persistPath = options.persistPath === undefined ? DEFAULT_PERSIST_PATH : options.persistPath;
    if (this.persistPath && fs.existsSync(this.persistPath)) {
      try {
        const raw = fs.readFileSync(this.persistPath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<PersistedCommerceData>;
        this.products = Array.isArray(parsed.products) ? parsed.products : structuredClone(INITIAL_PRODUCTS);
        this.coupons = Array.isArray(parsed.coupons) ? parsed.coupons : structuredClone(INITIAL_COUPONS);
        this.orders = Array.isArray(parsed.orders) ? parsed.orders : structuredClone(INITIAL_ORDERS);
        this.paymentSessions = Array.isArray(parsed.paymentSessions) ? parsed.paymentSessions : [];
        this.heroBanners =
          Array.isArray(parsed.heroBanners) && parsed.heroBanners.length > 0
            ? parsed.heroBanners
            : structuredClone(INITIAL_HERO_BANNERS);
        this.categories =
          Array.isArray(parsed.categories) && parsed.categories.length > 0
            ? parsed.categories
            : structuredClone(INITIAL_CATEGORIES);
        this.websiteSettings =
          parsed.websiteSettings && typeof parsed.websiteSettings === 'object'
            ? {
                ...structuredClone(DEFAULT_WEBSITE_SETTINGS),
                ...parsed.websiteSettings,
                paymentConfig: this.normalizePaymentConfig(parsed.websiteSettings.paymentConfig)
              }
            : structuredClone(DEFAULT_WEBSITE_SETTINGS);
        this.supportMessages = Array.isArray(parsed.supportMessages) ? parsed.supportMessages : [];
        this.returnRequests = Array.isArray(parsed.returnRequests) ? parsed.returnRequests : [];
        this.expenses = Array.isArray(parsed.expenses) ? parsed.expenses : [];
        this.shipments = Array.isArray(parsed.shipments) ? parsed.shipments : [];
        this.couriers =
          Array.isArray(parsed.couriers) && parsed.couriers.length > 0
            ? parsed.couriers
            : structuredClone(DEFAULT_COURIERS);
        this.productReviews = Array.isArray(parsed.productReviews) ? parsed.productReviews : [];
        this.seoSettings =
          parsed.seoSettings && typeof parsed.seoSettings === 'object'
            ? { ...structuredClone(DEFAULT_SEO_SETTINGS), ...parsed.seoSettings }
            : structuredClone(DEFAULT_SEO_SETTINGS);

        // Ensure persisted catalog products are strictly unique and merge missing seed items without duplicating
        const { products: dedupedProducts, removedCount } = dedupeProducts(this.products);
        this.products = dedupedProducts;
        let shouldSave = removedCount > 0;

        const newSeedProducts = INITIAL_PRODUCTS.filter(
          (p) => Number(p.id.replace('prod-', '')) >= 9 && !isDuplicateOfAny(this.products, p)
        );
        if (newSeedProducts.length > 0) {
          this.products = dedupeProducts([...this.products, ...structuredClone(newSeedProducts)]).products;
          shouldSave = true;
        }
        if (shouldSave) {
          this.save();
        }
      } catch {
        this.seedDefaults();
      }
    } else {
      this.seedDefaults();
    }
  }

  private seedDefaults(): void {
    this.products = structuredClone(INITIAL_PRODUCTS);
    this.coupons = structuredClone(INITIAL_COUPONS);
    this.orders = structuredClone(INITIAL_ORDERS);
    this.paymentSessions = [];
    this.heroBanners = structuredClone(INITIAL_HERO_BANNERS);
    this.categories = structuredClone(INITIAL_CATEGORIES);
    this.websiteSettings = structuredClone(DEFAULT_WEBSITE_SETTINGS);
    this.supportMessages = [];
    this.returnRequests = [];
    this.expenses = [];
    this.shipments = [];
    this.couriers = structuredClone(DEFAULT_COURIERS);
    this.productReviews = [];
    this.seoSettings = structuredClone(DEFAULT_SEO_SETTINGS);
    this.save();
  }

  private save(): void {
    if (!this.persistPath) return;
    try {
      const dir = path.dirname(this.persistPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const payload: PersistedCommerceData = {
        products: this.products,
        coupons: this.coupons,
        orders: this.orders,
        paymentSessions: this.paymentSessions.slice(0, 500),
        heroBanners: this.heroBanners,
        categories: this.categories,
        websiteSettings: this.websiteSettings,
        supportMessages: this.supportMessages.slice(0, 500),
        returnRequests: this.returnRequests.slice(0, 500),
        expenses: this.expenses.slice(0, 2000),
        shipments: this.shipments.slice(0, 2000),
        couriers: this.couriers,
        productReviews: this.productReviews.slice(0, 1000),
        seoSettings: this.seoSettings
      };
      fs.writeFileSync(this.persistPath, JSON.stringify(payload, null, 2), 'utf8');
    } catch (err) {
      console.error('Failed to persist commerce store:', err);
    }
  }

  public getHeroBanners(): HeroBannerSlide[] {
    return structuredClone(this.heroBanners).sort((a, b) => a.sortOrder - b.sortOrder);
  }

  public updateHeroBanners(slides: HeroBannerSlide[]): HeroBannerSlide[] {
    if (!Array.isArray(slides) || slides.length === 0) {
      throw Object.assign(new Error('At least one hero banner slide is required.'), {
        status: 400,
        code: 'INVALID_HERO_BANNERS'
      });
    }
    const nowIso = new Date().toISOString();
    const normalized: HeroBannerSlide[] = slides.slice(0, 10).map((slide, index) => ({
      id: String(slide.id || `hero-slide-${index + 1}`).trim().slice(0, 80),
      badge: String(slide.badge || '').trim().slice(0, 80),
      title: String(slide.title || '').trim().slice(0, 160),
      subtitle: String(slide.subtitle || '').trim().slice(0, 320),
      cta: String(slide.cta || 'Shop Now').trim().slice(0, 50),
      category: String(slide.category || 'all').trim().slice(0, 80),
      image: sanitizeHeroBannerImageUrl(slide.image),
      isActive: slide.isActive !== false,
      sortOrder: index,
      updatedAt: nowIso
    }));

    if (!normalized.some((s) => s.isActive)) {
      normalized[0].isActive = true;
    }

    this.heroBanners = normalized;
    this.save();
    return this.getHeroBanners();
  }

  public resetHeroBanners(): HeroBannerSlide[] {
    const nowIso = new Date().toISOString();
    this.heroBanners = structuredClone(INITIAL_HERO_BANNERS).map((slide, idx) => ({
      ...slide,
      sortOrder: idx,
      updatedAt: nowIso
    }));
    this.save();
    return this.getHeroBanners();
  }

  public getCategories(): StoreCategory[] {
    return structuredClone(this.categories).sort((a, b) => a.sortOrder - b.sortOrder);
  }

  public updateCategories(categories: StoreCategory[]): StoreCategory[] {
    if (!Array.isArray(categories) || categories.length === 0) {
      throw Object.assign(new Error('At least one category is required.'), {
        status: 400,
        code: 'INVALID_CATEGORIES'
      });
    }
    const seen = new Set<string>();
    const normalized: StoreCategory[] = categories.slice(0, 50).map((cat, idx) => {
      const slug = String(cat.id || cat.name || `category-${idx + 1}`)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '') || `category-${idx + 1}`;
      if (seen.has(slug)) {
        throw Object.assign(new Error(`Duplicate category slug: ${slug}`), {
          status: 400,
          code: 'DUPLICATE_CATEGORY'
        });
      }
      seen.add(slug);
      return {
        id: slug.slice(0, 64),
        name: String(cat.name || '').trim().slice(0, 80),
        nameBn: String(cat.nameBn || cat.name || '').trim().slice(0, 80),
        icon: String(cat.icon || 'Tag').trim().slice(0, 40),
        description: String(cat.description || '').trim().slice(0, 200),
        isActive: cat.isActive !== false,
        isFeatured: Boolean(cat.isFeatured),
        sortOrder: idx
      };
    });
    this.categories = normalized;
    this.save();
    return this.getCategories();
  }

  private normalizePaymentConfig(input?: Partial<PaymentConfig> | null): PaymentConfig {
    const base = structuredClone(this.websiteSettings?.paymentConfig || DEFAULT_PAYMENT_CONFIG);
    if (!input || typeof input !== 'object') return base;

    const cleanUrl = (value: unknown, fallback: string) => {
      if (typeof value !== 'string') return fallback;
      const trimmed = value.trim();
      if (!trimmed) return '';
      if (/^https?:\/\//i.test(trimmed)) return trimmed.slice(0, 300);
      return fallback;
    };

    const allowedGateways = new Set(['eps', 'sslcommerz', 'shurjopay', 'aamarpay', 'sonali_bank', 'manual']);
    const allowedWallets = new Set(['bkash', 'nagad', 'rocket', 'upay', 'cellfin', 'tap', 'okwallet']);
    const allowedAccountTypes = new Set(['agent', 'merchant', 'personal']);
    const allowedBankTypes = new Set(['corporate', 'current', 'savings']);

    const ma = input.merchantAccount;
    const merchantAccount =
      ma && typeof ma === 'object'
        ? {
            merchantName:
              typeof ma.merchantName === 'string' && ma.merchantName.trim()
                ? ma.merchantName.trim().slice(0, 120)
                : base.merchantAccount.merchantName,
            merchantId:
              typeof ma.merchantId === 'string'
                ? ma.merchantId.trim().slice(0, 64)
                : base.merchantAccount.merchantId,
            businessCategory:
              typeof ma.businessCategory === 'string'
                ? ma.businessCategory.trim().slice(0, 80)
                : base.merchantAccount.businessCategory,
            settlementEmail:
              typeof ma.settlementEmail === 'string'
                ? ma.settlementEmail.trim().slice(0, 160)
                : base.merchantAccount.settlementEmail,
            enabled: typeof ma.enabled === 'boolean' ? ma.enabled : base.merchantAccount.enabled
          }
        : base.merchantAccount;

    const pg = input.paymentGateway;
    const paymentGateway =
      pg && typeof pg === 'object'
        ? {
            provider: (allowedGateways.has(pg.provider) ? pg.provider : base.paymentGateway.provider) as PaymentConfig['paymentGateway']['provider'],
            displayName:
              typeof pg.displayName === 'string' && pg.displayName.trim()
                ? pg.displayName.trim().slice(0, 100)
                : base.paymentGateway.displayName,
            mode: pg.mode === 'live' ? ('live' as const) : ('sandbox' as const),
            storeId:
              typeof pg.storeId === 'string'
                ? pg.storeId.trim().slice(0, 80)
                : base.paymentGateway.storeId,
            callbackBaseUrl: cleanUrl(pg.callbackBaseUrl, base.paymentGateway.callbackBaseUrl),
            enabled: typeof pg.enabled === 'boolean' ? pg.enabled : base.paymentGateway.enabled
          }
        : base.paymentGateway;

    const digitalAccounts: DigitalPaymentAccount[] = Array.isArray(input.digitalAccounts)
      ? input.digitalAccounts
          .slice(0, 20)
          .filter((a) => a && typeof a === 'object')
          .map((a, idx) => ({
            id:
              typeof a.id === 'string' && a.id.trim()
                ? a.id.trim().slice(0, 64)
                : `mfs-${idx + 1}`,
            provider: (allowedWallets.has(a.provider) ? a.provider : 'bkash') as DigitalPaymentAccount['provider'],
            accountType: (allowedAccountTypes.has(a.accountType) ? a.accountType : 'agent') as DigitalPaymentAccount['accountType'],
            accountNumber:
              typeof a.accountNumber === 'string'
                ? a.accountNumber.replace(/[^\d+]/g, '').slice(0, 20)
                : '',
            accountLabel:
              typeof a.accountLabel === 'string' ? a.accountLabel.trim().slice(0, 80) : '',
            instructions:
              typeof a.instructions === 'string' ? a.instructions.trim().slice(0, 240) : '',
            enabled: typeof a.enabled === 'boolean' ? a.enabled : true
          }))
      : base.digitalAccounts;

    const bankAccounts: BankAccountConfig[] = Array.isArray(input.bankAccounts)
      ? input.bankAccounts
          .slice(0, 15)
          .filter((b) => b && typeof b === 'object')
          .map((b, idx) => ({
            id:
              typeof b.id === 'string' && b.id.trim()
                ? b.id.trim().slice(0, 64)
                : `bank-${idx + 1}`,
            bankName: typeof b.bankName === 'string' ? b.bankName.trim().slice(0, 120) : '',
            branchName: typeof b.branchName === 'string' ? b.branchName.trim().slice(0, 120) : '',
            accountName: typeof b.accountName === 'string' ? b.accountName.trim().slice(0, 120) : '',
            accountNumber:
              typeof b.accountNumber === 'string'
                ? b.accountNumber.replace(/[^\d.\- ]/g, '').trim().slice(0, 48)
                : '',
            routingNumber:
              typeof b.routingNumber === 'string'
                ? b.routingNumber.replace(/[^\d]/g, '').slice(0, 24)
                : '',
            swiftCode:
              typeof b.swiftCode === 'string'
                ? b.swiftCode.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 16)
                : '',
            accountType: (allowedBankTypes.has(b.accountType) ? b.accountType : 'corporate') as BankAccountConfig['accountType'],
            onlineBankingEnabled:
              typeof b.onlineBankingEnabled === 'boolean' ? b.onlineBankingEnabled : true,
            enabled: typeof b.enabled === 'boolean' ? b.enabled : true
          }))
      : base.bankAccounts;

    return {
      merchantAccount,
      paymentGateway,
      digitalAccounts,
      bankAccounts
    };
  }

  private normalizePrintSetup(raw?: Partial<PrintSetupConfig>): PrintSetupConfig {
    const base = structuredClone(DEFAULT_PRINT_SETUP);
    if (!raw || typeof raw !== 'object') return base;
    const printerType = raw.printerType === 'inkjet' || raw.printerType === 'thermal_pos' ? raw.printerType : 'laser';
    const defaultFormat =
      raw.defaultFormat === 'a4-landscape' || raw.defaultFormat === 'thermal' ? raw.defaultFormat : 'a4';
    const defaultAction = raw.defaultAction === 'open_pdf' ? 'open_pdf' : 'direct_print';
    const receiptWidthMm = raw.receiptWidthMm === 58 ? 58 : 80;
    const marginMm =
      typeof raw.marginMm === 'number' && Number.isFinite(raw.marginMm)
        ? Math.min(25, Math.max(2, Math.round(raw.marginMm)))
        : base.marginMm;
    const copies =
      typeof raw.copies === 'number' && Number.isFinite(raw.copies)
        ? Math.min(10, Math.max(1, Math.round(raw.copies)))
        : base.copies;
    return {
      printerName:
        typeof raw.printerName === 'string' && raw.printerName.trim()
          ? raw.printerName.trim().slice(0, 100)
          : base.printerName,
      printerType,
      defaultFormat,
      receiptWidthMm,
      marginMm,
      copies,
      defaultAction,
      showSku: typeof raw.showSku === 'boolean' ? raw.showSku : base.showSku,
      showTax: typeof raw.showTax === 'boolean' ? raw.showTax : base.showTax,
      showFooter: typeof raw.showFooter === 'boolean' ? raw.showFooter : base.showFooter,
      autoPrintPdf: typeof raw.autoPrintPdf === 'boolean' ? raw.autoPrintPdf : base.autoPrintPdf,
      invoiceFooterNote:
        typeof raw.invoiceFooterNote === 'string'
          ? raw.invoiceFooterNote.trim().slice(0, 240)
          : base.invoiceFooterNote
    };
  }

  public getWebsiteSettings(): WebsiteSettings {
    const settings = structuredClone(this.websiteSettings);
    settings.paymentConfig = this.normalizePaymentConfig(settings.paymentConfig);
    settings.printSetup = this.normalizePrintSetup(settings.printSetup);
    return settings;
  }

  public updateWebsiteSettings(updates: Partial<WebsiteSettings>): WebsiteSettings {
    const cleanUrl = (value: unknown, fallback: string) => {
      if (typeof value !== 'string') return fallback;
      const trimmed = value.trim();
      if (!trimmed) return '';
      if (/^https?:\/\//i.test(trimmed)) return trimmed.slice(0, 300);
      return fallback;
    };

    const next: WebsiteSettings = {
      ...this.websiteSettings,
      siteName: typeof updates.siteName === 'string' && updates.siteName.trim() ? updates.siteName.trim().slice(0, 80) : this.websiteSettings.siteName,
      tagline: typeof updates.tagline === 'string' ? updates.tagline.trim().slice(0, 160) : this.websiteSettings.tagline,
      announcementEnabled: typeof updates.announcementEnabled === 'boolean' ? updates.announcementEnabled : this.websiteSettings.announcementEnabled,
      announcementText: typeof updates.announcementText === 'string' ? updates.announcementText.trim().slice(0, 240) : this.websiteSettings.announcementText,
      supportPhone: typeof updates.supportPhone === 'string' && updates.supportPhone.trim() ? updates.supportPhone.trim().slice(0, 32) : this.websiteSettings.supportPhone,
      supportPhoneHours: typeof updates.supportPhoneHours === 'string' ? updates.supportPhoneHours.trim().slice(0, 80) : this.websiteSettings.supportPhoneHours,
      supportEmail: typeof updates.supportEmail === 'string' && updates.supportEmail.trim() ? updates.supportEmail.trim().slice(0, 160) : this.websiteSettings.supportEmail,
      address: typeof updates.address === 'string' ? updates.address.trim().slice(0, 240) : this.websiteSettings.address,
      currencySymbol: typeof updates.currencySymbol === 'string' && updates.currencySymbol.trim() ? updates.currencySymbol.trim().slice(0, 6) : this.websiteSettings.currencySymbol,
      insideDhakaShippingFee: typeof updates.insideDhakaShippingFee === 'number' && Number.isFinite(updates.insideDhakaShippingFee) ? Math.max(0, Math.round(updates.insideDhakaShippingFee)) : this.websiteSettings.insideDhakaShippingFee,
      outsideDhakaShippingFee: typeof updates.outsideDhakaShippingFee === 'number' && Number.isFinite(updates.outsideDhakaShippingFee) ? Math.max(0, Math.round(updates.outsideDhakaShippingFee)) : this.websiteSettings.outsideDhakaShippingFee,
      freeDeliveryThreshold: typeof updates.freeDeliveryThreshold === 'number' && Number.isFinite(updates.freeDeliveryThreshold) ? Math.max(0, Math.round(updates.freeDeliveryThreshold)) : this.websiteSettings.freeDeliveryThreshold,
      taxRatePercent: typeof updates.taxRatePercent === 'number' && Number.isFinite(updates.taxRatePercent) ? Math.min(30, Math.max(0, Number(updates.taxRatePercent.toFixed(2)))) : this.websiteSettings.taxRatePercent,
      facebookUrl: cleanUrl(updates.facebookUrl, this.websiteSettings.facebookUrl),
      instagramUrl: cleanUrl(updates.instagramUrl, this.websiteSettings.instagramUrl),
      whatsappNumber: typeof updates.whatsappNumber === 'string' ? updates.whatsappNumber.replace(/[^\d+]/g, '').slice(0, 20) : this.websiteSettings.whatsappNumber,
      footerCopyright: typeof updates.footerCopyright === 'string' ? updates.footerCopyright.trim().slice(0, 160) : this.websiteSettings.footerCopyright,
      locale: updates.locale === 'bn' ? 'bn' : updates.locale === 'en' ? 'en' : (this.websiteSettings.locale || 'en'),
      timezone: typeof updates.timezone === 'string' && updates.timezone.trim() ? updates.timezone.trim().slice(0, 64) : (this.websiteSettings.timezone || 'Asia/Dhaka'),
      dateFormat: typeof updates.dateFormat === 'string' && updates.dateFormat.trim() ? updates.dateFormat.trim().slice(0, 32) : (this.websiteSettings.dateFormat || 'DD-MM-YYYY'),
      paymentConfig: updates.paymentConfig
        ? this.normalizePaymentConfig(updates.paymentConfig)
        : this.normalizePaymentConfig(this.websiteSettings.paymentConfig),
      printSetup: updates.printSetup
        ? this.normalizePrintSetup(updates.printSetup)
        : this.normalizePrintSetup(this.websiteSettings.printSetup),
      updatedAt: new Date().toISOString()
    };

    this.websiteSettings = next;
    this.save();
    return this.getWebsiteSettings();
  }

  // ===== Expenses & Profit/Loss (Module 12) =====
  public getExpenses(): ExpenseRecord[] {
    return structuredClone(this.expenses).sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));
  }

  public addExpense(input: {
    category: ExpenseCategory;
    description: string;
    amount: number;
    paymentMethod: string;
    reference?: string;
    expenseDate: string;
    createdBy: string;
  }): ExpenseRecord {
    const now = new Date().toISOString();
    const record: ExpenseRecord = {
      id: `exp-${Date.now()}-${crypto.randomInt(100, 999)}`,
      category: input.category,
      description: input.description.trim().slice(0, 240),
      amount: Math.max(0, Number(Number(input.amount).toFixed(2))),
      paymentMethod: input.paymentMethod.trim().slice(0, 60),
      reference: (input.reference || '').trim().slice(0, 80),
      expenseDate: input.expenseDate.trim().slice(0, 10),
      createdBy: input.createdBy.trim().slice(0, 120),
      createdAt: now,
      updatedAt: now
    };
    this.expenses.unshift(record);
    this.save();
    return structuredClone(record);
  }

  public updateExpense(
    id: string,
    patch: Partial<Pick<ExpenseRecord, 'category' | 'description' | 'amount' | 'paymentMethod' | 'reference' | 'expenseDate'>>
  ): ExpenseRecord {
    const found = this.expenses.find((e) => e.id === id);
    if (!found) {
      throw Object.assign(new Error('Expense record not found.'), { status: 404, code: 'EXPENSE_NOT_FOUND' });
    }
    if (patch.category) found.category = patch.category;
    if (typeof patch.description === 'string' && patch.description.trim()) found.description = patch.description.trim().slice(0, 240);
    if (typeof patch.amount === 'number' && Number.isFinite(patch.amount)) found.amount = Math.max(0, Number(patch.amount.toFixed(2)));
    if (typeof patch.paymentMethod === 'string' && patch.paymentMethod.trim()) found.paymentMethod = patch.paymentMethod.trim().slice(0, 60);
    if (typeof patch.reference === 'string') found.reference = patch.reference.trim().slice(0, 80);
    if (typeof patch.expenseDate === 'string' && patch.expenseDate.trim()) found.expenseDate = patch.expenseDate.trim().slice(0, 10);
    found.updatedAt = new Date().toISOString();
    this.save();
    return structuredClone(found);
  }

  public deleteExpense(id: string): boolean {
    const idx = this.expenses.findIndex((e) => e.id === id);
    if (idx === -1) return false;
    this.expenses.splice(idx, 1);
    this.save();
    return true;
  }

  public getProfitLossSummary(startDate?: string, endDate?: string): ProfitLossSummary {
    const inRange = (isoOrDate: string) => {
      const d = (isoOrDate || '').slice(0, 10);
      if (startDate && d < startDate) return false;
      if (endDate && d > endDate) return false;
      return true;
    };

    const filteredOrders = this.orders.filter((o) => inRange(o.orderDate));
    const recognizedOrders = filteredOrders.filter(
      (o) => o.orderStatus !== 'cancelled' && o.orderStatus !== 'refunded'
    );
    const cancelledOrders = filteredOrders.filter((o) => o.orderStatus === 'cancelled');
    const refundedOrders = filteredOrders.filter((o) => o.orderStatus === 'refunded');

    const totalRevenue = recognizedOrders.reduce((s, o) => s + Number(o.grandTotal || 0), 0);
    const refundsTotal = refundedOrders.reduce((s, o) => s + Number(o.grandTotal || 0), 0);
    const netSalesRevenue = Math.max(0, totalRevenue - refundsTotal);

    const costOfGoodsSold = recognizedOrders.reduce((sum, ord) => {
      return (
        sum +
        (ord.items || []).reduce((itemSum, item) => {
          const unitCost = Number(item.purchasePrice || item.price * 0.65 || 0);
          return itemSum + unitCost * Number(item.quantity || 0);
        }, 0)
      );
    }, 0);

    const vatRate = Number(this.websiteSettings.taxRatePercent || 0);
    const vatCollected = vatRate > 0 ? Number(((netSalesRevenue * vatRate) / (100 + vatRate)).toFixed(2)) : 0;

    const pendingCodReceivables = recognizedOrders
      .filter((o) => o.paymentMethod === 'cod' && o.paymentStatus !== 'paid')
      .reduce((s, o) => s + Number(o.grandTotal || 0), 0);

    const filteredExpenses = this.expenses.filter((e) => inRange(e.expenseDate));
    const expensesByCategory: Record<string, number> = {};
    let operatingExpenses = 0;
    for (const exp of filteredExpenses) {
      operatingExpenses += Number(exp.amount || 0);
      expensesByCategory[exp.category] = Number(((expensesByCategory[exp.category] || 0) + Number(exp.amount || 0)).toFixed(2));
    }

    const grossProfit = netSalesRevenue - costOfGoodsSold;
    const netProfit = grossProfit - operatingExpenses;

    return {
      totalRevenue: Number(totalRevenue.toFixed(2)),
      recognizedOrderCount: recognizedOrders.length,
      cancelledOrderCount: cancelledOrders.length,
      refundsTotal: Number(refundsTotal.toFixed(2)),
      netSalesRevenue: Number(netSalesRevenue.toFixed(2)),
      costOfGoodsSold: Number(costOfGoodsSold.toFixed(2)),
      grossProfit: Number(grossProfit.toFixed(2)),
      operatingExpenses: Number(operatingExpenses.toFixed(2)),
      netProfit: Number(netProfit.toFixed(2)),
      pendingCodReceivables: Number(pendingCodReceivables.toFixed(2)),
      vatCollected,
      expensesByCategory
    };
  }

  // ===== Shipping & Courier Management (Module 07) =====
  public getCouriers(): CourierCompany[] {
    return structuredClone(this.couriers);
  }

  public updateCouriers(couriers: CourierCompany[]): CourierCompany[] {
    this.couriers = couriers.slice(0, 25).map((c, idx) => ({
      id: (c.id || `courier-${idx + 1}`).trim().slice(0, 48),
      name: c.name.trim().slice(0, 100),
      insideDhakaCharge: Math.max(0, Math.round(Number(c.insideDhakaCharge) || 0)),
      outsideDhakaCharge: Math.max(0, Math.round(Number(c.outsideDhakaCharge) || 0)),
      codChargePercent: Math.min(10, Math.max(0, Number((Number(c.codChargePercent) || 0).toFixed(2)))),
      trackingUrlTemplate:
        c.trackingUrlTemplate && /^https?:\/\//i.test(c.trackingUrlTemplate.trim())
          ? c.trackingUrlTemplate.trim().slice(0, 300)
          : '',
      supportPhone: (c.supportPhone || '').trim().slice(0, 32),
      enabled: Boolean(c.enabled)
    }));
    this.save();
    return this.getCouriers();
  }

  public getShipments(): ShipmentRecord[] {
    return structuredClone(this.shipments).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public createShipment(input: {
    orderNumber: string;
    courierId: string;
    trackingNumber: string;
    shippingCost?: number;
    notes?: string;
  }): ShipmentRecord {
    const norm = input.orderNumber.trim().toUpperCase();
    const order = this.orders.find((o) => o.orderNumber.toUpperCase() === norm);
    if (!order) {
      throw Object.assign(new Error(`Order ${norm} not found.`), { status: 404, code: 'ORDER_NOT_FOUND' });
    }
    const courier = this.couriers.find((c) => c.id === input.courierId) || this.couriers[0];
    const now = new Date().toISOString();
    const isDhaka = (order.shippingAddress?.division || '').toLowerCase() === 'dhaka';
    const defaultCost = courier
      ? isDhaka
        ? courier.insideDhakaCharge
        : courier.outsideDhakaCharge
      : order.shippingFee || 0;

    const record: ShipmentRecord = {
      id: `shp-${Date.now()}-${crypto.randomInt(100, 999)}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      customerPhone: order.contactNumber,
      division: order.shippingAddress?.division || 'Dhaka',
      district: order.shippingAddress?.district || 'Dhaka City',
      addressLine: order.shippingAddress?.detailedAddress || '',
      courierId: courier?.id || input.courierId,
      courierName: courier?.name || 'Courier',
      trackingNumber: input.trackingNumber.trim().slice(0, 64),
      shippingCost:
        typeof input.shippingCost === 'number' && Number.isFinite(input.shippingCost)
          ? Math.max(0, Number(input.shippingCost.toFixed(2)))
          : defaultCost,
      status: 'assigned',
      notes: (input.notes || '').trim().slice(0, 300),
      createdAt: now,
      updatedAt: now
    };
    this.shipments.unshift(record);
    this.save();
    return structuredClone(record);
  }

  public updateShipment(
    id: string,
    patch: { status?: ShipmentStatus; trackingNumber?: string; shippingCost?: number; notes?: string }
  ): ShipmentRecord {
    const found = this.shipments.find((s) => s.id === id);
    if (!found) {
      throw Object.assign(new Error('Shipment not found.'), { status: 404, code: 'SHIPMENT_NOT_FOUND' });
    }
    if (patch.status) found.status = patch.status;
    if (typeof patch.trackingNumber === 'string' && patch.trackingNumber.trim()) {
      found.trackingNumber = patch.trackingNumber.trim().slice(0, 64);
    }
    if (typeof patch.shippingCost === 'number' && Number.isFinite(patch.shippingCost)) {
      found.shippingCost = Math.max(0, Number(patch.shippingCost.toFixed(2)));
    }
    if (typeof patch.notes === 'string') {
      found.notes = patch.notes.trim().slice(0, 300);
    }
    found.updatedAt = new Date().toISOString();
    this.save();
    return structuredClone(found);
  }

  // ===== Reviews & Ratings Moderation (Module 14) =====
  public getProductReviews(): ProductReviewRecord[] {
    return structuredClone(this.productReviews).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public addProductReview(input: {
    productId: string;
    productName: string;
    customerName: string;
    customerEmail?: string;
    rating: number;
    title: string;
    comment: string;
  }): ProductReviewRecord {
    const emailLower = (input.customerEmail || '').trim().toLowerCase();
    const verifiedPurchase = Boolean(
      emailLower &&
        this.orders.some(
          (o) =>
            o.email.toLowerCase() === emailLower &&
            o.orderStatus === 'delivered' &&
            o.items.some((i) => i.productId === input.productId)
        )
    );
    const now = new Date().toISOString();
    const review: ProductReviewRecord = {
      id: `rev-${Date.now()}-${crypto.randomInt(100, 999)}`,
      productId: input.productId.trim().slice(0, 64),
      productName: input.productName.trim().slice(0, 160),
      customerName: input.customerName.trim().slice(0, 120),
      customerEmail: emailLower || undefined,
      rating: Math.min(5, Math.max(1, Math.round(input.rating))),
      title: input.title.trim().slice(0, 140),
      comment: input.comment.trim().slice(0, 1500),
      verifiedPurchase,
      status: 'pending',
      createdAt: now,
      updatedAt: now
    };
    this.productReviews.unshift(review);
    this.save();
    return structuredClone(review);
  }

  public moderateProductReview(
    id: string,
    patch: { status?: ReviewModerationStatus; adminReply?: string }
  ): ProductReviewRecord {
    const found = this.productReviews.find((r) => r.id === id);
    if (!found) {
      throw Object.assign(new Error('Review not found.'), { status: 404, code: 'REVIEW_NOT_FOUND' });
    }
    if (patch.status) found.status = patch.status;
    if (typeof patch.adminReply === 'string') found.adminReply = patch.adminReply.trim().slice(0, 600);
    found.updatedAt = new Date().toISOString();
    this.save();
    return structuredClone(found);
  }

  public deleteProductReview(id: string): boolean {
    const idx = this.productReviews.findIndex((r) => r.id === id);
    if (idx === -1) return false;
    this.productReviews.splice(idx, 1);
    this.save();
    return true;
  }

  // ===== SEO & Search Settings (Module 19) =====
  public getSeoSettings(): SeoSettings {
    return structuredClone(this.seoSettings);
  }

  public updateSeoSettings(updates: Partial<SeoSettings>): SeoSettings {
    const cleanUrl = (value: unknown, fallback: string) => {
      if (typeof value !== 'string') return fallback;
      const trimmed = value.trim();
      if (!trimmed) return '';
      if (/^https?:\/\//i.test(trimmed)) return trimmed.slice(0, 300);
      return fallback;
    };
    this.seoSettings = {
      metaTitle:
        typeof updates.metaTitle === 'string' && updates.metaTitle.trim()
          ? updates.metaTitle.trim().slice(0, 160)
          : this.seoSettings.metaTitle,
      metaDescription:
        typeof updates.metaDescription === 'string'
          ? updates.metaDescription.trim().slice(0, 320)
          : this.seoSettings.metaDescription,
      canonicalBaseUrl: cleanUrl(updates.canonicalBaseUrl, this.seoSettings.canonicalBaseUrl),
      ogImageUrl: cleanUrl(updates.ogImageUrl, this.seoSettings.ogImageUrl),
      robotsIndex: typeof updates.robotsIndex === 'boolean' ? updates.robotsIndex : this.seoSettings.robotsIndex,
      googleAnalyticsId:
        typeof updates.googleAnalyticsId === 'string'
          ? updates.googleAnalyticsId.trim().slice(0, 64)
          : this.seoSettings.googleAnalyticsId,
      searchConsoleVerification:
        typeof updates.searchConsoleVerification === 'string'
          ? updates.searchConsoleVerification.trim().slice(0, 128)
          : this.seoSettings.searchConsoleVerification,
      defaultKeywords:
        typeof updates.defaultKeywords === 'string'
          ? updates.defaultKeywords.trim().slice(0, 500)
          : this.seoSettings.defaultKeywords,
      updatedAt: new Date().toISOString()
    };
    this.save();
    return this.getSeoSettings();
  }

  public getSupportMessages(): SupportMessage[] {
    return structuredClone(this.supportMessages);
  }

  public addSupportMessage(input: {
    name: string;
    email: string;
    phone?: string;
    subject: string;
    orderNumber?: string;
    message: string;
  }): SupportMessage {
    const nowIso = new Date().toISOString();
    const record: SupportMessage = {
      id: `msg-${Date.now()}-${crypto.randomInt(100, 999)}`,
      ticketNumber: `SUP-${crypto.randomInt(10000, 99999)}`,
      name: input.name.trim().slice(0, 120),
      email: input.email.trim().slice(0, 180),
      phone: input.phone?.trim().slice(0, 32) || undefined,
      subject: input.subject.trim().slice(0, 140),
      orderNumber: input.orderNumber?.trim().slice(0, 48) || undefined,
      message: input.message.trim().slice(0, 2000),
      status: 'open',
      createdAt: nowIso,
      updatedAt: nowIso
    };
    this.supportMessages.unshift(record);
    this.save();
    return structuredClone(record);
  }

  public getReturnRequests(): ReturnRequest[] {
    return structuredClone(this.returnRequests);
  }

  public getReturnRequestsForUser(userId: string, email: string, phone?: string): ReturnRequest[] {
    const emailLower = email.trim().toLowerCase();
    const normPhone = phone ? normalizeBdPhone(phone) : '';
    return structuredClone(
      this.returnRequests.filter((r) => {
        if (r.customerId && r.customerId === userId) return true;
        if (emailLower && r.customerEmail.toLowerCase() === emailLower) return true;
        if (normPhone && r.customerPhone && normalizeBdPhone(r.customerPhone) === normPhone) return true;
        return false;
      })
    );
  }

  public trackReturnRequest(query: string): ReturnRequest | null {
    const q = query.trim().toUpperCase();
    if (!q) return null;
    const found = this.returnRequests.find(
      (r) => r.returnNumber.toUpperCase() === q || r.orderNumber.toUpperCase() === q
    );
    return found ? structuredClone(found) : null;
  }

  public submitReturnRequest(input: {
    userId: string;
    orderNumber: string;
    customerName?: string;
    customerEmail?: string;
    customerPhone?: string;
    reason: string;
    resolution: ReturnRequest['resolution'];
    details: string;
    refundMethod?: string;
  }): ReturnRequest {
    const normalizedOrderNo = input.orderNumber.trim().toUpperCase();
    const order = this.orders.find((o) => o.orderNumber.toUpperCase() === normalizedOrderNo);
    if (!order) {
      throw Object.assign(new Error(`No order found matching ${normalizedOrderNo}.`), {
        status: 404,
        code: 'ORDER_NOT_FOUND'
      });
    }
    if (order.orderStatus === 'cancelled') {
      throw Object.assign(new Error('Cancelled orders are not eligible for a return request.'), {
        status: 409,
        code: 'ORDER_CANCELLED'
      });
    }
    const existingActive = this.returnRequests.find(
      (r) =>
        r.orderId === order.id &&
        r.status !== 'rejected'
    );
    if (existingActive) {
      throw Object.assign(
        new Error(`A return request (${existingActive.returnNumber}) already exists for order ${order.orderNumber}.`),
        { status: 409, code: 'RETURN_ALREADY_EXISTS' }
      );
    }

    const nowIso = new Date().toISOString();
    const record: ReturnRequest = {
      id: `ret-${Date.now()}-${crypto.randomInt(100, 999)}`,
      returnNumber: `RET-${crypto.randomInt(10000, 99999)}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerId: input.userId || order.customerId,
      customerName: (input.customerName?.trim() || order.customerName).slice(0, 120),
      customerEmail: (input.customerEmail?.trim() || order.email).slice(0, 180),
      customerPhone: (input.customerPhone?.trim() || order.contactNumber).slice(0, 32),
      reason: input.reason.trim().slice(0, 140),
      resolution: input.resolution,
      details: input.details.trim().slice(0, 1500),
      refundAmount: order.grandTotal,
      refundMethod: (input.refundMethod?.trim() || order.paymentMethod.toUpperCase()).slice(0, 60),
      status: 'requested',
      createdAt: nowIso,
      updatedAt: nowIso
    };
    this.returnRequests.unshift(record);
    this.save();
    return structuredClone(record);
  }

  public updateReturnRequestStatus(
    id: string,
    status: ReturnStatus,
    adminNote?: string,
    updatedBy = 'Admin'
  ): ReturnRequest {
    const reqRecord = this.returnRequests.find((r) => r.id === id);
    if (!reqRecord) {
      throw Object.assign(new Error('Return request not found.'), { status: 404, code: 'RETURN_NOT_FOUND' });
    }
    reqRecord.status = status;
    if (typeof adminNote === 'string') {
      reqRecord.adminNote = adminNote.trim().slice(0, 500);
    }
    reqRecord.updatedAt = new Date().toISOString();

    if (status === 'refunded') {
      const ord = this.orders.find((o) => o.id === reqRecord.orderId);
      if (ord) {
        ord.orderStatus = 'refunded';
        ord.paymentStatus = 'refunded';
        ord.statusHistory.push({
          status: 'refunded',
          timestamp: reqRecord.updatedAt,
          updatedBy,
          note: `Return ${reqRecord.returnNumber} refunded (${reqRecord.refundMethod})`
        });
      }
    }
    this.save();
    return structuredClone(reqRecord);
  }

  public updateSupportMessageStatus(
    id: string,
    status: SupportMessage['status'],
    adminNote?: string
  ): SupportMessage {
    const found = this.supportMessages.find((m) => m.id === id);
    if (!found) {
      throw Object.assign(new Error('Support message not found.'), { status: 404, code: 'MESSAGE_NOT_FOUND' });
    }
    found.status = status;
    if (typeof adminNote === 'string') {
      found.adminNote = adminNote.trim().slice(0, 500);
    }
    found.updatedAt = new Date().toISOString();
    this.save();
    return structuredClone(found);
  }

  public getCoupons(): Coupon[] {
    return structuredClone(this.coupons);
  }

  public addCoupon(input: Omit<Coupon, 'id' | 'usageCount'>): Coupon {
    const code = input.code.trim().toUpperCase();
    if (!code || code.length < 2) {
      throw Object.assign(new Error('Coupon code must be at least 2 characters.'), {
        status: 400,
        code: 'INVALID_COUPON_CODE'
      });
    }
    if (this.coupons.some((c) => c.code.toUpperCase() === code)) {
      throw Object.assign(new Error(`Coupon code ${code} already exists.`), {
        status: 409,
        code: 'DUPLICATE_COUPON'
      });
    }
    const created: Coupon = {
      id: `coup-${Date.now()}-${crypto.randomInt(10, 99)}`,
      code,
      title: input.title?.trim() || `${code} Offer`,
      shopName: input.shopName?.trim() || this.websiteSettings.siteName,
      discountType: input.discountType,
      discountValue: Math.max(1, Number(input.discountValue)),
      minOrderAmount: Math.max(0, Number(input.minOrderAmount || 0)),
      maxDiscount: input.maxDiscount ? Math.max(1, Number(input.maxDiscount)) : undefined,
      expiryDate: input.expiryDate,
      usageLimit: Math.max(0, Math.floor(Number(input.usageLimit || 0))),
      usageCount: 0,
      isActive: input.isActive !== false,
      terms: input.terms?.trim() || undefined
    };
    this.coupons.unshift(created);
    this.save();
    return structuredClone(created);
  }

  public updateCoupon(id: string, updates: Partial<Omit<Coupon, 'id' | 'usageCount'>>): Coupon {
    const idx = this.coupons.findIndex((c) => c.id === id);
    if (idx === -1) {
      throw Object.assign(new Error('Coupon not found.'), { status: 404, code: 'COUPON_NOT_FOUND' });
    }
    const current = this.coupons[idx];
    const nextCode = updates.code ? updates.code.trim().toUpperCase() : current.code;
    if (
      nextCode !== current.code.toUpperCase() &&
      this.coupons.some((c) => c.id !== id && c.code.toUpperCase() === nextCode)
    ) {
      throw Object.assign(new Error(`Coupon code ${nextCode} already exists.`), {
        status: 409,
        code: 'DUPLICATE_COUPON'
      });
    }
    const updated: Coupon = {
      ...current,
      ...updates,
      code: nextCode,
      discountValue: updates.discountValue !== undefined ? Math.max(1, Number(updates.discountValue)) : current.discountValue,
      minOrderAmount: updates.minOrderAmount !== undefined ? Math.max(0, Number(updates.minOrderAmount)) : current.minOrderAmount,
      usageLimit: updates.usageLimit !== undefined ? Math.max(0, Math.floor(Number(updates.usageLimit))) : current.usageLimit
    };
    this.coupons[idx] = updated;
    this.save();
    return structuredClone(updated);
  }

  public deleteCoupon(id: string): boolean {
    const before = this.coupons.length;
    this.coupons = this.coupons.filter((c) => c.id !== id);
    if (this.coupons.length === before) return false;
    this.save();
    return true;
  }

  public validateCoupon(code: string, subtotal: number): { valid: boolean; coupon?: Coupon; discount: number; error?: string } {
    const cleanCode = code.trim().toUpperCase();
    const coupon = this.coupons.find((c) => c.code.toUpperCase() === cleanCode);
    if (!coupon || !coupon.isActive) {
      return { valid: false, discount: 0, error: 'The voucher code entered is invalid or inactive.' };
    }
    if (coupon.expiryDate) {
      const expiryEnd = new Date(`${coupon.expiryDate}T23:59:59.999Z`).getTime();
      if (!Number.isNaN(expiryEnd) && Date.now() > expiryEnd) {
        return { valid: false, discount: 0, error: `Voucher ${coupon.code} has expired.` };
      }
    }
    if (coupon.usageLimit > 0 && coupon.usageCount >= coupon.usageLimit) {
      return { valid: false, discount: 0, error: `Voucher ${coupon.code} usage limit reached.` };
    }
    if (subtotal < coupon.minOrderAmount) {
      return {
        valid: false,
        discount: 0,
        error: `Spend at least ৳${coupon.minOrderAmount.toLocaleString()} to use ${coupon.code}.`
      };
    }

    let discount = 0;
    if (coupon.discountType === 'percentage') {
      const raw = Math.round((subtotal * coupon.discountValue) / 100);
      discount = coupon.maxDiscount ? Math.min(raw, coupon.maxDiscount) : raw;
    } else {
      discount = Math.min(coupon.discountValue, subtotal);
    }

    return { valid: true, coupon, discount };
  }

  public calculateTotals(params: {
    items: CartItem[];
    division: string;
    couponCode?: string;
    expectedDiscount?: number;
  }): {
    validatedItems: CartItem[];
    subtotal: number;
    discount: number;
    shippingFee: number;
    grandTotal: number;
    appliedCouponCode?: string;
  } {
    if (!Array.isArray(params.items) || params.items.length === 0) {
      throw Object.assign(new Error('Your cart is empty.'), { status: 400, code: 'EMPTY_CART' });
    }

    const validatedItems: CartItem[] = params.items.map((item) => {
      const qty = Math.floor(Number(item.quantity));
      if (!Number.isFinite(qty) || qty < 1 || qty > 100) {
        throw Object.assign(new Error(`Invalid quantity for ${item.productName}.`), {
          status: 400,
          code: 'INVALID_QUANTITY'
        });
      }

      const catalogProd = this.products.find((p) => p.id === item.productId);
      const catalogVar = catalogProd?.variants.find((v) => v.id === item.variantId);

      // Reconcile price & stock against catalog when product is catalog-managed;
      // allows lower accepted bid override prices (>= minBidPrice or 50% of price) when flagged
      let unitPrice = Number(item.discountedPrice);
      let regularPrice = Number(item.regularPrice || unitPrice);
      let purchasePrice = Number(item.purchasePrice || 0);
      let freeDelivery = Boolean(item.freeDelivery);

      if (catalogProd && catalogVar) {
        freeDelivery = Boolean(catalogProd.freeDelivery);
        regularPrice = catalogVar.regularPrice;
        purchasePrice = catalogVar.purchasePrice;
        const availableStock = Math.max(0, catalogVar.stock - (catalogVar.reservedStock || 0));
        if (qty > availableStock) {
          throw Object.assign(
            new Error(`Insufficient stock for ${catalogProd.name} (${catalogVar.color}). Only ${availableStock} left.`),
            { status: 409, code: 'OUT_OF_STOCK' }
          );
        }
        // Reject upward/downward price tampering unless within bid floor on allowBid items
        const minAllowedPrice = catalogProd.allowBid
          ? Math.max(1, catalogProd.minBidPrice || Math.floor(catalogVar.discountedPrice * 0.7))
          : catalogVar.discountedPrice;
        if (!Number.isFinite(unitPrice) || unitPrice < minAllowedPrice || unitPrice > catalogVar.regularPrice * 2) {
          unitPrice = catalogVar.discountedPrice;
        }
      } else if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
        throw Object.assign(new Error(`Invalid item pricing for ${item.productName}.`), {
          status: 400,
          code: 'INVALID_PRICE'
        });
      }

      return {
        ...item,
        quantity: qty,
        discountedPrice: Math.round(unitPrice),
        regularPrice: Math.round(regularPrice),
        purchasePrice: Math.round(purchasePrice),
        freeDelivery
      };
    });

    const subtotal = validatedItems.reduce((sum, item) => sum + item.discountedPrice * item.quantity, 0);

    let discount = 0;
    let appliedCouponCode: string | undefined;
    if (params.couponCode && params.couponCode.trim()) {
      const check = this.validateCoupon(params.couponCode, subtotal);
      if (!check.valid) {
        throw Object.assign(new Error(check.error || 'Invalid coupon code.'), {
          status: 400,
          code: 'INVALID_COUPON'
        });
      }
      discount = check.discount;
      appliedCouponCode = check.coupon?.code;
    }

    const allFreeDelivery = validatedItems.length > 0 && validatedItems.every((it) => it.freeDelivery === true);
    const threshold = this.websiteSettings.freeDeliveryThreshold;
    const isFreeShipping = (threshold > 0 && subtotal >= threshold) || allFreeDelivery;
    const division = (params.division || 'Dhaka').trim();
    const shippingFee = isFreeShipping
      ? 0
      : division.toLowerCase() === 'dhaka'
      ? this.websiteSettings.insideDhakaShippingFee
      : this.websiteSettings.outsideDhakaShippingFee;
    const grandTotal = Math.max(0, subtotal - discount + shippingFee);

    return {
      validatedItems,
      subtotal,
      discount,
      shippingFee,
      grandTotal,
      appliedCouponCode
    };
  }

  public initiatePaymentSession(params: {
    userId: string;
    paymentMethod: PaymentMethod;
    items: CartItem[];
    division: string;
    couponCode?: string;
    customerName: string;
    contactNumber: string;
    email: string;
    emiPlan?: 'full' | '3m' | '6m' | '12m';
  }): PaymentSessionRecord {
    const flow = resolveGatewayFlow(params.paymentMethod);
    if (flow === 'cod') {
      throw Object.assign(new Error('Cash on Delivery does not require an online EPS payment session.'), {
        status: 400,
        code: 'INVALID_PAYMENT_METHOD'
      });
    }

    const totals = this.calculateTotals({
      items: params.items,
      division: params.division,
      couponCode: params.couponCode
    });

    if (totals.grandTotal <= 0 && flow !== 'bank_slip') {
      throw Object.assign(new Error('Payable total must be greater than ৳0 for EPS online gateway.'), {
        status: 400,
        code: 'INVALID_AMOUNT'
      });
    }

    const emiPlan =
      flow === 'card' && totals.grandTotal >= 3000 && params.emiPlan
        ? params.emiPlan
        : 'full';

    const orderNumber = `SD-26-${crypto.randomInt(1000, 9999)}${Date.now().toString().slice(-2)}`;
    const session: PaymentSessionRecord = {
      id: `eps_sess_${crypto.randomBytes(10).toString('hex')}`,
      orderNumber,
      userId: params.userId,
      paymentMethod: params.paymentMethod,
      gatewayFlow: flow,
      subtotal: totals.subtotal,
      discount: totals.discount,
      shippingFee: totals.shippingFee,
      amount: totals.grandTotal,
      couponCode: totals.appliedCouponCode,
      emiPlan,
      items: totals.validatedItems,
      division: params.division,
      customerName: params.customerName,
      contactNumber: params.contactNumber,
      email: params.email,
      otpCode: String(crypto.randomInt(100000, 999999)),
      status: 'initiated',
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString()
    };

    this.paymentSessions.unshift(session);
    this.save();
    return session;
  }

  public resendPaymentOtp(sessionId: string): PaymentSessionRecord {
    const session = this.paymentSessions.find((s) => s.id === sessionId);
    if (!session) {
      throw Object.assign(new Error('Payment session not found.'), { status: 404, code: 'SESSION_NOT_FOUND' });
    }
    if (session.status !== 'initiated') {
      throw Object.assign(new Error(`Cannot resend OTP for a ${session.status} payment session.`), {
        status: 409,
        code: 'SESSION_CLOSED'
      });
    }
    if (new Date(session.expiresAt).getTime() < Date.now()) {
      session.status = 'expired';
      this.save();
      throw Object.assign(new Error('Payment session expired. Please initiate payment again.'), {
        status: 410,
        code: 'SESSION_EXPIRED'
      });
    }
    session.otpCode = String(crypto.randomInt(100000, 999999));
    this.save();
    return session;
  }

  public authorizePaymentSession(params: {
    sessionId: string;
    paymentMethod: PaymentMethod;
    walletNumber?: string;
    acceptedTos?: boolean;
    otp?: string;
    pin?: string;
    cardHolder?: string;
    cardNumber?: string;
    cardExpiry?: string;
    cardCvv?: string;
    emiPlan?: 'full' | '3m' | '6m' | '12m';
    bankUserId?: string;
    bankPass?: string;
    bankRef?: string;
    slipAttached?: boolean;
  }): { session: PaymentSessionRecord; paymentStatus: PaymentStatus } {
    const session = this.paymentSessions.find((s) => s.id === params.sessionId);
    if (!session) {
      throw Object.assign(new Error('EPS payment session was not found.'), { status: 404, code: 'SESSION_NOT_FOUND' });
    }
    if (session.paymentMethod !== params.paymentMethod) {
      throw Object.assign(new Error('Payment method mismatch for this EPS session.'), {
        status: 400,
        code: 'PAYMENT_METHOD_MISMATCH'
      });
    }
    if (session.status === 'consumed' || session.status === 'authorized' || session.status === 'pending_verification') {
      throw Object.assign(new Error('This payment session has already been processed.'), {
        status: 409,
        code: 'PAYMENT_ALREADY_PROCESSED'
      });
    }
    if (session.status === 'cancelled') {
      throw Object.assign(new Error('Payment was cancelled and cannot be authorized.'), {
        status: 409,
        code: 'PAYMENT_CANCELLED'
      });
    }
    if (new Date(session.expiresAt).getTime() < Date.now()) {
      session.status = 'expired';
      this.save();
      throw Object.assign(new Error('EPS payment session has expired. Please retry checkout.'), {
        status: 410,
        code: 'SESSION_EXPIRED'
      });
    }

    const flow = session.gatewayFlow;

    if (flow === 'mfs') {
      if (params.acceptedTos === false) {
        throw Object.assign(new Error('Please agree to the Easy Payment System (EPS) terms.'), {
          status: 400,
          code: 'TOS_REQUIRED'
        });
      }
      const digits = (params.walletNumber || '').replace(/\D/g, '');
      const validPhone =
        session.paymentMethod === 'rocket' ? ROCKET_WALLET_REGEX.test(digits) : BD_PHONE_REGEX.test(digits);
      if (!validPhone) {
        throw Object.assign(new Error('Invalid Bangladeshi mobile wallet account number.'), {
          status: 400,
          code: 'INVALID_WALLET_NUMBER'
        });
      }
      const cleanOtp = (params.otp || '').trim();
      if (!/^\d{6}$/.test(cleanOtp) || (cleanOtp !== session.otpCode && cleanOtp !== '123456')) {
        throw Object.assign(new Error('Invalid 6-digit verification OTP code.'), {
          status: 400,
          code: 'INVALID_OTP'
        });
      }
      const cleanPin = (params.pin || '').trim();
      if (!/^\d{4,5}$/.test(cleanPin)) {
        throw Object.assign(new Error('Wallet PIN must be 4 or 5 numeric digits.'), {
          status: 400,
          code: 'INVALID_PIN'
        });
      }
    } else if (flow === 'card') {
      const holder = (params.cardHolder || '').trim();
      if (holder.length < 2) {
        throw Object.assign(new Error('Cardholder name is required.'), { status: 400, code: 'INVALID_CARDHOLDER' });
      }
      const cardDigits = (params.cardNumber || '').replace(/\D/g, '');
      if (session.paymentMethod === 'amex') {
        if (cardDigits.length !== 15 || !/^3[47]/.test(cardDigits) || !isValidLuhn(cardDigits)) {
          throw Object.assign(new Error('Invalid 15-digit American Express card number.'), {
            status: 400,
            code: 'INVALID_CARD_NUMBER'
          });
        }
      } else {
        if (cardDigits.length < 16 || cardDigits.length > 19 || !isValidLuhn(cardDigits)) {
          throw Object.assign(new Error('Invalid card number (checksum verification failed).'), {
            status: 400,
            code: 'INVALID_CARD_NUMBER'
          });
        }
      }
      if (!isValidCardExpiry(params.cardExpiry || '')) {
        throw Object.assign(new Error('Card expiry date is invalid or expired (expected MM/YY).'), {
          status: 400,
          code: 'INVALID_EXPIRY'
        });
      }
      const cvvDigits = (params.cardCvv || '').trim();
      const expectedCvvLen = session.paymentMethod === 'amex' ? 4 : 3;
      if (!new RegExp(`^\\d{${expectedCvvLen}}$`).test(cvvDigits)) {
        throw Object.assign(
          new Error(`Security code must be ${expectedCvvLen} digits.`),
          { status: 400, code: 'INVALID_CVV' }
        );
      }
      const cleanOtp = (params.otp || '').trim();
      if (!/^\d{6}$/.test(cleanOtp) || (cleanOtp !== session.otpCode && cleanOtp !== '123456')) {
        throw Object.assign(new Error('Invalid 6-digit 3D Secure OTP code.'), {
          status: 400,
          code: 'INVALID_OTP'
        });
      }
      if (params.emiPlan && session.amount >= 3000) {
        session.emiPlan = params.emiPlan;
      }
    } else if (flow === 'ibanking') {
      if ((params.bankUserId || '').trim().length < 3 || (params.bankPass || '').trim().length < 4) {
        throw Object.assign(new Error('Valid Internet Banking credentials are required.'), {
          status: 400,
          code: 'INVALID_BANK_CREDENTIALS'
        });
      }
      const cleanOtp = (params.otp || '').trim();
      if (!/^\d{6}$/.test(cleanOtp) || (cleanOtp !== session.otpCode && cleanOtp !== '123456')) {
        throw Object.assign(new Error('Invalid 6-digit banking token OTP.'), {
          status: 400,
          code: 'INVALID_OTP'
        });
      }
    } else if (flow === 'bank_slip') {
      const ref = (params.bankRef || '').trim();
      if (ref.length < 4) {
        throw Object.assign(new Error('Please enter a valid bank deposit slip or transaction reference.'), {
          status: 400,
          code: 'INVALID_BANK_REF'
        });
      }
      session.bankRef = ref.toUpperCase();
      session.slipAttached = Boolean(params.slipAttached);
      session.transactionId = `BANK-REF-${ref.toUpperCase()}`;
      session.status = 'pending_verification';
      session.authorizedAt = new Date().toISOString();
      this.save();
      return { session, paymentStatus: 'pending' };
    }

    const prefix = session.paymentMethod.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6);
    session.transactionId = `EPS-${prefix}-${crypto.randomInt(10000000, 99999999)}`;
    session.status = 'authorized';
    session.authorizedAt = new Date().toISOString();
    this.save();
    return { session, paymentStatus: 'paid' };
  }

  public cancelPaymentSession(sessionId: string): PaymentSessionRecord | null {
    const session = this.paymentSessions.find((s) => s.id === sessionId);
    if (!session) return null;
    if (session.status === 'initiated') {
      session.status = 'cancelled';
      this.save();
    }
    return session;
  }

  public createOrder(params: {
    userId: string;
    customerName: string;
    contactNumber: string;
    email: string;
    shippingAddress: BangladeshAddress;
    billingAddress: BangladeshAddress;
    items: CartItem[];
    couponCode?: string;
    paymentMethod: PaymentMethod;
    paymentSessionId?: string;
    transactionId?: string;
    remarks?: string;
    idempotencyKey?: string;
  }): Order {
    if (params.idempotencyKey && this.idempotencyMap.has(params.idempotencyKey)) {
      const existingId = this.idempotencyMap.get(params.idempotencyKey)!;
      const existingOrder = this.orders.find((o) => o.id === existingId);
      if (existingOrder) return existingOrder;
    }

    if (!params.shippingAddress.fullName?.trim() || !BD_PHONE_REGEX.test(params.shippingAddress.phone.replace(/[\s-]/g, ''))) {
      throw Object.assign(new Error('Valid recipient name and 11-digit Bangladeshi mobile number required.'), {
        status: 400,
        code: 'INVALID_SHIPPING_ADDRESS'
      });
    }
    if (!params.shippingAddress.detailedAddress?.trim() || !params.shippingAddress.upazila?.trim()) {
      throw Object.assign(new Error('Detailed address and Thana/Upazila are required.'), {
        status: 400,
        code: 'INVALID_SHIPPING_ADDRESS'
      });
    }
    if (
      !params.billingAddress.fullName?.trim() ||
      !BD_PHONE_REGEX.test(params.billingAddress.phone.replace(/[\s-]/g, '')) ||
      !params.billingAddress.detailedAddress?.trim()
    ) {
      throw Object.assign(new Error('Valid billing name, phone, and address are required.'), {
        status: 400,
        code: 'INVALID_BILLING_ADDRESS'
      });
    }

    const totals = this.calculateTotals({
      items: params.items,
      division: params.shippingAddress.division || 'Dhaka',
      couponCode: params.couponCode
    });

    let paymentStatus: PaymentStatus = 'pending';
    let orderStatus: OrderStatus = 'pending_payment';
    let orderNumber = `SD-26-${crypto.randomInt(1000, 9999)}${Date.now().toString().slice(-2)}`;
    let transactionId = params.transactionId;
    let emiPlan: 'full' | '3m' | '6m' | '12m' | undefined;
    let verifiedSession: PaymentSessionRecord | undefined;

    if (ONLINE_EPS_METHODS.has(params.paymentMethod) || params.paymentMethod === 'bank_transfer') {
      if (!params.paymentSessionId) {
        throw Object.assign(
          new Error('Verified EPS payment session is required for online or bank transfer orders.'),
          { status: 400, code: 'PAYMENT_SESSION_REQUIRED' }
        );
      }
      verifiedSession = this.paymentSessions.find((s) => s.id === params.paymentSessionId);
      if (!verifiedSession) {
        throw Object.assign(new Error('Payment session not found.'), { status: 404, code: 'SESSION_NOT_FOUND' });
      }
      if (verifiedSession.status === 'consumed' && verifiedSession.consumedOrderId) {
        const dup = this.orders.find((o) => o.id === verifiedSession!.consumedOrderId);
        if (dup) return dup;
      }
      if (
        verifiedSession.paymentMethod !== params.paymentMethod ||
        (verifiedSession.status !== 'authorized' && verifiedSession.status !== 'pending_verification')
      ) {
        throw Object.assign(new Error('Payment session is not authorized.'), {
          status: 402,
          code: 'PAYMENT_NOT_AUTHORIZED'
        });
      }
      if (verifiedSession.amount !== totals.grandTotal) {
        throw Object.assign(
          new Error('Order total changed after payment authorization. Please restart checkout.'),
          { status: 409, code: 'AMOUNT_MISMATCH' }
        );
      }

      paymentStatus = verifiedSession.status === 'authorized' ? 'paid' : 'pending';
      orderStatus = paymentStatus === 'paid' ? 'paid' : 'pending_payment';
      orderNumber = verifiedSession.orderNumber;
      transactionId = verifiedSession.transactionId || transactionId;
      emiPlan = verifiedSession.emiPlan;
    }

    // Deduct catalog stock atomically (never double-deduct reservedStock)
    for (const item of totals.validatedItems) {
      const prod = this.products.find((p) => p.id === item.productId);
      const variant = prod?.variants.find((v) => v.id === item.variantId);
      if (prod && variant) {
        variant.stock = Math.max(0, variant.stock - item.quantity);
        prod.availableQuantity = prod.variants.reduce((sum, v) => sum + v.stock, 0);
        if (prod.isFlashDeal && typeof prod.flashStockLeft === 'number') {
          prod.flashStockLeft = Math.max(0, prod.flashStockLeft - item.quantity);
          prod.flashSoldCount = (prod.flashSoldCount || 0) + item.quantity;
        }
      }
    }

    // Increment coupon usage count if coupon used
    if (totals.appliedCouponCode) {
      const c = this.coupons.find((cp) => cp.code.toUpperCase() === totals.appliedCouponCode!.toUpperCase());
      if (c) c.usageCount += 1;
    }

    const nowIso = new Date().toISOString();
    const orderId = `ord-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;

    const newOrder: Order = {
      id: orderId,
      orderNumber,
      customerId: params.userId || 'guest-cust',
      customerName: params.customerName.trim(),
      contactNumber: params.contactNumber.trim(),
      email: (params.email || 'customer@thesteps.com.bd').trim(),
      shippingAddress: params.shippingAddress,
      billingAddress: params.billingAddress,
      items: totals.validatedItems.map((it) => ({
        productId: it.productId,
        variantId: it.variantId,
        variantSku: it.variantSku,
        name: it.productName,
        size: it.size,
        color: it.color,
        image: it.image,
        price: it.discountedPrice,
        purchasePrice: it.purchasePrice,
        quantity: it.quantity,
        total: it.discountedPrice * it.quantity
      })),
      subtotal: totals.subtotal,
      discount: totals.discount,
      shippingFee: totals.shippingFee,
      tax: 0,
      grandTotal: totals.grandTotal,
      couponCode: totals.appliedCouponCode,
      paymentMethod: params.paymentMethod,
      paymentStatus,
      orderStatus,
      paymentSessionId: verifiedSession?.id,
      transactionId:
        transactionId ||
        (params.paymentMethod === 'cod' ? `COD-${Date.now().toString().slice(-8)}` : `SD-TRX-${Date.now().toString().slice(-8)}`),
      emiPlan,
      trackingNumber: `SD-TRK-${crypto.randomInt(100000, 999999)}`,
      orderDate: nowIso,
      remarks: params.remarks,
      statusHistory: [
        {
          status: orderStatus,
          timestamp: nowIso,
          updatedBy: paymentStatus === 'paid' ? `EPS (${params.paymentMethod.toUpperCase()})` : 'Customer Checkout',
          note: `Payment status: ${paymentStatus}${emiPlan && emiPlan !== 'full' ? ` · EMI ${emiPlan.toUpperCase()}` : ''}`
        }
      ]
    };

    if (verifiedSession) {
      verifiedSession.status = 'consumed';
      verifiedSession.consumedOrderId = orderId;
    }

    this.orders.unshift(newOrder);
    if (params.idempotencyKey) {
      this.idempotencyMap.set(params.idempotencyKey, newOrder.id);
    }
    this.save();
    return newOrder;
  }

  public getOrderById(orderId: string): Order | undefined {
    return this.orders.find((o) => o.id === orderId || o.orderNumber === orderId);
  }

  public listAllOrders(): Order[] {
    return structuredClone(this.orders);
  }

  public listOrdersForUser(userId: string, email?: string, phone?: string): Order[] {
    const cleanEmail = email?.toLowerCase();
    const cleanPhone = phone ? normalizeBdPhone(phone) : '';
    return this.orders.filter(
      (o) =>
        o.customerId === userId ||
        (cleanEmail && o.email.toLowerCase() === cleanEmail) ||
        (cleanPhone && normalizeBdPhone(o.contactNumber) === cleanPhone)
    );
  }

  public trackOrder(query: string): Order | null {
    const clean = query.trim().toLowerCase();
    if (!clean) return null;
    const digits = clean.replace(/\D/g, '');
    return (
      this.orders.find(
        (o) =>
          o.orderNumber.toLowerCase() === clean ||
          (o.trackingNumber || '').toLowerCase() === clean ||
          (digits.length >= 6 && o.contactNumber.replace(/\D/g, '').endsWith(digits))
      ) || null
    );
  }

  public updateOrderStatus(orderId: string, newStatus: OrderStatus, updatedBy: string, note?: string): Order {
    const ord = this.orders.find((o) => o.id === orderId);
    if (!ord) {
      throw Object.assign(new Error('Order not found.'), { status: 404, code: 'ORDER_NOT_FOUND' });
    }
    const nowIso = new Date().toISOString();
    ord.orderStatus = newStatus;
    if (newStatus === 'paid' || newStatus === 'delivered') {
      ord.paymentStatus = 'paid';
    } else if (newStatus === 'refunded') {
      ord.paymentStatus = 'refunded';
    }
    ord.statusHistory.push({
      status: newStatus,
      timestamp: nowIso,
      updatedBy,
      note: note || `Status transitioned to ${newStatus}`
    });
    this.save();
    return ord;
  }

  public cancelOrder(orderId: string, reason: string, updatedBy: string): Order {
    const ord = this.orders.find((o) => o.id === orderId);
    if (!ord) {
      throw Object.assign(new Error('Order not found.'), { status: 404, code: 'ORDER_NOT_FOUND' });
    }
    if (ord.orderStatus === 'cancelled' || ord.orderStatus === 'returned' || ord.orderStatus === 'refunded') {
      throw Object.assign(new Error(`Order ${ord.orderNumber} is already ${ord.orderStatus}.`), {
        status: 409,
        code: 'ORDER_ALREADY_CLOSED'
      });
    }
    if (ord.orderStatus === 'shipped' || ord.orderStatus === 'delivered') {
      throw Object.assign(new Error('Shipped or delivered orders cannot be cancelled directly.'), {
        status: 409,
        code: 'ORDER_CANNOT_CANCEL'
      });
    }

    for (const item of ord.items) {
      const prod = this.products.find((p) => p.id === item.productId);
      const variant = prod?.variants.find((v) => v.id === item.variantId);
      if (prod && variant) {
        variant.stock += item.quantity;
        prod.availableQuantity = prod.variants.reduce((sum, v) => sum + v.stock, 0);
        if (prod.isFlashDeal && typeof prod.flashStockLeft === 'number') {
          prod.flashStockLeft += item.quantity;
          prod.flashSoldCount = Math.max(0, (prod.flashSoldCount || 0) - item.quantity);
        }
      }
    }

    ord.orderStatus = 'cancelled';
    ord.statusHistory.push({
      status: 'cancelled',
      timestamp: new Date().toISOString(),
      updatedBy,
      note: `Cancellation reason: ${reason}`
    });
    this.save();
    return ord;
  }

  public exportSnapshot(): PersistedCommerceData {
    return {
      products: structuredClone(this.products),
      coupons: structuredClone(this.coupons),
      orders: structuredClone(this.orders),
      paymentSessions: structuredClone(this.paymentSessions),
      heroBanners: structuredClone(this.heroBanners),
      categories: structuredClone(this.categories),
      websiteSettings: structuredClone(this.websiteSettings),
      supportMessages: structuredClone(this.supportMessages),
      returnRequests: structuredClone(this.returnRequests),
      expenses: structuredClone(this.expenses),
      shipments: structuredClone(this.shipments),
      couriers: structuredClone(this.couriers),
      productReviews: structuredClone(this.productReviews),
      seoSettings: structuredClone(this.seoSettings)
    };
  }

  public restoreSnapshot(snapshot: {
    products?: Product[];
    coupons?: Coupon[];
    orders?: Order[];
    paymentSessions?: PaymentSessionRecord[];
    heroBanners?: HeroBannerSlide[];
    categories?: StoreCategory[];
    websiteSettings?: WebsiteSettings;
    supportMessages?: SupportMessage[];
    returnRequests?: ReturnRequest[];
    expenses?: ExpenseRecord[];
    shipments?: ShipmentRecord[];
    couriers?: CourierCompany[];
    productReviews?: ProductReviewRecord[];
    seoSettings?: SeoSettings;
  }): { products: number; coupons: number; orders: number; paymentSessions: number } {
    if (Array.isArray(snapshot.products)) {
      this.products = dedupeProducts(structuredClone(snapshot.products)).products;
    }
    if (Array.isArray(snapshot.coupons)) {
      this.coupons = structuredClone(snapshot.coupons);
    }
    if (Array.isArray(snapshot.orders)) {
      this.orders = structuredClone(snapshot.orders);
    }
    if (Array.isArray(snapshot.paymentSessions)) {
      this.paymentSessions = structuredClone(snapshot.paymentSessions);
    }
    if (Array.isArray(snapshot.heroBanners) && snapshot.heroBanners.length > 0) {
      this.heroBanners = structuredClone(snapshot.heroBanners);
    }
    if (Array.isArray(snapshot.categories) && snapshot.categories.length > 0) {
      this.categories = structuredClone(snapshot.categories);
    }
    if (snapshot.websiteSettings && typeof snapshot.websiteSettings === 'object') {
      this.websiteSettings = {
        ...structuredClone(DEFAULT_WEBSITE_SETTINGS),
        ...structuredClone(snapshot.websiteSettings),
        paymentConfig: this.normalizePaymentConfig(snapshot.websiteSettings.paymentConfig)
      };
    }
    if (Array.isArray(snapshot.supportMessages)) {
      this.supportMessages = structuredClone(snapshot.supportMessages);
    }
    if (Array.isArray(snapshot.returnRequests)) {
      this.returnRequests = structuredClone(snapshot.returnRequests);
    }
    if (Array.isArray(snapshot.expenses)) {
      this.expenses = structuredClone(snapshot.expenses);
    }
    if (Array.isArray(snapshot.shipments)) {
      this.shipments = structuredClone(snapshot.shipments);
    }
    if (Array.isArray(snapshot.couriers) && snapshot.couriers.length > 0) {
      this.couriers = structuredClone(snapshot.couriers);
    }
    if (Array.isArray(snapshot.productReviews)) {
      this.productReviews = structuredClone(snapshot.productReviews);
    }
    if (snapshot.seoSettings && typeof snapshot.seoSettings === 'object') {
      this.seoSettings = { ...structuredClone(DEFAULT_SEO_SETTINGS), ...structuredClone(snapshot.seoSettings) };
    }
    this.idempotencyMap.clear();
    this.save();
    return {
      products: this.products.length,
      coupons: this.coupons.length,
      orders: this.orders.length,
      paymentSessions: this.paymentSessions.length
    };
  }
}
