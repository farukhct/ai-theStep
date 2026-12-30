import React, { useState } from 'react';
import {
  Save,
  Globe,
  Building2,
  CreditCard,
  Smartphone,
  Landmark,
  Plus,
  Trash2,
  ShieldCheck
} from 'lucide-react';
import {
  BankAccountConfig,
  BankAccountType,
  DigitalAccountType,
  DigitalPaymentAccount,
  DigitalWalletProvider,
  PaymentConfig,
  PaymentGatewayProvider,
  WebsiteSettings
} from '../../types';
import { DEFAULT_PAYMENT_CONFIG } from '../../config/commerceSeed';
import { useStore } from '../../context/StoreContext';

const GATEWAY_PROVIDERS: Array<{ value: PaymentGatewayProvider; label: string }> = [
  { value: 'eps', label: 'Easy Payment System (EPS)' },
  { value: 'sonali_bank', label: 'Sonali Bank eSheba / Online Transfer' },
  { value: 'sslcommerz', label: 'SSLCommerz Bangladesh' },
  { value: 'shurjopay', label: 'ShurjoPay BD' },
  { value: 'aamarpay', label: 'aamarPay' },
  { value: 'manual', label: 'Manual / Offline Verification' }
];

const DIGITAL_PROVIDERS: Array<{ value: DigitalWalletProvider; label: string }> = [
  { value: 'bkash', label: 'bKash' },
  { value: 'nagad', label: 'Nagad' },
  { value: 'rocket', label: 'Rocket (DBBL)' },
  { value: 'upay', label: 'Upay (UCB)' },
  { value: 'cellfin', label: 'CellFin (IBBL)' },
  { value: 'tap', label: 'Tap' },
  { value: 'okwallet', label: 'OK Wallet' }
];

function clonePaymentConfig(config?: PaymentConfig): PaymentConfig {
  const source = config || DEFAULT_PAYMENT_CONFIG;
  return {
    merchantAccount: { ...DEFAULT_PAYMENT_CONFIG.merchantAccount, ...source.merchantAccount },
    paymentGateway: { ...DEFAULT_PAYMENT_CONFIG.paymentGateway, ...source.paymentGateway },
    digitalAccounts: Array.isArray(source.digitalAccounts)
      ? source.digitalAccounts.map((a) => ({ ...a }))
      : DEFAULT_PAYMENT_CONFIG.digitalAccounts.map((a) => ({ ...a })),
    bankAccounts: Array.isArray(source.bankAccounts)
      ? source.bankAccounts.map((b) => ({ ...b }))
      : DEFAULT_PAYMENT_CONFIG.bankAccounts.map((b) => ({ ...b }))
  };
}

export const WebsiteSettingsView: React.FC = () => {
  const { websiteSettings, saveWebsiteSettings } = useStore();
  const [form, setForm] = useState<WebsiteSettings>(() => ({
    ...websiteSettings,
    paymentConfig: clonePaymentConfig(websiteSettings.paymentConfig)
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const paymentConfig = form.paymentConfig || clonePaymentConfig(websiteSettings.paymentConfig);

  const update = <K extends keyof WebsiteSettings>(key: K, value: WebsiteSettings[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const updatePaymentConfig = (updater: (prev: PaymentConfig) => PaymentConfig) => {
    setForm((prev) => ({
      ...prev,
      paymentConfig: updater(clonePaymentConfig(prev.paymentConfig))
    }));
  };

  const addDigitalAccount = () => {
    updatePaymentConfig((prev) => ({
      ...prev,
      digitalAccounts: [
        ...prev.digitalAccounts,
        {
          id: `mfs-${Date.now()}`,
          provider: 'bkash',
          accountType: 'agent',
          accountNumber: '',
          accountLabel: '',
          instructions: 'Send payment and keep your TrxID for verification.',
          enabled: true
        }
      ]
    }));
  };

  const updateDigitalAccount = (id: string, patch: Partial<DigitalPaymentAccount>) => {
    updatePaymentConfig((prev) => ({
      ...prev,
      digitalAccounts: prev.digitalAccounts.map((a) => (a.id === id ? { ...a, ...patch } : a))
    }));
  };

  const removeDigitalAccount = (id: string) => {
    updatePaymentConfig((prev) => ({
      ...prev,
      digitalAccounts: prev.digitalAccounts.filter((a) => a.id !== id)
    }));
  };

  const addBankAccount = () => {
    updatePaymentConfig((prev) => ({
      ...prev,
      bankAccounts: [
        ...prev.bankAccounts,
        {
          id: `bank-${Date.now()}`,
          bankName: '',
          branchName: '',
          accountName: paymentConfig.merchantAccount.merchantName || form.siteName,
          accountNumber: '',
          routingNumber: '',
          swiftCode: '',
          accountType: 'corporate',
          onlineBankingEnabled: true,
          enabled: true
        }
      ]
    }));
  };

  const updateBankAccount = (id: string, patch: Partial<BankAccountConfig>) => {
    updatePaymentConfig((prev) => ({
      ...prev,
      bankAccounts: prev.bankAccounts.map((b) => (b.id === id ? { ...b, ...patch } : b))
    }));
  };

  const removeBankAccount = (id: string) => {
    updatePaymentConfig((prev) => ({
      ...prev,
      bankAccounts: prev.bankAccounts.filter((b) => b.id !== id)
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const cleanedPayload: WebsiteSettings = {
        ...form,
        paymentConfig: {
          ...paymentConfig,
          digitalAccounts: paymentConfig.digitalAccounts.filter(
            (a) => a.accountNumber.trim().length >= 6
          ),
          bankAccounts: paymentConfig.bankAccounts.filter(
            (b) => b.bankName.trim().length >= 2 && b.accountNumber.trim().length >= 4
          )
        }
      };
      const saved = await saveWebsiteSettings(cleanedPayload);
      setForm({
        ...saved,
        paymentConfig: clonePaymentConfig(saved.paymentConfig)
      });
    } catch (err: any) {
      setError(err?.message || 'Unable to save website settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#E6F0FC] dark:bg-[#2C7BE5]/20 text-[#2C7BE5] flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Website Settings</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Control storefront branding, announcement bar, contact info, shipping rules, and footer links live.
            </p>
          </div>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2 bg-[#2C7BE5] hover:bg-[#2769B8] disabled:opacity-50 text-white text-sm font-semibold rounded-md cursor-pointer transition-colors"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Settings'}</span>
        </button>
      </div>

      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md p-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Store Identity */}
        <section className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-700/60 pb-2">
            Store Identity & Announcement
          </h3>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Store Name</label>
            <input
              type="text"
              required
              value={form.siteName}
              onChange={(e) => update('siteName', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Tagline</label>
            <input
              type="text"
              value={form.tagline}
              onChange={(e) => update('tagline', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
            />
          </div>
          <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.announcementEnabled}
              onChange={(e) => update('announcementEnabled', e.target.checked)}
              className="accent-[#2C7BE5] w-4 h-4"
            />
            <span>Show top announcement bar</span>
          </label>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Announcement Text</label>
            <input
              type="text"
              value={form.announcementText}
              onChange={(e) => update('announcementText', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Footer Copyright</label>
            <input
              type="text"
              value={form.footerCopyright}
              onChange={(e) => update('footerCopyright', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
            />
          </div>
        </section>

        {/* Shipping & Pricing Rules */}
        <section className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-700/60 pb-2">
            Shipping, Currency & Tax
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Currency Symbol</label>
              <input
                type="text"
                value={form.currencySymbol}
                onChange={(e) => update('currencySymbol', e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Tax Rate (%)</label>
              <input
                type="number"
                min={0}
                max={30}
                step="0.5"
                value={form.taxRatePercent}
                onChange={(e) => update('taxRatePercent', Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono-num bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Inside Dhaka Shipping</label>
              <input
                type="number"
                min={0}
                value={form.insideDhakaShippingFee}
                onChange={(e) => update('insideDhakaShippingFee', Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono-num bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Outside Dhaka Shipping</label>
              <input
                type="number"
                min={0}
                value={form.outsideDhakaShippingFee}
                onChange={(e) => update('outsideDhakaShippingFee', Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono-num bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Free Delivery Threshold</label>
            <input
              type="number"
              min={0}
              value={form.freeDeliveryThreshold}
              onChange={(e) => update('freeDeliveryThreshold', Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono-num bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
            />
            <p className="text-[11px] text-slate-400 mt-1">Applied automatically during server-side checkout and cart calculations.</p>
          </div>
          <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100 dark:border-slate-700/60">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">Language</label>
              <select
                value={form.locale || 'en'}
                onChange={(e) => update('locale', e.target.value === 'bn' ? 'bn' : 'en')}
                className="w-full px-2 py-1.5 text-xs bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md"
              >
                <option value="en">English</option>
                <option value="bn">বাংলা (Bangla)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">Timezone</label>
              <input
                type="text"
                value={form.timezone || 'Asia/Dhaka'}
                onChange={(e) => update('timezone', e.target.value)}
                className="w-full px-2 py-1.5 text-xs font-mono-num bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">Date Format</label>
              <input
                type="text"
                value={form.dateFormat || 'DD-MM-YYYY'}
                onChange={(e) => update('dateFormat', e.target.value)}
                className="w-full px-2 py-1.5 text-xs font-mono-num bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md"
              />
            </div>
          </div>
        </section>

        {/* Contact Info */}
        <section className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-700/60 pb-2">
            Support Contact Details
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Support Phone</label>
              <input
                type="text"
                value={form.supportPhone}
                onChange={(e) => update('supportPhone', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-num bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Hotline Hours</label>
              <input
                type="text"
                value={form.supportPhoneHours}
                onChange={(e) => update('supportPhoneHours', e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Support Email</label>
            <input
              type="email"
              value={form.supportEmail}
              onChange={(e) => update('supportEmail', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Office & Warehouse Address</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => update('address', e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
            />
          </div>
        </section>

        {/* Social Links */}
        <section className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-700/60 pb-2">
            Social & Messaging Links
          </h3>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Facebook Page URL</label>
            <input
              type="url"
              value={form.facebookUrl}
              onChange={(e) => update('facebookUrl', e.target.value)}
              placeholder="https://facebook.com/..."
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Instagram Profile URL</label>
            <input
              type="url"
              value={form.instagramUrl}
              onChange={(e) => update('instagramUrl', e.target.value)}
              placeholder="https://instagram.com/..."
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">WhatsApp Number</label>
            <input
              type="text"
              value={form.whatsappNumber}
              onChange={(e) => update('whatsappNumber', e.target.value)}
              placeholder="8801XXXXXXXXX"
              className="w-full px-3 py-2 text-sm font-mono-num bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
            />
          </div>
        </section>
      </div>

      {/* Merchant Account & Payment Gateway */}
      <div className="pt-2 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700/60 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Merchant Account, Payment Gateway &amp; Banking
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure your merchant profile, active gateway, digital wallet agent numbers, and online banking accounts shown at checkout.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Private API keys stay server-side only</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Merchant Account */}
          <section className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700/60 pb-2.5">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#2C7BE5]" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Merchant Account</h4>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={paymentConfig.merchantAccount.enabled}
                  onChange={(e) =>
                    updatePaymentConfig((prev) => ({
                      ...prev,
                      merchantAccount: { ...prev.merchantAccount, enabled: e.target.checked }
                    }))
                  }
                  className="accent-[#2C7BE5] w-4 h-4"
                />
                <span>Active</span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Registered Merchant Name
              </label>
              <input
                type="text"
                required
                value={paymentConfig.merchantAccount.merchantName}
                onChange={(e) =>
                  updatePaymentConfig((prev) => ({
                    ...prev,
                    merchantAccount: { ...prev.merchantAccount, merchantName: e.target.value }
                  }))
                }
                placeholder="e.g. THESTEPS BANGLADESH LTD"
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Merchant ID (MID)
                </label>
                <input
                  type="text"
                  value={paymentConfig.merchantAccount.merchantId}
                  onChange={(e) =>
                    updatePaymentConfig((prev) => ({
                      ...prev,
                      merchantAccount: { ...prev.merchantAccount, merchantId: e.target.value }
                    }))
                  }
                  placeholder="TS-BD-MERCH-1042"
                  className="w-full px-3 py-2 text-sm font-mono-num bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Business Category
                </label>
                <input
                  type="text"
                  value={paymentConfig.merchantAccount.businessCategory}
                  onChange={(e) =>
                    updatePaymentConfig((prev) => ({
                      ...prev,
                      merchantAccount: { ...prev.merchantAccount, businessCategory: e.target.value }
                    }))
                  }
                  placeholder="E-Commerce / Retail"
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Settlement / Finance Email
              </label>
              <input
                type="email"
                value={paymentConfig.merchantAccount.settlementEmail}
                onChange={(e) =>
                  updatePaymentConfig((prev) => ({
                    ...prev,
                    merchantAccount: { ...prev.merchantAccount, settlementEmail: e.target.value }
                  }))
                }
                placeholder="accounts@thesteps.com.bd"
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
              />
            </div>
          </section>

          {/* Payment Gateway */}
          <section className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700/60 pb-2.5">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#2C7BE5]" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Payment Gateway</h4>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={paymentConfig.paymentGateway.enabled}
                  onChange={(e) =>
                    updatePaymentConfig((prev) => ({
                      ...prev,
                      paymentGateway: { ...prev.paymentGateway, enabled: e.target.checked }
                    }))
                  }
                  className="accent-[#2C7BE5] w-4 h-4"
                />
                <span>Enabled</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Gateway Provider
                </label>
                <select
                  value={paymentConfig.paymentGateway.provider}
                  onChange={(e) => {
                    const nextProvider = e.target.value as PaymentGatewayProvider;
                    const match = GATEWAY_PROVIDERS.find((g) => g.value === nextProvider);
                    updatePaymentConfig((prev) => ({
                      ...prev,
                      paymentGateway: {
                        ...prev.paymentGateway,
                        provider: nextProvider,
                        displayName: match?.label || prev.paymentGateway.displayName
                      }
                    }));
                  }}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
                >
                  {GATEWAY_PROVIDERS.map((gp) => (
                    <option key={gp.value} value={gp.value}>{gp.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Environment Mode
                </label>
                <select
                  value={paymentConfig.paymentGateway.mode}
                  onChange={(e) =>
                    updatePaymentConfig((prev) => ({
                      ...prev,
                      paymentGateway: {
                        ...prev.paymentGateway,
                        mode: e.target.value === 'live' ? 'live' : 'sandbox'
                      }
                    }))
                  }
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
                >
                  <option value="sandbox">Sandbox / Preview</option>
                  <option value="live">Live Production</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Display Label
                </label>
                <input
                  type="text"
                  required
                  value={paymentConfig.paymentGateway.displayName}
                  onChange={(e) =>
                    updatePaymentConfig((prev) => ({
                      ...prev,
                      paymentGateway: { ...prev.paymentGateway, displayName: e.target.value }
                    }))
                  }
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Public Store / Terminal ID
                </label>
                <input
                  type="text"
                  value={paymentConfig.paymentGateway.storeId}
                  onChange={(e) =>
                    updatePaymentConfig((prev) => ({
                      ...prev,
                      paymentGateway: { ...prev.paymentGateway, storeId: e.target.value }
                    }))
                  }
                  placeholder="EPS-THESTEPS-BD"
                  className="w-full px-3 py-2 text-sm font-mono-num bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Callback URL (HTTPS)
              </label>
              <input
                type="url"
                value={paymentConfig.paymentGateway.callbackBaseUrl}
                onChange={(e) =>
                  updatePaymentConfig((prev) => ({
                    ...prev,
                    paymentGateway: { ...prev.paymentGateway, callbackBaseUrl: e.target.value }
                  }))
                }
                placeholder="https://www.thesteps.com.bd/payment/callback"
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                For security, gateway passwords, signing secrets, and API keys are configured in server environment variables rather than this form.
              </p>
            </div>
          </section>
        </div>

        {/* Digital Payment Agent / Merchant Numbers */}
        <section className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-700/60 pb-3">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#2C7BE5]" />
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Digital Payment Agent &amp; Merchant Accounts
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manage bKash, Nagad, Rocket, Upay, and CellFin account numbers for digital wallet transactions.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={addDigitalAccount}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#E6F0FC] hover:bg-[#d2e4fa] dark:bg-[#2C7BE5]/20 dark:hover:bg-[#2C7BE5]/30 text-[#2C7BE5] text-xs font-semibold rounded-md cursor-pointer transition-colors shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Wallet Number</span>
            </button>
          </div>

          {paymentConfig.digitalAccounts.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              No digital payment accounts configured yet. Click &ldquo;Add Wallet Number&rdquo; to add one.
            </p>
          ) : (
            <div className="space-y-3">
              {paymentConfig.digitalAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className="p-4 bg-slate-50/80 dark:bg-[#0B1727]/70 border border-slate-200 dark:border-slate-700/70 rounded-md space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Wallet Provider
                      </label>
                      <select
                        value={acc.provider}
                        onChange={(e) =>
                          updateDigitalAccount(acc.id, {
                            provider: e.target.value as DigitalWalletProvider
                          })
                        }
                        className="w-full px-2.5 py-2 text-xs bg-white dark:bg-[#121E2D] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
                      >
                        {DIGITAL_PROVIDERS.map((dp) => (
                          <option key={dp.value} value={dp.value}>{dp.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Account Type
                      </label>
                      <select
                        value={acc.accountType}
                        onChange={(e) =>
                          updateDigitalAccount(acc.id, {
                            accountType: e.target.value as DigitalAccountType
                          })
                        }
                        className="w-full px-2.5 py-2 text-xs bg-white dark:bg-[#121E2D] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
                      >
                        <option value="agent">Agent Number</option>
                        <option value="merchant">Merchant Number</option>
                        <option value="personal">Personal Number</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Account Number
                      </label>
                      <input
                        type="tel"
                        required
                        value={acc.accountNumber}
                        onChange={(e) =>
                          updateDigitalAccount(acc.id, {
                            accountNumber: e.target.value.replace(/[^\d+]/g, '')
                          })
                        }
                        placeholder="01XXXXXXXXX"
                        className="w-full px-2.5 py-2 text-xs font-mono-num bg-white dark:bg-[#121E2D] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Account Label
                      </label>
                      <input
                        type="text"
                        value={acc.accountLabel}
                        onChange={(e) => updateDigitalAccount(acc.id, { accountLabel: e.target.value })}
                        placeholder="e.g. TheSteps bKash Agent"
                        className="w-full px-2.5 py-2 text-xs bg-white dark:bg-[#121E2D] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 pb-1">
                      <label className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={acc.enabled}
                          onChange={(e) => updateDigitalAccount(acc.id, { enabled: e.target.checked })}
                          className="accent-[#2C7BE5] w-4 h-4"
                        />
                        <span>Active</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => removeDigitalAccount(acc.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer transition-colors"
                        title="Remove wallet account"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Customer Payment Instruction
                    </label>
                    <input
                      type="text"
                      value={acc.instructions}
                      onChange={(e) => updateDigitalAccount(acc.id, { instructions: e.target.value })}
                      placeholder="Short instructions shown during checkout..."
                      className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#121E2D] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Online Banking Accounts */}
        <section className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-700/60 pb-3">
            <div className="flex items-center gap-2">
              <Landmark className="w-4 h-4 text-[#2C7BE5]" />
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Bank Accounts for Online Banking
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manage corporate and settlement bank accounts displayed for online banking and deposit transfers.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={addBankAccount}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#E6F0FC] hover:bg-[#d2e4fa] dark:bg-[#2C7BE5]/20 dark:hover:bg-[#2C7BE5]/30 text-[#2C7BE5] text-xs font-semibold rounded-md cursor-pointer transition-colors shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Bank Account</span>
            </button>
          </div>

          {paymentConfig.bankAccounts.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              No bank accounts added yet. Click &ldquo;Add Bank Account&rdquo; to configure one.
            </p>
          ) : (
            <div className="space-y-3">
              {paymentConfig.bankAccounts.map((bank) => (
                <div
                  key={bank.id}
                  className="p-4 bg-slate-50/80 dark:bg-[#0B1727]/70 border border-slate-200 dark:border-slate-700/70 rounded-md space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Bank Name
                      </label>
                      <input
                        type="text"
                        required
                        value={bank.bankName}
                        onChange={(e) => updateBankAccount(bank.id, { bankName: e.target.value })}
                        placeholder="e.g. The City Bank Ltd"
                        className="w-full px-2.5 py-2 text-xs bg-white dark:bg-[#121E2D] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Branch Name
                      </label>
                      <input
                        type="text"
                        value={bank.branchName}
                        onChange={(e) => updateBankAccount(bank.id, { branchName: e.target.value })}
                        placeholder="e.g. Gulshan Branch"
                        className="w-full px-2.5 py-2 text-xs bg-white dark:bg-[#121E2D] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Account Name
                      </label>
                      <input
                        type="text"
                        required
                        value={bank.accountName}
                        onChange={(e) => updateBankAccount(bank.id, { accountName: e.target.value })}
                        placeholder="THESTEPS BANGLADESH LTD"
                        className="w-full px-2.5 py-2 text-xs bg-white dark:bg-[#121E2D] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Account Type
                      </label>
                      <select
                        value={bank.accountType}
                        onChange={(e) =>
                          updateBankAccount(bank.id, {
                            accountType: e.target.value as BankAccountType
                          })
                        }
                        className="w-full px-2.5 py-2 text-xs bg-white dark:bg-[#121E2D] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
                      >
                        <option value="corporate">Corporate Account</option>
                        <option value="current">Current Account</option>
                        <option value="savings">Savings Account</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Account Number
                      </label>
                      <input
                        type="text"
                        required
                        value={bank.accountNumber}
                        onChange={(e) =>
                          updateBankAccount(bank.id, {
                            accountNumber: e.target.value.replace(/[^\d.\- ]/g, '')
                          })
                        }
                        placeholder="110.229.400192"
                        className="w-full px-2.5 py-2 text-xs font-mono-num bg-white dark:bg-[#121E2D] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                        Routing Number
                      </label>
                      <input
                        type="text"
                        value={bank.routingNumber}
                        onChange={(e) =>
                          updateBankAccount(bank.id, {
                            routingNumber: e.target.value.replace(/[^\d]/g, '')
                          })
                        }
                        placeholder="225261478"
                        className="w-full px-2.5 py-2 text-xs font-mono-num bg-white dark:bg-[#121E2D] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                        SWIFT Code (Optional)
                      </label>
                      <input
                        type="text"
                        value={bank.swiftCode || ''}
                        onChange={(e) =>
                          updateBankAccount(bank.id, {
                            swiftCode: e.target.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
                          })
                        }
                        placeholder="CIBLBDDH"
                        className="w-full px-2.5 py-2 text-xs font-mono-num bg-white dark:bg-[#121E2D] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 pb-1">
                      <div className="flex items-center gap-3">
                        <label className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={bank.onlineBankingEnabled}
                            onChange={(e) =>
                              updateBankAccount(bank.id, { onlineBankingEnabled: e.target.checked })
                            }
                            className="accent-[#2C7BE5] w-4 h-4"
                          />
                          <span>Online</span>
                        </label>
                        <label className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={bank.enabled}
                            onChange={(e) => updateBankAccount(bank.id, { enabled: e.target.checked })}
                            className="accent-[#2C7BE5] w-4 h-4"
                          />
                          <span>Active</span>
                        </label>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeBankAccount(bank.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer transition-colors"
                        title="Remove bank account"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </form>
  );
};
