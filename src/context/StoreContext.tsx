import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  getDocs,
  type FieldValue
} from 'firebase/firestore';
import { auth, db, validateFirestoreConnection } from '../config/firebase';
import {
  dedupeProducts,
  findProductConflict,
  isDuplicateOfAny,
  normalizeProductEntry
} from '../utils/productUniqueness';
import {
  Product,
  Order,
  OrderStatus,
  InventoryTransaction,
  Supplier,
  PurchaseOrder,
  Expense,
  AuditLog,
  BangladeshAddress,
  CartItem,
  PaymentMethod,
  PaymentStatus,
  Coupon,
  ProductBid,
  ProductReview,
  HeroBannerSlide,
  StoreCategory,
  WebsiteSettings,
  SupportMessage,
  ReturnRequest,
  ReturnStatus
} from '../types';
import {
  INITIAL_PRODUCTS,
  INITIAL_ORDERS,
  INITIAL_SUPPLIERS,
  INITIAL_EXPENSES,
  INITIAL_COUPONS,
  INITIAL_BIDS,
  INITIAL_HERO_BANNERS,
  INITIAL_CATEGORIES,
  INITIAL_WEBSITE_SETTINGS
} from '../config/constants';
import { useAuth } from './AuthContext';
import { useCart } from './CartContext';
import { useNotification } from './NotificationContext';
import { getPaymentChannelName } from '../config/epsPaymentOptions';
import { handleFirestoreError, OperationType } from '../utils/firestoreError';
import { apiRequest, ApiError } from '../services/apiClient';

interface FinancialSummary {
  grossSales: number;
  totalDiscounts: number;
  totalRefunds: number;
  netSales: number;
  cogs: number;
  grossProfit: number;
  operatingExpenses: number;
  gatewayFees: number;
  netProfit: number;
  profitMarginPercent: number;
  totalOrders: number;
  averageOrderValue: number;
  inventoryValuation: number;
  lowStockItemsCount: number;
}

interface StoreContextType {
  products: Product[];
  orders: Order[];
  transactions: InventoryTransaction[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  expenses: Expense[];
  auditLogs: AuditLog[];
  coupons: Coupon[];
  bids: ProductBid[];
  heroBanners: HeroBannerSlide[];
  categories: StoreCategory[];
  websiteSettings: WebsiteSettings;
  supportMessages: SupportMessage[];
  returnRequests: ReturnRequest[];
  wishlistIds: string[];
  compareIds: string[];
  syncStatus: 'online' | 'offline' | 'syncing';

  // Product actions
  addProduct: (product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateProduct: (id: string, updates: Partial<Product>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  adjustVariantStock: (
    productId: string,
    variantId: string,
    adjustment: number,
    type: 'stock_adjustment' | 'damaged_stock',
    reason: string
  ) => Promise<void>;
  addProductReview: (productId: string, review: Omit<ProductReview, 'id' | 'date'>) => Promise<void>;

  // Order actions
  createOrder: (orderData: {
    customerName: string;
    contactNumber: string;
    email: string;
    shippingAddress: BangladeshAddress;
    billingAddress: BangladeshAddress;
    items: CartItem[];
    subtotal: number;
    discount: number;
    shippingFee: number;
    grandTotal: number;
    couponCode?: string;
    paymentMethod: PaymentMethod;
    paymentStatus?: PaymentStatus;
    paymentSessionId?: string;
    transactionId?: string;
    emiPlan?: 'full' | '3m' | '6m' | '12m';
    orderNumber?: string;
    idempotencyKey?: string;
    remarks?: string;
  }) => Promise<Order>;
  updateOrderStatus: (orderId: string, newStatus: OrderStatus, note?: string) => Promise<void>;
  cancelOrder: (orderId: string, reason: string) => Promise<void>;

  // Bidding & Vouchers
  submitBid: (bidData: {
    product: Product;
    bidAmount: number;
    quantity: number;
    customerPhone: string;
    note?: string;
  }) => Promise<ProductBid>;
  respondToBid: (
    bidId: string,
    status: 'accepted' | 'countered' | 'declined',
    counterAmount?: number
  ) => Promise<void>;
  addCoupon: (coupon: Omit<Coupon, 'id' | 'usageCount'>) => Promise<void>;
  updateCoupon: (couponId: string, updates: Partial<Omit<Coupon, 'id' | 'usageCount'>>) => Promise<void>;
  deleteCoupon: (couponId: string) => Promise<void>;
  toggleCouponStatus: (couponId: string) => Promise<void>;

  // Hero Banners
  updateHeroBanners: (slides: HeroBannerSlide[]) => Promise<HeroBannerSlide[]>;
  resetHeroBanners: () => Promise<HeroBannerSlide[]>;

  // Categories, Settings & Support
  saveCategories: (categories: StoreCategory[]) => Promise<StoreCategory[]>;
  saveWebsiteSettings: (settings: Partial<WebsiteSettings>) => Promise<WebsiteSettings>;
  submitSupportMessage: (payload: {
    name: string;
    email: string;
    phone?: string;
    subject: string;
    orderNumber?: string;
    message: string;
  }) => Promise<SupportMessage>;
  refreshSupportMessages: () => Promise<void>;
  updateSupportMessageStatus: (id: string, status: SupportMessage['status'], adminNote?: string) => Promise<void>;

  // Wishlist (works for both guests and signed-in users)
  isWishlisted: (productId: string) => boolean;
  toggleWishlistItem: (productId: string) => void;
  clearWishlist: () => void;

  // Product Comparison (up to 4 items)
  isCompared: (productId: string) => boolean;
  toggleCompareItem: (productId: string) => void;
  clearCompare: () => void;

  // Returns & Refunds
  submitReturnRequest: (payload: {
    orderNumber: string;
    customerName?: string;
    customerEmail?: string;
    customerPhone?: string;
    reason: string;
    resolution: ReturnRequest['resolution'];
    details: string;
    refundMethod?: string;
  }) => Promise<ReturnRequest>;
  fetchMyReturnRequests: () => Promise<ReturnRequest[]>;
  trackReturnRequest: (query: string) => Promise<ReturnRequest | null>;
  refreshReturnRequests: () => Promise<void>;
  updateReturnRequestStatus: (id: string, status: ReturnStatus, adminNote?: string) => Promise<void>;

  // Supplier & Purchasing
  addSupplier: (supplier: Omit<Supplier, 'id'>) => Promise<void>;
  createPurchaseOrder: (po: Omit<PurchaseOrder, 'id' | 'poNumber'>) => Promise<void>;
  receivePurchaseOrder: (poId: string) => Promise<void>;

  // Expenses
  addExpense: (expense: Omit<Expense, 'id'>) => Promise<void>;

  // Reporting & Financials
  financialSummary: FinancialSummary;
  dateRange: 'today' | '7days' | 'month' | 'year' | 'all';
  setDateRange: (range: 'today' | '7days' | 'month' | 'year' | 'all') => void;

  // Data Management & Backups
  exportDataJson: () => string;
  exportSalesCsv: () => string;
  exportInventoryCsv: () => string;
  exportFinancialCsv: () => string;
  runManualBackup: () => void;
  lastBackupDate: string | null;
  getStorefrontSnapshotPayload: () => {
    products: Product[];
    orders: Order[];
    coupons: Coupon[];
    transactions: InventoryTransaction[];
    suppliers: Supplier[];
    purchaseOrders: PurchaseOrder[];
    expenses: Expense[];
    bids: ProductBid[];
    auditLogs: AuditLog[];
    heroBanners: HeroBannerSlide[];
    categories: StoreCategory[];
    websiteSettings: WebsiteSettings;
  };
  restoreStoreSnapshot: (snapshot: {
    products?: Product[];
    orders?: Order[];
    coupons?: Coupon[];
    transactions?: InventoryTransaction[];
    suppliers?: Supplier[];
    purchaseOrders?: PurchaseOrder[];
    expenses?: Expense[];
    bids?: ProductBid[];
    auditLogs?: AuditLog[];
    heroBanners?: HeroBannerSlide[];
    categories?: StoreCategory[];
    websiteSettings?: WebsiteSettings;
  }) => Promise<{ firestoreSynced: number }>;
  pullFirestoreBackup: () => Promise<{
    products: Product[];
    orders: Order[];
    coupons: Coupon[];
    bids: ProductBid[];
    transactions: InventoryTransaction[];
    suppliers: Supplier[];
    expenses: Expense[];
  }>;
  syncFirestoreCollections: () => Promise<{ docCount: number }>;
  gdprExportUserData: (email: string) => any;
  gdprEraseUserData: (email: string) => Promise<void>;
}

const StoreContext = createContext<StoreContextType | null>(null);

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function buildFirestoreUpdate(
  updates: Record<string, unknown>
): Record<string, unknown | FieldValue> {
  const payload: Record<string, unknown | FieldValue> = {};
  for (const [k, v] of Object.entries(updates)) {
    payload[k] = v === undefined ? deleteField() : stripUndefinedDeep(v);
  }
  return payload;
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, isManager, toggleWishlist } = useAuth();
  const { reconcileCartWithProducts } = useCart();
  const fbUser = auth.currentUser;
  const { addToast, addNotification } = useNotification();

  const [products, setProducts] = useState<Product[]>(() => {
    const saved = localStorage.getItem('sd_products');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const { products: uniqueParsed, removedCount } = dedupeProducts(parsed);
          const batchFlag = 'sd_catalog_batch_20261228_v2';
          if (!localStorage.getItem(batchFlag)) {
            const additions = INITIAL_PRODUCTS.filter(
              (p) => Number(p.id.replace('prod-', '')) >= 9 && !isDuplicateOfAny(uniqueParsed, p)
            );
            const merged = additions.length > 0
              ? dedupeProducts([...additions, ...uniqueParsed]).products
              : uniqueParsed;
            localStorage.setItem(batchFlag, '1');
            localStorage.setItem('sd_products', JSON.stringify(merged));
            return merged;
          }
          if (removedCount > 0) {
            localStorage.setItem('sd_products', JSON.stringify(uniqueParsed));
          }
          return uniqueParsed;
        }
      } catch { /* ignore */ }
    }
    return dedupeProducts(INITIAL_PRODUCTS).products;
  });

  const [orders, setOrders] = useState<Order[]>(() => {
    const saved = localStorage.getItem('sd_orders');
    if (saved) {
      try { return JSON.parse(saved); } catch { /* ignore */ }
    }
    return INITIAL_ORDERS;
  });

  const [transactions, setTransactions] = useState<InventoryTransaction[]>(() => {
    const saved = localStorage.getItem('sd_transactions');
    if (saved) {
      try { return JSON.parse(saved); } catch { /* ignore */ }
    }
    return INITIAL_PRODUCTS.flatMap((p) =>
      p.variants.map((v) => ({
        id: `tx-init-${v.id}`,
        productId: p.id,
        productName: p.name,
        variantId: v.id,
        variantSku: v.sku,
        transactionType: 'opening_stock' as const,
        quantityIn: v.stock,
        quantityOut: 0,
        previousQuantity: 0,
        newQuantity: v.stock,
        referenceNumber: 'SD-INIT-2026',
        remarks: 'Opening TheSteps warehouse inventory baseline',
        transactionDate: '2026-10-01T00:00:00.000Z',
        userId: 'system'
      }))
    );
  });

  const [suppliers, setSuppliers] = useState<Supplier[]>(() => {
    const saved = localStorage.getItem('sd_suppliers');
    if (saved) {
      try { return JSON.parse(saved); } catch { /* ignore */ }
    }
    return INITIAL_SUPPLIERS;
  });

  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>(() => {
    const saved = localStorage.getItem('sd_pos');
    if (saved) {
      try { return JSON.parse(saved); } catch { /* ignore */ }
    }
    return [
      {
        id: 'po-01',
        poNumber: 'PO-2026-001',
        supplierId: 'sup-001',
        supplierName: 'Motion View & Tech Imports BD',
        purchaseDate: '2026-10-20',
        items: [
          {
            productId: 'prod-001',
            variantId: 'var-101',
            variantSku: 'WTCH-TIT-BLK',
            productName: 'Amazfit Active Titanium AMOLED Smart Watch',
            size: 'Standard',
            color: 'Obsidian Black',
            quantity: 25,
            unitCost: 4650,
            subtotal: 116250
          }
        ],
        totalAmount: 116250,
        paymentStatus: 'paid',
        receivedStatus: 'received',
        notes: 'Initial smartwatch campaign stock allocation'
      }
    ];
  });

  const [expenses, setExpenses] = useState<Expense[]>(() => {
    const saved = localStorage.getItem('sd_expenses');
    if (saved) {
      try { return JSON.parse(saved); } catch { /* ignore */ }
    }
    return INITIAL_EXPENSES;
  });

  const [coupons, setCoupons] = useState<Coupon[]>(() => {
    const saved = localStorage.getItem('sd_coupons');
    if (saved) {
      try { return JSON.parse(saved); } catch { /* ignore */ }
    }
    return INITIAL_COUPONS;
  });

  const [bids, setBids] = useState<ProductBid[]>(() => {
    const saved = localStorage.getItem('sd_bids');
    if (saved) {
      try { return JSON.parse(saved); } catch { /* ignore */ }
    }
    return INITIAL_BIDS;
  });

  const [heroBanners, setHeroBanners] = useState<HeroBannerSlide[]>(() => {
    const saved = localStorage.getItem('sd_hero_banners');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch { /* ignore */ }
    }
    return INITIAL_HERO_BANNERS;
  });

  const [categories, setCategories] = useState<StoreCategory[]>(() => {
    const saved = localStorage.getItem('sd_categories');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch { /* ignore */ }
    }
    return INITIAL_CATEGORIES;
  });

  const [websiteSettings, setWebsiteSettings] = useState<WebsiteSettings>(() => {
    const saved = localStorage.getItem('sd_website_settings');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') return { ...INITIAL_WEBSITE_SETTINGS, ...parsed };
      } catch { /* ignore */ }
    }
    return INITIAL_WEBSITE_SETTINGS;
  });

  const [supportMessages, setSupportMessages] = useState<SupportMessage[]>(() => {
    const saved = localStorage.getItem('sd_support_messages');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch { /* ignore */ }
    }
    return [];
  });

  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    const saved = localStorage.getItem('sd_wishlist');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.filter((id) => typeof id === 'string');
      } catch { /* ignore */ }
    }
    return [];
  });

  const [compareIds, setCompareIds] = useState<string[]>(() => {
    const saved = localStorage.getItem('sd_compare');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.filter((id) => typeof id === 'string').slice(0, 4);
      } catch { /* ignore */ }
    }
    return [];
  });

  const [returnRequests, setReturnRequests] = useState<ReturnRequest[]>(() => {
    const saved = localStorage.getItem('sd_returns');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch { /* ignore */ }
    }
    return [];
  });

  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => {
    const saved = localStorage.getItem('sd_audit_logs');
    if (saved) {
      try { return JSON.parse(saved); } catch { /* ignore */ }
    }
    return [
      {
        id: 'log-01',
        action: 'SYSTEM_BOOT',
        entity: 'System',
        entityId: 'thesteps-main',
        details: 'TheSteps Commerce Platform initialized with hardened Firestore rules & audit logging.',
        performedBy: 'faruk017@gmail.com',
        performedByName: 'Faruk (Platform Owner)',
        timestamp: new Date().toISOString()
      }
    ];
  });

  const [syncStatus, setSyncStatus] = useState<'online' | 'offline' | 'syncing'>('online');
  const [dateRange, setDateRange] = useState<'today' | '7days' | 'month' | 'year' | 'all'>('month');
  const [lastBackupDate, setLastBackupDate] = useState<string | null>(() => localStorage.getItem('sd_last_backup'));

  useEffect(() => {
    localStorage.setItem('sd_products', JSON.stringify(products));
    reconcileCartWithProducts(products);
  }, [products, reconcileCartWithProducts]);

  useEffect(() => {
    localStorage.setItem('sd_orders', JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    localStorage.setItem('sd_transactions', JSON.stringify(transactions));
  }, [transactions]);

  useEffect(() => {
    localStorage.setItem('sd_suppliers', JSON.stringify(suppliers));
  }, [suppliers]);

  useEffect(() => {
    localStorage.setItem('sd_pos', JSON.stringify(purchaseOrders));
  }, [purchaseOrders]);

  useEffect(() => {
    localStorage.setItem('sd_expenses', JSON.stringify(expenses));
  }, [expenses]);

  useEffect(() => {
    localStorage.setItem('sd_coupons', JSON.stringify(coupons));
  }, [coupons]);

  useEffect(() => {
    localStorage.setItem('sd_bids', JSON.stringify(bids));
  }, [bids]);

  useEffect(() => {
    localStorage.setItem('sd_hero_banners', JSON.stringify(heroBanners));
  }, [heroBanners]);

  useEffect(() => {
    localStorage.setItem('sd_categories', JSON.stringify(categories));
  }, [categories]);

  useEffect(() => {
    localStorage.setItem('sd_website_settings', JSON.stringify(websiteSettings));
  }, [websiteSettings]);

  useEffect(() => {
    localStorage.setItem('sd_support_messages', JSON.stringify(supportMessages));
  }, [supportMessages]);

  useEffect(() => {
    localStorage.setItem('sd_wishlist', JSON.stringify(wishlistIds));
  }, [wishlistIds]);

  useEffect(() => {
    localStorage.setItem('sd_compare', JSON.stringify(compareIds));
  }, [compareIds]);

  useEffect(() => {
    localStorage.setItem('sd_returns', JSON.stringify(returnRequests));
  }, [returnRequests]);

  // Merge user profile wishlist on sign-in
  useEffect(() => {
    if (currentUser?.savedWishlist && Array.isArray(currentUser.savedWishlist) && currentUser.savedWishlist.length > 0) {
      setWishlistIds((prev) => Array.from(new Set([...currentUser.savedWishlist!, ...prev])));
    }
  }, [currentUser?.uid]);

  useEffect(() => {
    let active = true;
    apiRequest<{ slides?: HeroBannerSlide[] }>('/api/commerce/hero-banners')
      .then((res) => {
        if (active && Array.isArray(res?.slides) && res.slides.length > 0) {
          setHeroBanners(res.slides);
        }
      })
      .catch(() => { /* fallback */ });

    apiRequest<{ categories?: StoreCategory[] }>('/api/commerce/categories')
      .then((res) => {
        if (active && Array.isArray(res?.categories) && res.categories.length > 0) {
          setCategories(res.categories);
        }
      })
      .catch(() => { /* fallback */ });

    apiRequest<{ settings?: WebsiteSettings }>('/api/commerce/settings')
      .then((res) => {
        if (active && res?.settings) {
          setWebsiteSettings((prev) => ({ ...prev, ...res.settings }));
        }
      })
      .catch(() => { /* fallback */ });

    apiRequest<{ coupons?: Coupon[] }>('/api/commerce/coupons')
      .then((res) => {
        if (active && Array.isArray(res?.coupons) && res.coupons.length > 0) {
          setCoupons(res.coupons);
        }
      })
      .catch(() => { /* fallback */ });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isManager) return;
    let active = true;
    apiRequest<{ messages?: SupportMessage[] }>('/api/commerce/support-messages')
      .then((res) => {
        if (active && Array.isArray(res?.messages)) {
          setSupportMessages(res.messages);
        }
      })
      .catch(() => { /* fallback */ });
    apiRequest<{ returns?: ReturnRequest[] }>('/api/commerce/returns')
      .then((res) => {
        if (active && Array.isArray(res?.returns)) {
          setReturnRequests(res.returns);
        }
      })
      .catch(() => { /* fallback */ });
    return () => {
      active = false;
    };
  }, [isManager]);

  useEffect(() => {
    localStorage.setItem('sd_audit_logs', JSON.stringify(auditLogs));
  }, [auditLogs]);

  const addAuditLog = (action: string, entity: string, entityId: string, details: string) => {
    const newLog: AuditLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      action,
      entity,
      entityId,
      details,
      performedBy: currentUser?.email || 'guest@thesteps.com.bd',
      performedByName: currentUser?.displayName || 'System Guest',
      timestamp: new Date().toISOString()
    };
    setAuditLogs((prev) => [newLog, ...prev]);
  };

  // Validate Firestore connectivity on boot and sync catalog if authenticated admin
  useEffect(() => {
    let isMounted = true;
    const syncFirestore = async () => {
      try {
        setSyncStatus('syncing');
        const reachable = await validateFirestoreConnection();
        if (!reachable) {
          if (isMounted) setSyncStatus('offline');
          return;
        }
        const productsSnap = await getDocs(collection(db, 'products'));
        if (productsSnap.empty && fbUser && isManager) {
          for (const p of dedupeProducts(INITIAL_PRODUCTS).products) {
            await setDoc(doc(db, 'products', p.id), stripUndefinedDeep(p));
          }
        } else if (!productsSnap.empty && fbUser && isManager) {
          const cloudProducts = productsSnap.docs.map((snap) => ({
            ...(snap.data() as Product),
            id: snap.id
          }));
          const { removedIds } = dedupeProducts(cloudProducts);
          if (removedIds.length > 0) {
            for (const dupId of removedIds) {
              await deleteDoc(doc(db, 'products', dupId));
            }
          }
        }
        if (isMounted) setSyncStatus('online');
      } catch (err) {
        console.warn('Firestore sync running in local offline fallback:', err);
        if (isMounted) setSyncStatus('offline');
      }
    };

    syncFirestore();
    return () => { isMounted = false; };
  }, [fbUser, isManager]);

  // --- Product & Storefront Banner Management ---
  const assertManagerAccess = (actionName: string) => {
    if (!isManager) {
      addToast('Access Restricted', `Only authorized administrators can ${actionName}.`, 'error');
      throw new Error(`Unauthorized: Customer accounts cannot ${actionName}.`);
    }
  };

  const updateHeroBanners = async (slides: HeroBannerSlide[]): Promise<HeroBannerSlide[]> => {
    assertManagerAccess('update hero banners');
    try {
      const res = await apiRequest<{ slides: HeroBannerSlide[] }>('/api/commerce/hero-banners', {
        method: 'PUT',
        body: { slides }
      });
      const updated = Array.isArray(res?.slides) && res.slides.length > 0 ? res.slides : slides;
      setHeroBanners(updated);
      addAuditLog(
        'UPDATE_HERO_BANNERS',
        'Storefront',
        'hero-banners',
        `Published ${updated.length} storefront hero banner slide(s).`
      );
      addToast('Hero Banners Published', 'Storefront hero banner updated successfully.', 'success');
      return updated;
    } catch (err: any) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403 || err.status === 400)) {
        addToast('Hero Banner Update Failed', err.message, 'error');
        throw err;
      }
      throw err;
    }
  };

  const resetHeroBanners = async (): Promise<HeroBannerSlide[]> => {
    assertManagerAccess('reset hero banners');
    const res = await apiRequest<{ slides: HeroBannerSlide[] }>('/api/commerce/hero-banners/reset', {
      method: 'POST'
    });
    const slides = Array.isArray(res?.slides) && res.slides.length > 0 ? res.slides : INITIAL_HERO_BANNERS;
    setHeroBanners(slides);
    addAuditLog(
      'RESET_HERO_BANNERS',
      'Storefront',
      'hero-banners',
      'Restored storefront hero banners to default campaign slides.'
    );
    addToast('Hero Banners Reset', 'Default campaign hero banners restored.', 'info');
    return slides;
  };

  const addProduct = async (productData: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
    assertManagerAccess('add products');
    const conflict = findProductConflict(products, productData);
    if (conflict) {
      const msg = `A unique product is required — ${conflict.field.toUpperCase()} "${conflict.value}" is already used by "${conflict.existingProductName}".`;
      addToast('Duplicate Product Blocked', msg, 'error');
      throw new Error(msg);
    }

    const id = `prod-${Date.now()}`;
    const newProduct: Product = stripUndefinedDeep(
      normalizeProductEntry({
        ...productData,
        id,
        shopName: productData.shopName || currentUser?.shopName || 'TheSteps Official',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      })
    );

    if (fbUser) {
      try {
        await setDoc(doc(db, 'products', id), newProduct);
      } catch (e) {
        handleFirestoreError(e, OperationType.CREATE, `products/${id}`);
      }
    }

    setProducts((prev) => dedupeProducts([newProduct, ...prev]).products);

    newProduct.variants.forEach((v) => {
      const tx: InventoryTransaction = {
        id: `tx-${Date.now()}-${v.id}`,
        productId: id,
        productName: newProduct.name,
        variantId: v.id,
        variantSku: v.sku,
        transactionType: 'opening_stock',
        quantityIn: v.stock,
        quantityOut: 0,
        previousQuantity: 0,
        newQuantity: v.stock,
        referenceNumber: `ADD-${newProduct.sku}`,
        remarks: 'New product variant catalog entry added',
        transactionDate: new Date().toISOString(),
        userId: currentUser?.email || 'admin'
      };
      setTransactions((prev) => [tx, ...prev]);
    });

    addAuditLog('CREATE_PRODUCT', 'Product', id, `Added product ${newProduct.name} (SKU: ${newProduct.sku})`);
    addToast('Product Published', `${newProduct.name} is now live on TheSteps.`, 'success');

    return id;
  };

  const updateProduct = async (id: string, updates: Partial<Product>) => {
    assertManagerAccess('update products');
    const existing = products.find((p) => p.id === id);
    if (existing) {
      const candidate = { ...existing, ...updates };
      const conflict = findProductConflict(products, candidate, id);
      if (conflict) {
        const msg = `Cannot save duplicate ${conflict.field.toUpperCase()} "${conflict.value}" — already used by "${conflict.existingProductName}".`;
        addToast('Duplicate Product Blocked', msg, 'error');
        throw new Error(msg);
      }
    }

    const updatedTimestamp = new Date().toISOString();

    if (fbUser) {
      try {
        await updateDoc(
          doc(db, 'products', id),
          buildFirestoreUpdate({ ...updates, updatedAt: updatedTimestamp })
        );
      } catch (e) {
        handleFirestoreError(e, OperationType.UPDATE, `products/${id}`);
      }
    }

    setProducts((prev) =>
      dedupeProducts(
        prev.map((p) =>
          p.id === id
            ? stripUndefinedDeep(normalizeProductEntry({ ...p, ...updates, updatedAt: updatedTimestamp }))
            : p
        )
      ).products
    );

    addAuditLog('UPDATE_PRODUCT', 'Product', id, `Updated product fields: ${Object.keys(updates).join(', ')}`);
    addToast('Product Updated', 'Catalog changes saved successfully.', 'info');
  };

  const deleteProduct = async (id: string) => {
    assertManagerAccess('delete products');
    const toDelete = products.find((p) => p.id === id);
    setProducts((prev) => prev.filter((p) => p.id !== id));
    addAuditLog('DELETE_PRODUCT', 'Product', id, `Deleted product ${toDelete?.name || id}`);
    addToast('Product Deleted', 'Removed from TheSteps catalog.', 'info');

    if (fbUser) {
      try {
        await deleteDoc(doc(db, 'products', id));
      } catch (e) {
        handleFirestoreError(e, OperationType.DELETE, `products/${id}`);
      }
    }
  };

  const adjustVariantStock = async (
    productId: string,
    variantId: string,
    adjustment: number,
    type: 'stock_adjustment' | 'damaged_stock',
    reason: string
  ) => {
    assertManagerAccess('adjust inventory stock');
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    const variant = product.variants.find((v) => v.id === variantId);
    if (!variant) return;

    const prevStock = variant.stock;
    const newStock = Math.max(0, prevStock + adjustment);
    const qtyIn = adjustment > 0 ? adjustment : 0;
    const qtyOut = adjustment < 0 ? Math.abs(adjustment) : 0;

    const updatedVariants = product.variants.map((v) =>
      v.id === variantId ? { ...v, stock: newStock } : v
    );
    const totalAvailable = updatedVariants.reduce((sum, v) => sum + v.stock, 0);
    const updatedTimestamp = new Date().toISOString();

    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId
          ? { ...p, variants: updatedVariants, availableQuantity: totalAvailable, updatedAt: updatedTimestamp }
          : p
      )
    );

    const tx: InventoryTransaction = {
      id: `tx-${Date.now()}-${variantId}`,
      productId,
      productName: product.name,
      variantId,
      variantSku: variant.sku,
      transactionType: type,
      quantityIn: qtyIn,
      quantityOut: qtyOut,
      previousQuantity: prevStock,
      newQuantity: newStock,
      referenceNumber: `ADJ-${Date.now().toString().slice(-6)}`,
      remarks: reason || `Manual adjustment by ${currentUser?.displayName}`,
      transactionDate: updatedTimestamp,
      userId: currentUser?.email || 'admin'
    };
    setTransactions((prev) => [tx, ...prev]);

    addAuditLog(
      'STOCK_ADJUSTMENT',
      'Inventory',
      variant.sku,
      `${type}: ${variant.sku} adjusted by ${adjustment > 0 ? '+' : ''}${adjustment} (${prevStock} -> ${newStock}). Reason: ${reason}`
    );

    if (newStock <= variant.minStockAlert) {
      addNotification(
        'Low Stock Warning',
        `${product.name} (${variant.color}) has only ${newStock} units remaining.`,
        'inventory'
      );
    }

    addToast('Stock Adjusted', `Stock for ${variant.sku} updated to ${newStock} units.`, 'success');

    if (fbUser) {
      try {
        await updateDoc(doc(db, 'products', productId), {
          variants: updatedVariants,
          availableQuantity: totalAvailable,
          updatedAt: updatedTimestamp
        });
      } catch (e) {
        handleFirestoreError(e, OperationType.UPDATE, `products/${productId}`);
      }
    }
  };

  const addProductReview = async (productId: string, review: Omit<ProductReview, 'id' | 'date'>) => {
    const newReview: ProductReview = {
      ...review,
      id: `rev-${Date.now()}`,
      date: new Date().toISOString().split('T')[0]
    };

    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== productId) return p;
        const existingReviews = p.reviews || [];
        const updatedReviews = [newReview, ...existingReviews];
        const newCount = (p.reviewsCount || 0) + 1;
        const totalScore = p.rating * (p.reviewsCount || 0) + review.rating;
        const avgRating = Number((totalScore / newCount).toFixed(1));
        return {
          ...p,
          reviews: updatedReviews,
          reviewsCount: newCount,
          rating: avgRating
        };
      })
    );
    addToast('Review Submitted', 'Thank you for sharing your verified TheSteps feedback.', 'success');
  };

  // --- Order Creation ---
  const createOrder = async (orderData: {
    customerName: string;
    contactNumber: string;
    email: string;
    shippingAddress: BangladeshAddress;
    billingAddress: BangladeshAddress;
    items: CartItem[];
    subtotal: number;
    discount: number;
    shippingFee: number;
    grandTotal: number;
    couponCode?: string;
    paymentMethod: PaymentMethod;
    paymentStatus?: PaymentStatus;
    paymentSessionId?: string;
    transactionId?: string;
    emiPlan?: 'full' | '3m' | '6m' | '12m';
    orderNumber?: string;
    idempotencyKey?: string;
    remarks?: string;
  }): Promise<Order> => {
    let serverOrder: Order | null = null;
    try {
      const response = await apiRequest<{ order: Order }>('/api/commerce/orders', {
        method: 'POST',
        body: {
          customerName: orderData.customerName,
          contactNumber: orderData.contactNumber,
          email: orderData.email,
          shippingAddress: orderData.shippingAddress,
          billingAddress: orderData.billingAddress,
          items: orderData.items,
          couponCode: orderData.couponCode,
          paymentMethod: orderData.paymentMethod,
          paymentSessionId: orderData.paymentSessionId,
          transactionId: orderData.transactionId,
          remarks: orderData.remarks,
          idempotencyKey: orderData.idempotencyKey
        }
      });
      if (response?.order) {
        serverOrder = response.order;
      }
    } catch (err) {
      // Surface authoritative backend validation, stock, coupon, or payment errors
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        throw err;
      }
      // Graceful fallback only on offline / 5xx network failure
      console.warn('Order backend unreachable, completing order in local store fallback:', err);
    }

    const nowIso = new Date().toISOString();
    const orderId = serverOrder?.id || `ord-${Date.now().toString().slice(-6)}`;
    const orderNumber = serverOrder?.orderNumber || orderData.orderNumber || `SD-26-${Date.now().toString().slice(-4)}`;
    const initialOrderStatus: OrderStatus =
      serverOrder?.orderStatus || (orderData.paymentStatus === 'paid' ? 'paid' : 'pending_payment');

    const newOrder: Order = serverOrder || {
      id: orderId,
      orderNumber,
      customerId: currentUser?.uid || 'guest-cust',
      customerName: orderData.customerName,
      contactNumber: orderData.contactNumber,
      email: orderData.email,
      shippingAddress: orderData.shippingAddress,
      billingAddress: orderData.billingAddress,
      items: orderData.items.map((it) => ({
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
      subtotal: orderData.subtotal,
      discount: orderData.discount,
      shippingFee: orderData.shippingFee,
      tax: 0,
      grandTotal: orderData.grandTotal,
      couponCode: orderData.couponCode,
      paymentMethod: orderData.paymentMethod,
      paymentStatus: orderData.paymentStatus || 'pending',
      orderStatus: initialOrderStatus,
      paymentSessionId: orderData.paymentSessionId,
      transactionId: orderData.transactionId || `SD-TRX-${Date.now().toString().slice(-8)}`,
      emiPlan: orderData.emiPlan,
      trackingNumber: `SD-TRK-${Math.floor(100000 + Math.random() * 900000)}`,
      orderDate: nowIso,
      remarks: orderData.remarks || `Order placed via ${getPaymentChannelName(orderData.paymentMethod)}`,
      statusHistory: [
        {
          status: initialOrderStatus,
          timestamp: nowIso,
          updatedBy:
            orderData.paymentStatus === 'paid'
              ? `${getPaymentChannelName(orderData.paymentMethod)} (EPS)`
              : 'Customer Checkout',
          note: `Payment status: ${orderData.paymentStatus || 'pending'}`
        }
      ]
    };

    // Prepare inventory transactions synchronously from current products snapshot
    const saleTransactions: InventoryTransaction[] = [];
    orderData.items.forEach((item) => {
      const targetProd = products.find((p) => p.id === item.productId);
      const targetVar = targetProd?.variants.find((v) => v.id === item.variantId);
      const prevStock = targetVar?.stock ?? 0;
      const newStock = Math.max(0, prevStock - item.quantity);
      saleTransactions.push({
        id: `tx-sale-${Date.now()}-${item.variantId}`,
        productId: item.productId,
        productName: item.productName,
        variantId: item.variantId,
        variantSku: item.variantSku,
        transactionType: 'sales',
        quantityIn: 0,
        quantityOut: item.quantity,
        previousQuantity: prevStock,
        newQuantity: newStock,
        referenceNumber: orderNumber,
        remarks: `Customer Order ${orderNumber} (${orderData.customerName})`,
        transactionDate: nowIso,
        userId: currentUser?.email || 'guest'
      });
    });

    setProducts((prevProducts) =>
      prevProducts.map((prod) => {
        const matchingItems = orderData.items.filter((it) => it.productId === prod.id);
        if (matchingItems.length === 0) return prod;
        let totalSoldForProd = 0;
        const updatedVariants = prod.variants.map((v) => {
          const orderedForVar = matchingItems
            .filter((it) => it.variantId === v.id)
            .reduce((sum, it) => sum + it.quantity, 0);
          if (orderedForVar === 0) return v;
          totalSoldForProd += orderedForVar;
          return {
            ...v,
            stock: Math.max(0, v.stock - orderedForVar)
          };
        });
        return {
          ...prod,
          variants: updatedVariants,
          availableQuantity: updatedVariants.reduce((sum, v) => sum + v.stock, 0),
          ...(prod.isFlashDeal && typeof prod.flashStockLeft === 'number'
            ? {
                flashStockLeft: Math.max(0, prod.flashStockLeft - totalSoldForProd),
                flashSoldCount: (prod.flashSoldCount || 0) + totalSoldForProd
              }
            : {})
        };
      })
    );

    if (saleTransactions.length > 0) {
      setTransactions((prevTx) => [...saleTransactions, ...prevTx]);
    }

    if (orderData.couponCode) {
      const usedCode = orderData.couponCode.trim().toUpperCase();
      setCoupons((prev) =>
        prev.map((c) => (c.code.toUpperCase() === usedCode ? { ...c, usageCount: c.usageCount + 1 } : c))
      );
    }

    setOrders((prev) => [newOrder, ...prev]);

    addAuditLog(
      'ORDER_CREATED',
      'Order',
      orderNumber,
      `New order ${orderNumber} placed by ${orderData.customerName} for ৳${newOrder.grandTotal} via ${getPaymentChannelName(orderData.paymentMethod)}`
    );

    addNotification(
      `New Order #${orderNumber}`,
      `Order total ৳${newOrder.grandTotal.toLocaleString()} via ${getPaymentChannelName(orderData.paymentMethod)} (${orderData.shippingAddress.division}).`,
      'order'
    );

    if (fbUser && fbUser.emailVerified) {
      try {
        await setDoc(
          doc(db, 'orders', newOrder.id),
          stripUndefinedDeep({
            ...newOrder,
            customerId: fbUser.uid
          })
        );
      } catch (e) {
        console.warn('Firestore order sync skipped:', e);
      }
    }

    return newOrder;
  };

  const updateOrderStatus = async (orderId: string, newStatus: OrderStatus, note?: string) => {
    const nowIso = new Date().toISOString();
    const targetOrder = orders.find((o) => o.id === orderId);
    if (!targetOrder) return;

    try {
      await apiRequest(`/api/commerce/orders/${orderId}/status`, {
        method: 'PATCH',
        body: { status: newStatus, note }
      });
    } catch (e) {
      console.warn('Order status backend sync skipped:', e);
    }

    const nextPaymentStatus: PaymentStatus =
      newStatus === 'refunded'
        ? 'refunded'
        : newStatus === 'paid' || newStatus === 'delivered'
        ? 'paid'
        : targetOrder.paymentStatus;

    const updatedStatusHistory = [
      ...targetOrder.statusHistory,
      {
        status: newStatus,
        timestamp: nowIso,
        updatedBy: currentUser?.displayName || 'Admin Supervisor',
        note: note || `Status transitioned to ${newStatus}`
      }
    ];

    setOrders((prev) =>
      prev.map((ord) =>
        ord.id === orderId
          ? {
              ...ord,
              orderStatus: newStatus,
              paymentStatus: nextPaymentStatus,
              statusHistory: updatedStatusHistory
            }
          : ord
      )
    );

    addAuditLog(
      'ORDER_STATUS_UPDATE',
      'Order',
      targetOrder.orderNumber,
      `Order ${targetOrder.orderNumber} status changed to ${newStatus.toUpperCase()}`
    );
    addToast(
      'Order Updated',
      `Order ${targetOrder.orderNumber} is now ${newStatus.replace('_', ' ').toUpperCase()}.`,
      'success'
    );

    if (fbUser && fbUser.emailVerified) {
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          orderStatus: newStatus,
          paymentStatus: nextPaymentStatus,
          statusHistory: updatedStatusHistory
        });
      } catch (e) {
        console.warn('Firestore order update skipped:', e);
      }
    }
  };

  const cancelOrder = async (orderId: string, reason: string) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    if (order.orderStatus === 'cancelled' || order.orderStatus === 'returned' || order.orderStatus === 'refunded') {
      addToast('Already Closed', `Order ${order.orderNumber} is already ${order.orderStatus}.`, 'info');
      return;
    }

    try {
      await apiRequest(`/api/commerce/orders/${orderId}/cancel`, {
        method: 'POST',
        body: { reason }
      });
    } catch (e) {
      console.warn('Order cancel backend sync skipped:', e);
    }

    const nowIso = new Date().toISOString();
    const cancelTransactions: InventoryTransaction[] = [];
    order.items.forEach((item) => {
      const prod = products.find((p) => p.id === item.productId);
      const variant = prod?.variants.find((v) => v.id === item.variantId);
      const prevStock = variant?.stock ?? 0;
      const restoredStock = prevStock + item.quantity;
      cancelTransactions.push({
        id: `tx-cancel-${Date.now()}-${item.variantId}`,
        productId: item.productId,
        productName: item.name,
        variantId: item.variantId,
        variantSku: item.variantSku,
        transactionType: 'cancellation',
        quantityIn: item.quantity,
        quantityOut: 0,
        previousQuantity: prevStock,
        newQuantity: restoredStock,
        referenceNumber: order.orderNumber,
        remarks: `Restocked after cancellation: ${reason}`,
        transactionDate: nowIso,
        userId: currentUser?.email || 'admin'
      });
    });

    setProducts((prevProducts) =>
      prevProducts.map((prod) => {
        const matchingItems = order.items.filter((it) => it.productId === prod.id);
        if (matchingItems.length === 0) return prod;
        let totalRestored = 0;
        const updatedVariants = prod.variants.map((v) => {
          const qtyForVar = matchingItems
            .filter((it) => it.variantId === v.id)
            .reduce((sum, it) => sum + it.quantity, 0);
          if (qtyForVar === 0) return v;
          totalRestored += qtyForVar;
          return {
            ...v,
            stock: v.stock + qtyForVar
          };
        });
        return {
          ...prod,
          variants: updatedVariants,
          availableQuantity: updatedVariants.reduce((sum, v) => sum + v.stock, 0),
          ...(prod.isFlashDeal && typeof prod.flashStockLeft === 'number'
            ? {
                flashStockLeft: prod.flashStockLeft + totalRestored,
                flashSoldCount: Math.max(0, (prod.flashSoldCount || 0) - totalRestored)
              }
            : {})
        };
      })
    );

    if (cancelTransactions.length > 0) {
      setTransactions((prevTx) => [...cancelTransactions, ...prevTx]);
    }

    await updateOrderStatus(orderId, 'cancelled', `Cancellation reason: ${reason}`);
    addToast('Order Cancelled', `Order ${order.orderNumber} cancelled and stock restored.`, 'info');
  };

  // --- Bidding & Vouchers ---
  const submitBid = async ({
    product,
    bidAmount,
    quantity,
    customerPhone,
    note
  }: {
    product: Product;
    bidAmount: number;
    quantity: number;
    customerPhone: string;
    note?: string;
  }): Promise<ProductBid> => {
    const newBid: ProductBid = {
      id: `bid-${Date.now().toString().slice(-6)}`,
      productId: product.id,
      productName: product.name,
      productImage: product.images[0] || '',
      originalPrice: product.discountedPrice,
      bidAmount,
      quantity,
      customerId: currentUser?.uid || 'guest-cust',
      customerName: currentUser?.displayName || 'TheSteps Shopper',
      customerPhone: customerPhone || currentUser?.phoneNumber || '+8801700000000',
      note,
      status: 'pending',
      createdAt: new Date().toISOString()
    };

    setBids((prev) => [newBid, ...prev]);
    addAuditLog('BID_SUBMITTED', 'ProductBid', newBid.id, `Bid ৳${bidAmount} x${quantity} on ${product.name}`);
    addNotification(
      'New Customer Price Bid',
      `${newBid.customerName} offered ৳${bidAmount.toLocaleString()} for ${product.name}.`,
      'order'
    );
    addToast('Offer Submitted', `Your bid of ৳${bidAmount.toLocaleString()} has been sent to the seller.`, 'success');

    if (fbUser) {
      try {
        await setDoc(doc(db, 'bids', newBid.id), stripUndefinedDeep(newBid));
      } catch (e) {
        console.warn('Bid remote sync skipped:', e);
      }
    }

    return newBid;
  };

  const respondToBid = async (
    bidId: string,
    status: 'accepted' | 'countered' | 'declined',
    counterAmount?: number
  ) => {
    setBids((prev) =>
      prev.map((b) =>
        b.id === bidId ? { ...b, status, counterAmount: status === 'countered' ? counterAmount : b.counterAmount } : b
      )
    );
    addAuditLog('BID_DECISION', 'ProductBid', bidId, `Bid marked as ${status.toUpperCase()}`);
    addToast('Bid Updated', `Offer has been marked as ${status}.`, 'info');
  };

  const addCoupon = async (couponData: Omit<Coupon, 'id' | 'usageCount'>) => {
    const payload = {
      ...couponData,
      code: couponData.code.trim().toUpperCase()
    };
    try {
      const res = await apiRequest<{ coupon: Coupon }>('/api/commerce/coupons', {
        method: 'POST',
        body: payload
      });
      setCoupons((prev) => [res.coupon, ...prev.filter((c) => c.id !== res.coupon.id)]);
      addAuditLog('CREATE_COUPON', 'Coupon', res.coupon.code, `Created voucher ${res.coupon.code}`);
      addToast('Voucher Created', `Promo code ${res.coupon.code} is now active.`, 'success');
      return;
    } catch (err: any) {
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        addToast('Voucher Failed', err.message, 'error');
        throw err;
      }
    }
    const newCoupon: Coupon = {
      ...payload,
      id: `coup-${Date.now().toString().slice(-5)}`,
      usageCount: 0
    };
    setCoupons((prev) => [newCoupon, ...prev]);
    addAuditLog('CREATE_COUPON', 'Coupon', newCoupon.code, `Created voucher ${newCoupon.code}`);
    addToast('Voucher Created', `Promo code ${newCoupon.code} is now active.`, 'success');
  };

  const updateCoupon = async (couponId: string, updates: Partial<Omit<Coupon, 'id' | 'usageCount'>>) => {
    try {
      const res = await apiRequest<{ coupon: Coupon }>(`/api/commerce/coupons/${couponId}`, {
        method: 'PATCH',
        body: updates
      });
      setCoupons((prev) => prev.map((c) => (c.id === couponId ? res.coupon : c)));
      addToast('Voucher Updated', `Updated ${res.coupon.code}.`, 'success');
      return;
    } catch (err: any) {
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        addToast('Update Failed', err.message, 'error');
        throw err;
      }
    }
    setCoupons((prev) => prev.map((c) => (c.id === couponId ? { ...c, ...updates } : c)));
    addToast('Voucher Updated', 'Changes saved locally.', 'info');
  };

  const deleteCoupon = async (couponId: string) => {
    try {
      await apiRequest(`/api/commerce/coupons/${couponId}`, { method: 'DELETE' });
    } catch (err: any) {
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        addToast('Delete Failed', err.message, 'error');
        throw err;
      }
    }
    setCoupons((prev) => prev.filter((c) => c.id !== couponId));
    addToast('Voucher Removed', 'Coupon deleted from active promotions.', 'info');
  };

  const toggleCouponStatus = async (couponId: string) => {
    const existing = coupons.find((c) => c.id === couponId);
    if (!existing) return;
    await updateCoupon(couponId, { isActive: !existing.isActive });
  };

  const saveCategories = async (nextCategories: StoreCategory[]): Promise<StoreCategory[]> => {
    assertManagerAccess('manage categories');
    const res = await apiRequest<{ categories: StoreCategory[] }>('/api/commerce/categories', {
      method: 'PUT',
      body: { categories: nextCategories }
    });
    const saved = Array.isArray(res?.categories) ? res.categories : nextCategories;
    setCategories(saved);
    addAuditLog('UPDATE_CATEGORIES', 'Catalog', 'categories', `Updated ${saved.length} store categories.`);
    addToast('Categories Saved', 'Storefront departments updated.', 'success');
    return saved;
  };

  const saveWebsiteSettings = async (updates: Partial<WebsiteSettings>): Promise<WebsiteSettings> => {
    assertManagerAccess('update website settings');
    const res = await apiRequest<{ settings: WebsiteSettings }>('/api/commerce/settings', {
      method: 'PUT',
      body: { settings: updates }
    });
    const saved = res?.settings ? res.settings : { ...websiteSettings, ...updates };
    setWebsiteSettings(saved);
    addAuditLog('UPDATE_SETTINGS', 'Settings', 'website-settings', `Updated website settings (${saved.siteName}).`);
    addToast('Settings Saved', 'Storefront website settings are now live.', 'success');
    return saved;
  };

  const submitSupportMessage = async (payload: {
    name: string;
    email: string;
    phone?: string;
    subject: string;
    orderNumber?: string;
    message: string;
  }): Promise<SupportMessage> => {
    const res = await apiRequest<{ ticket: SupportMessage }>('/api/commerce/support-messages', {
      method: 'POST',
      body: payload
    });
    setSupportMessages((prev) => [res.ticket, ...prev]);
    addNotification('New Support Request', `${res.ticket.name}: ${res.ticket.subject}`, 'system');
    addToast('Message Sent', `Support ticket ${res.ticket.ticketNumber} created. We will reply shortly.`, 'success');
    return res.ticket;
  };

  const refreshSupportMessages = async () => {
    if (!isManager) return;
    try {
      const res = await apiRequest<{ messages: SupportMessage[] }>('/api/commerce/support-messages');
      if (Array.isArray(res?.messages)) setSupportMessages(res.messages);
    } catch { /* ignore */ }
  };

  const updateSupportMessageStatus = async (
    id: string,
    status: SupportMessage['status'],
    adminNote?: string
  ) => {
    assertManagerAccess('update support tickets');
    const res = await apiRequest<{ ticket: SupportMessage }>(`/api/commerce/support-messages/${id}`, {
      method: 'PATCH',
      body: { status, adminNote }
    });
    setSupportMessages((prev) => prev.map((m) => (m.id === id ? res.ticket : m)));
    addToast('Ticket Updated', `Marked ${res.ticket.ticketNumber} as ${status.replace('_', ' ')}.`, 'info');
  };

  const isWishlisted = (productId: string) => wishlistIds.includes(productId);

  const toggleWishlistItem = (productId: string) => {
    const exists = wishlistIds.includes(productId);
    const next = exists ? wishlistIds.filter((id) => id !== productId) : [productId, ...wishlistIds];
    setWishlistIds(next);
    if (currentUser) {
      toggleWishlist(productId).catch(() => { /* local wishlist already saved */ });
    }
    addToast(
      exists ? 'Removed from Wishlist' : 'Saved to Wishlist',
      exists ? 'Item removed from your saved list.' : 'You can review this item anytime in Wishlist.',
      'info'
    );
  };

  const clearWishlist = () => {
    setWishlistIds([]);
    addToast('Wishlist Cleared', 'All saved items have been removed.', 'info');
  };

  const isCompared = (productId: string) => compareIds.includes(productId);

  const toggleCompareItem = (productId: string) => {
    if (compareIds.includes(productId)) {
      setCompareIds(compareIds.filter((id) => id !== productId));
      addToast('Removed from Compare', 'Item removed from side-by-side comparison.', 'info');
      return;
    }
    if (compareIds.length >= 4) {
      addToast('Compare Limit Reached', 'You can compare up to 4 products at a time.', 'warning');
      return;
    }
    setCompareIds([...compareIds, productId]);
    addToast('Added to Compare', 'Open Compare to inspect specs side by side.', 'success');
  };

  const clearCompare = () => {
    setCompareIds([]);
    addToast('Comparison Cleared', 'All items removed from comparison.', 'info');
  };

  const submitReturnRequest = async (payload: {
    orderNumber: string;
    customerName?: string;
    customerEmail?: string;
    customerPhone?: string;
    reason: string;
    resolution: ReturnRequest['resolution'];
    details: string;
    refundMethod?: string;
  }): Promise<ReturnRequest> => {
    const res = await apiRequest<{ returnRequest: ReturnRequest }>('/api/commerce/returns', {
      method: 'POST',
      body: payload
    });
    setReturnRequests((prev) => [res.returnRequest, ...prev.filter((r) => r.id !== res.returnRequest.id)]);
    addNotification('Return Request Received', `${res.returnRequest.returnNumber} for ${res.returnRequest.orderNumber}`, 'order');
    addToast('Return Submitted', `Return ${res.returnRequest.returnNumber} has been created.`, 'success');
    return res.returnRequest;
  };

  const fetchMyReturnRequests = async (): Promise<ReturnRequest[]> => {
    try {
      const res = await apiRequest<{ returns: ReturnRequest[] }>('/api/commerce/returns/mine');
      if (Array.isArray(res?.returns)) {
        setReturnRequests(res.returns);
        return res.returns;
      }
    } catch { /* fallback */ }
    return [];
  };

  const trackReturnRequest = async (query: string): Promise<ReturnRequest | null> => {
    try {
      const res = await apiRequest<{ returnRequest: ReturnRequest }>(`/api/commerce/returns/track/${encodeURIComponent(query.trim())}`);
      return res?.returnRequest || null;
    } catch {
      return returnRequests.find(
        (r) =>
          r.returnNumber.toUpperCase() === query.trim().toUpperCase() ||
          r.orderNumber.toUpperCase() === query.trim().toUpperCase()
      ) || null;
    }
  };

  const refreshReturnRequests = async () => {
    if (!isManager) return;
    try {
      const res = await apiRequest<{ returns: ReturnRequest[] }>('/api/commerce/returns');
      if (Array.isArray(res?.returns)) setReturnRequests(res.returns);
    } catch { /* ignore */ }
  };

  const updateReturnRequestStatus = async (id: string, status: ReturnStatus, adminNote?: string) => {
    assertManagerAccess('manage return requests');
    const res = await apiRequest<{ returnRequest: ReturnRequest }>(`/api/commerce/returns/${id}`, {
      method: 'PATCH',
      body: { status, adminNote }
    });
    setReturnRequests((prev) => prev.map((r) => (r.id === id ? res.returnRequest : r)));
    if (status === 'refunded') {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === res.returnRequest.orderId
            ? { ...o, orderStatus: 'refunded', paymentStatus: 'refunded' }
            : o
        )
      );
    }
    addToast('Return Updated', `${res.returnRequest.returnNumber} marked as ${status.replace('_', ' ')}.`, 'info');
  };

  // --- Suppliers & Purchases ---
  const addSupplier = async (supplierData: Omit<Supplier, 'id'>) => {
    const id = `sup-${Date.now()}`;
    const newSupplier: Supplier = { ...supplierData, id };
    setSuppliers((prev) => [newSupplier, ...prev]);
    addAuditLog('ADD_SUPPLIER', 'Supplier', id, `Added supplier ${newSupplier.name}`);
    addToast('Supplier Added', `${newSupplier.name} registered.`, 'success');
  };

  const createPurchaseOrder = async (poData: Omit<PurchaseOrder, 'id' | 'poNumber'>) => {
    const id = `po-${Date.now()}`;
    const poNumber = `PO-2026-${Math.floor(100 + Math.random() * 900)}`;
    const newPo: PurchaseOrder = { ...poData, id, poNumber };
    setPurchaseOrders((prev) => [newPo, ...prev]);
    addAuditLog('CREATE_PO', 'PurchaseOrder', poNumber, `Created PO for ${newPo.supplierName} (Total: ৳${newPo.totalAmount})`);
    addToast('Purchase Order Created', `${poNumber} registered for ${newPo.supplierName}.`, 'success');
  };

  const receivePurchaseOrder = async (poId: string) => {
    const po = purchaseOrders.find((p) => p.id === poId);
    if (!po || po.receivedStatus === 'received') return;

    setProducts((prevProducts) => {
      const updated = [...prevProducts];
      po.items.forEach((item) => {
        const prodIndex = updated.findIndex((p) => p.id === item.productId);
        if (prodIndex > -1) {
          const targetProd = { ...updated[prodIndex] };
          const varIndex = targetProd.variants.findIndex((v) => v.id === item.variantId);
          if (varIndex > -1) {
            const targetVar = { ...targetProd.variants[varIndex] };
            const prevStock = targetVar.stock;
            const newStock = prevStock + item.quantity;
            targetVar.stock = newStock;
            targetVar.purchasePrice = item.unitCost;
            targetProd.variants[varIndex] = targetVar;
            targetProd.availableQuantity = targetProd.variants.reduce((sum, v) => sum + v.stock, 0);
            updated[prodIndex] = targetProd;

            const tx: InventoryTransaction = {
              id: `tx-recv-${Date.now()}-${item.variantId}`,
              productId: item.productId,
              productName: item.productName,
              variantId: item.variantId,
              variantSku: item.variantSku,
              transactionType: 'purchase',
              quantityIn: item.quantity,
              quantityOut: 0,
              previousQuantity: prevStock,
              newQuantity: newStock,
              referenceNumber: po.poNumber,
              remarks: `Received shipment from ${po.supplierName}`,
              transactionDate: new Date().toISOString(),
              userId: currentUser?.email || 'admin'
            };
            setTransactions((prevTx) => [tx, ...prevTx]);
          }
        }
      });
      return updated;
    });

    setPurchaseOrders((prev) =>
      prev.map((p) => (p.id === poId ? { ...p, receivedStatus: 'received', paymentStatus: 'paid' } : p))
    );

    const newExpense: Expense = {
      id: `exp-${Date.now()}`,
      category: 'fabric_purchase',
      description: `Purchase order payment for ${po.poNumber} (${po.supplierName})`,
      amount: po.totalAmount,
      date: new Date().toISOString().split('T')[0],
      paymentMethod: 'Bank Transfer',
      referenceNumber: po.poNumber,
      createdBy: currentUser?.displayName || 'Accounts Manager'
    };
    setExpenses((prev) => [newExpense, ...prev]);

    addAuditLog('RECEIVE_PO', 'PurchaseOrder', po.poNumber, `Goods received for ${po.poNumber}, stock levels replenished.`);
    addToast('Goods Received', `Stock replenished from ${po.supplierName}.`, 'success');
  };

  // --- Expenses ---
  const addExpense = async (expenseData: Omit<Expense, 'id'>) => {
    const id = `exp-${Date.now()}`;
    const newExp: Expense = { ...expenseData, id };
    setExpenses((prev) => [newExp, ...prev]);
    addAuditLog('ADD_EXPENSE', 'Expense', id, `Expense recorded: ${newExp.description} (৳${newExp.amount})`);
    addToast('Expense Recorded', `৳${newExp.amount} logged under ${newExp.category}.`, 'info');
  };

  // --- Financial Calculations ---
  const filterOrdersByDate = (orderList: Order[]) => {
    const now = new Date();
    return orderList.filter((ord) => {
      const ordDate = new Date(ord.orderDate);
      if (dateRange === 'today') return ordDate.toDateString() === now.toDateString();
      if (dateRange === '7days') return (now.getTime() - ordDate.getTime()) / (1000 * 3600 * 24) <= 7;
      if (dateRange === 'month') return ordDate.getMonth() === now.getMonth() && ordDate.getFullYear() === now.getFullYear();
      if (dateRange === 'year') return ordDate.getFullYear() === now.getFullYear();
      return true;
    });
  };

  const activeOrders = filterOrdersByDate(orders.filter((o) => o.orderStatus !== 'cancelled'));
  const refundedOrders = filterOrdersByDate(orders.filter((o) => o.orderStatus === 'refunded' || o.orderStatus === 'returned'));

  const grossSales = activeOrders.reduce((sum, o) => sum + o.subtotal, 0);
  const totalDiscounts = activeOrders.reduce((sum, o) => sum + o.discount, 0);
  const totalRefunds = refundedOrders.reduce((sum, o) => sum + o.grandTotal, 0);
  const netSales = Math.max(0, grossSales - totalDiscounts - totalRefunds);

  const cogs = activeOrders.reduce((acc, order) => {
    return acc + order.items.reduce((itemAcc, item) => itemAcc + (item.purchasePrice || 0) * item.quantity, 0);
  }, 0);

  const grossProfit = Math.max(0, netSales - cogs);
  const operatingExpenses = expenses.reduce((acc, exp) => acc + exp.amount, 0);
  const gatewayFees = activeOrders.reduce(
    (acc, o) =>
      o.paymentMethod !== 'cod' && o.paymentMethod !== 'bank_transfer' && o.paymentStatus === 'paid'
        ? acc + o.grandTotal * 0.015
        : acc,
    0
  );
  const netProfit = grossProfit - operatingExpenses - gatewayFees;
  const profitMarginPercent = netSales > 0 ? (netProfit / netSales) * 100 : 0;

  const inventoryValuation = products.reduce(
    (acc, p) => acc + p.variants.reduce((varAcc, v) => varAcc + v.purchasePrice * v.stock, 0),
    0
  );
  const lowStockItemsCount = products.reduce(
    (acc, p) => acc + p.variants.filter((v) => v.stock <= v.minStockAlert).length,
    0
  );

  const financialSummary: FinancialSummary = {
    grossSales,
    totalDiscounts,
    totalRefunds,
    netSales,
    cogs,
    grossProfit,
    operatingExpenses,
    gatewayFees,
    netProfit,
    profitMarginPercent,
    totalOrders: activeOrders.length,
    averageOrderValue: activeOrders.length > 0 ? Math.round(netSales / activeOrders.length) : 0,
    inventoryValuation,
    lowStockItemsCount
  };

  // --- Exports & Backups ---
  const exportDataJson = () => {
    return JSON.stringify(
      {
        timestamp: new Date().toISOString(),
        storeName: 'TheSteps Bangladesh Platform',
        products,
        orders,
        bids,
        coupons,
        transactions,
        suppliers,
        purchaseOrders,
        expenses,
        auditLogs
      },
      null,
      2
    );
  };

  const exportSalesCsv = () => {
    const headers = ['Order Number', 'Date', 'Customer Name', 'Phone', 'Division', 'Payment Method', 'Payment Status', 'Order Status', 'Items', 'Subtotal (BDT)', 'Discount (BDT)', 'Shipping (BDT)', 'Grand Total (BDT)'];
    const rows = orders.map((o) => [
      o.orderNumber,
      o.orderDate.split('T')[0],
      `"${o.customerName}"`,
      o.contactNumber,
      o.shippingAddress.division,
      getPaymentChannelName(o.paymentMethod),
      o.paymentStatus,
      o.orderStatus,
      o.items.length,
      o.subtotal,
      o.discount,
      o.shippingFee,
      o.grandTotal
    ]);
    return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  };

  const exportInventoryCsv = () => {
    const headers = ['Product Name', 'SKU', 'Category', 'Variant SKU', 'Option', 'Color', 'Purchase Price (BDT)', 'Selling Price (BDT)', 'Available Stock', 'Reserved', 'Status'];
    const rows = products.flatMap((p) =>
      p.variants.map((v) => [
        `"${p.name}"`,
        p.sku,
        p.category,
        v.sku,
        v.size,
        `"${v.color}"`,
        v.purchasePrice,
        v.discountedPrice,
        v.stock,
        v.reservedStock || 0,
        v.stock <= v.minStockAlert ? 'LOW_STOCK' : 'HEALTHY'
      ])
    );
    return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  };

  const exportFinancialCsv = () => {
    const lines = [
      'THESTEPS BANGLADESH - FINANCIAL PROFIT & LOSS STATEMENT',
      `Generated At,${new Date().toISOString()}`,
      `Selected Range,${dateRange.toUpperCase()}`,
      '',
      'Metric,Amount (BDT)',
      `Gross Sales,${grossSales}`,
      `Discounts Allowed,${totalDiscounts}`,
      `Returns & Refunds,${totalRefunds}`,
      `Net Sales Revenue,${netSales}`,
      `Cost of Goods Sold (COGS),${cogs}`,
      `Gross Profit,${grossProfit}`,
      `Operating & Warehouse Expenses,${operatingExpenses}`,
      `EPS Payment Gateway Charges,${Math.round(gatewayFees)}`,
      `Net Profit (Operating Profit),${Math.round(netProfit)}`,
      `Net Profit Margin (%),${profitMarginPercent.toFixed(2)}%`,
      `Total Fulfilled Orders,${activeOrders.length}`,
      `Inventory Asset Valuation,${inventoryValuation}`
    ];
    return lines.join('\n');
  };

  const runManualBackup = () => {
    const backupJson = exportDataJson();
    const backupDate = new Date().toISOString();
    setLastBackupDate(backupDate);
    localStorage.setItem('sd_last_backup', backupDate);
    localStorage.setItem(`sd_backup_${Date.now()}`, backupJson);

    const blob = new Blob([backupJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TheSteps_Database_Backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);

    addAuditLog('DATA_BACKUP', 'Database', 'full-cluster', 'Full encrypted snapshot generated and downloaded.');
    addToast('Backup Created', 'Database snapshot exported successfully.', 'success');
  };

  const getStorefrontSnapshotPayload = () => ({
    products,
    orders,
    coupons,
    transactions,
    suppliers,
    purchaseOrders,
    expenses,
    bids,
    auditLogs,
    heroBanners,
    categories,
    websiteSettings
  });

  const syncFirestoreCollections = async (): Promise<{ docCount: number }> => {
    assertManagerAccess('sync database to Firestore');
    if (!fbUser) {
      throw new Error('Firebase Google administrator sign-in is required for direct Firestore cloud sync.');
    }

    let docCount = 0;
    const syncList = async (colName: string, items: Array<{ id: string }>) => {
      for (const item of items) {
        if (!item?.id) continue;
        try {
          await setDoc(doc(db, colName, item.id), stripUndefinedDeep(item));
          docCount += 1;
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `${colName}/${item.id}`);
        }
      }
    };

    await syncList('products', products);
    await syncList('orders', orders);
    await syncList('coupons', coupons);
    await syncList('bids', bids);
    await syncList('inventory_transactions', transactions);
    await syncList('suppliers', suppliers);
    await syncList('expenses', expenses);

    addAuditLog('FIRESTORE_SYNC', 'Database', 'cloud-firestore', `Synchronized ${docCount} documents to Cloud Firestore.`);
    return { docCount };
  };

  const pullFirestoreBackup = async () => {
    assertManagerAccess('export Firestore collections');
    if (!fbUser) {
      throw new Error('Firebase Google administrator sign-in is required to read restricted Firestore collections.');
    }

    const readCol = async <T,>(colName: string): Promise<T[]> => {
      try {
        const snap = await getDocs(collection(db, colName));
        return snap.docs.map((d) => d.data() as T);
      } catch (err) {
        return handleFirestoreError(err, OperationType.LIST, colName);
      }
    };

    const [
      cloudProducts,
      cloudOrders,
      cloudCoupons,
      cloudBids,
      cloudTransactions,
      cloudSuppliers,
      cloudExpenses
    ] = await Promise.all([
      readCol<Product>('products'),
      readCol<Order>('orders'),
      readCol<Coupon>('coupons'),
      readCol<ProductBid>('bids'),
      readCol<InventoryTransaction>('inventory_transactions'),
      readCol<Supplier>('suppliers'),
      readCol<Expense>('expenses')
    ]);

    return {
      products: cloudProducts,
      orders: cloudOrders,
      coupons: cloudCoupons,
      bids: cloudBids,
      transactions: cloudTransactions,
      suppliers: cloudSuppliers,
      expenses: cloudExpenses
    };
  };

  const restoreStoreSnapshot = async (snapshot: {
    products?: Product[];
    orders?: Order[];
    coupons?: Coupon[];
    transactions?: InventoryTransaction[];
    suppliers?: Supplier[];
    purchaseOrders?: PurchaseOrder[];
    expenses?: Expense[];
    bids?: ProductBid[];
    auditLogs?: AuditLog[];
    heroBanners?: HeroBannerSlide[];
    categories?: StoreCategory[];
    websiteSettings?: WebsiteSettings;
  }): Promise<{ firestoreSynced: number }> => {
    assertManagerAccess('restore database snapshot');

    if (Array.isArray(snapshot.products)) {
      const uniqueSnapshotProducts = dedupeProducts(snapshot.products).products;
      setProducts(uniqueSnapshotProducts);
      localStorage.setItem('sd_products', JSON.stringify(uniqueSnapshotProducts));
    }
    if (Array.isArray(snapshot.orders)) {
      setOrders(snapshot.orders);
      localStorage.setItem('sd_orders', JSON.stringify(snapshot.orders));
    }
    if (Array.isArray(snapshot.coupons)) {
      setCoupons(snapshot.coupons);
      localStorage.setItem('sd_coupons', JSON.stringify(snapshot.coupons));
    }
    if (Array.isArray(snapshot.transactions)) {
      setTransactions(snapshot.transactions);
      localStorage.setItem('sd_transactions', JSON.stringify(snapshot.transactions));
    }
    if (Array.isArray(snapshot.suppliers)) {
      setSuppliers(snapshot.suppliers);
      localStorage.setItem('sd_suppliers', JSON.stringify(snapshot.suppliers));
    }
    if (Array.isArray(snapshot.purchaseOrders)) {
      setPurchaseOrders(snapshot.purchaseOrders);
      localStorage.setItem('sd_pos', JSON.stringify(snapshot.purchaseOrders));
    }
    if (Array.isArray(snapshot.expenses)) {
      setExpenses(snapshot.expenses);
      localStorage.setItem('sd_expenses', JSON.stringify(snapshot.expenses));
    }
    if (Array.isArray(snapshot.bids)) {
      setBids(snapshot.bids);
      localStorage.setItem('sd_bids', JSON.stringify(snapshot.bids));
    }
    if (Array.isArray(snapshot.heroBanners) && snapshot.heroBanners.length > 0) {
      setHeroBanners(snapshot.heroBanners);
      localStorage.setItem('sd_hero_banners', JSON.stringify(snapshot.heroBanners));
    }
    if (Array.isArray(snapshot.categories) && snapshot.categories.length > 0) {
      setCategories(snapshot.categories);
      localStorage.setItem('sd_categories', JSON.stringify(snapshot.categories));
    }
    if (snapshot.websiteSettings && typeof snapshot.websiteSettings === 'object') {
      const merged = { ...INITIAL_WEBSITE_SETTINGS, ...snapshot.websiteSettings };
      setWebsiteSettings(merged);
      localStorage.setItem('sd_website_settings', JSON.stringify(merged));
    }
    if (Array.isArray(snapshot.auditLogs)) {
      setAuditLogs((prev) => {
        const merged = new Map<string, AuditLog>();
        for (const item of prev) merged.set(item.id, item);
        for (const item of snapshot.auditLogs || []) {
          if (item?.id && !merged.has(item.id)) merged.set(item.id, item);
        }
        return Array.from(merged.values()).sort(
          (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        );
      });
    }

    let firestoreSynced = 0;
    if (fbUser && fbUser.emailVerified && isManager) {
      const pushCol = async (colName: string, rows?: Array<{ id: string }>) => {
        if (!Array.isArray(rows)) return;
        for (const row of rows) {
          if (!row?.id) continue;
          try {
            await setDoc(doc(db, colName, row.id), stripUndefinedDeep(row));
            firestoreSynced += 1;
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, `${colName}/${row.id}`);
          }
        }
      };

      await pushCol('products', snapshot.products);
      await pushCol('coupons', snapshot.coupons);
      await pushCol('orders', snapshot.orders);
      await pushCol('suppliers', snapshot.suppliers);
      await pushCol('expenses', snapshot.expenses);
    }

    addAuditLog(
      'DATABASE_RESTORED',
      'Database',
      'storefront-erp',
      `Restored storefront & ERP snapshot collections${firestoreSynced > 0 ? ` (${firestoreSynced} Firestore docs synced)` : ''}.`
    );

    return { firestoreSynced };
  };

  const gdprExportUserData = (email: string) => {
    const userOrders = orders.filter((o) => o.email.toLowerCase() === email.toLowerCase());
    return {
      exportTimestamp: new Date().toISOString(),
      userEmail: email,
      complianceStandard: 'GDPR / SOC2 Article 20 - Right to Data Portability',
      orders: userOrders,
      deliveryAddresses: userOrders.map((o) => o.shippingAddress)
    };
  };

  const gdprEraseUserData = async (email: string) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.email.toLowerCase() === email.toLowerCase()
          ? {
              ...o,
              customerName: 'ANONYMIZED USER',
              contactNumber: 'REDACTED',
              email: 'redacted@privacy.gdpr',
              shippingAddress: {
                ...o.shippingAddress,
                fullName: 'REDACTED',
                phone: 'REDACTED',
                email: 'redacted@privacy.gdpr',
                detailedAddress: 'REDACTED FOR GDPR PRIVACY COMPLIANCE'
              }
            }
          : o
      )
    );
    addAuditLog('GDPR_ERASURE', 'CustomerData', email, `Erased PII records under GDPR Article 17 for ${email}`);
    addToast('GDPR Data Erased', `Personal identifiable records anonymized for ${email}.`, 'info');
  };

  return (
    <StoreContext.Provider
      value={{
        products,
        orders,
        transactions,
        suppliers,
        purchaseOrders,
        expenses,
        auditLogs,
        coupons,
        bids,
        heroBanners,
        categories,
        websiteSettings,
        supportMessages,
        returnRequests,
        wishlistIds,
        compareIds,
        syncStatus,
        addProduct,
        updateProduct,
        deleteProduct,
        adjustVariantStock,
        addProductReview,
        createOrder,
        updateOrderStatus,
        cancelOrder,
        submitBid,
        respondToBid,
        addCoupon,
        updateCoupon,
        deleteCoupon,
        toggleCouponStatus,
        updateHeroBanners,
        resetHeroBanners,
        saveCategories,
        saveWebsiteSettings,
        submitSupportMessage,
        refreshSupportMessages,
        updateSupportMessageStatus,
        isWishlisted,
        toggleWishlistItem,
        clearWishlist,
        isCompared,
        toggleCompareItem,
        clearCompare,
        submitReturnRequest,
        fetchMyReturnRequests,
        trackReturnRequest,
        refreshReturnRequests,
        updateReturnRequestStatus,
        addSupplier,
        createPurchaseOrder,
        receivePurchaseOrder,
        addExpense,
        financialSummary,
        dateRange,
        setDateRange,
        exportDataJson,
        exportSalesCsv,
        exportInventoryCsv,
        exportFinancialCsv,
        runManualBackup,
        lastBackupDate,
        getStorefrontSnapshotPayload,
        restoreStoreSnapshot,
        pullFirestoreBackup,
        syncFirestoreCollections,
        gdprExportUserData,
        gdprEraseUserData
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => {
  const context = useContext(StoreContext);
  if (!context) throw new Error('useStore must be used within StoreProvider');
  return context;
};
