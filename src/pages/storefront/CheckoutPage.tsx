import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronRight,
  Lock,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Wallet,
  CreditCard,
  Building2,
  Banknote,
  ArrowLeft,
  AlertCircle
} from 'lucide-react';
import { BangladeshAddress, Order, PaymentMethod } from '../../types';
import { BD_DIVISIONS, BD_DISTRICTS_MAP } from '../../config/constants';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { useNotification } from '../../context/NotificationContext';
import { apiRequest, ApiError } from '../../services/apiClient';
import { PaymentGatewayModal, PaymentGatewaySuccessResult } from '../../components/checkout/PaymentGatewayModal';
import { getPaymentChannelInfo } from '../../config/epsPaymentOptions';

interface CheckoutPageProps {
  onOrderConfirmed: (order: Order) => void;
}

const BD_PHONE_RE = /^(\+?880)?0?1[3-9]\d{8}$/;

const PAYMENT_OPTIONS: Array<{
  id: PaymentMethod;
  label: string;
  subtitle: string;
  group: 'MFS' | 'Card' | 'Bank' | 'COD';
}> = [
  { id: 'bkash', label: 'bKash', subtitle: 'Instant mobile wallet via EPS', group: 'MFS' },
  { id: 'nagad', label: 'Nagad', subtitle: 'Instant mobile wallet via EPS', group: 'MFS' },
  { id: 'rocket', label: 'Rocket', subtitle: 'DBBL mobile banking via EPS', group: 'MFS' },
  { id: 'upay', label: 'Upay', subtitle: 'UCB digital wallet via EPS', group: 'MFS' },
  { id: 'visa', label: 'Visa / Mastercard', subtitle: 'Credit & debit cards in BDT', group: 'Card' },
  { id: 'amex', label: 'AMEX', subtitle: 'American Express Bangladesh', group: 'Card' },
  { id: 'bank_transfer', label: 'Bank Transfer', subtitle: 'Direct deposit slip verification', group: 'Bank' },
  { id: 'cod', label: 'Cash on Delivery', subtitle: 'Pay when parcel arrives', group: 'COD' }
];

export const CheckoutPage: React.FC<CheckoutPageProps> = ({ onOrderConfirmed }) => {
  const navigate = useNavigate();
  const {
    cart,
    subtotal,
    discount,
    shippingFee,
    grandTotal,
    appliedCoupon,
    selectedDivision,
    setSelectedDivision,
    clearCart
  } = useCart();
  const { currentUser } = useAuth();
  const { createOrder, websiteSettings } = useStore();
  const { addToast } = useNotification();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [address, setAddress] = useState<BangladeshAddress>({
    fullName: currentUser?.displayName || '',
    phone: currentUser?.phoneNumber || '',
    email: currentUser?.email || '',
    division: selectedDivision || 'Dhaka',
    district: (BD_DISTRICTS_MAP[selectedDivision || 'Dhaka'] || ['Dhaka City'])[0],
    upazila: 'Savar',
    detailedAddress: '',
    postcode: '1340',
    deliveryNotes: ''
  });

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [isGatewayOpen, setIsGatewayOpen] = useState(false);
  const [paymentSession, setPaymentSession] = useState<{
    paymentSessionId?: string;
    orderNumber: string;
    debugOtp?: string;
    amount: number;
  } | null>(null);
  const [idempotencyKey] = useState<string>(
    () => `webchk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );

  const districtOptions = useMemo(
    () => BD_DISTRICTS_MAP[address.division] || ['City Center'],
    [address.division]
  );

  if (cart.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <ShoppingBag className="w-12 h-12 text-neutral-300 mx-auto" />
        <h1 className="text-2xl font-bold text-[#292933]">Your checkout cart is empty</h1>
        <p className="text-sm text-neutral-500">
          Add items to your cart before proceeding to checkout.
        </p>
        <Link
          to="/products"
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#ff4300] hover:bg-[#d93800] text-white text-sm font-semibold rounded"
        >
          Browse Products
        </Link>
      </div>
    );
  }

  const validateStep1 = (): boolean => {
    setErrorMsg('');
    if (address.fullName.trim().length < 2) {
      setErrorMsg('Please enter the recipient full name.');
      return false;
    }
    if (!BD_PHONE_RE.test(address.phone.trim())) {
      setErrorMsg('Please enter a valid 11-digit Bangladesh mobile number (e.g., 017XXXXXXXX).');
      return false;
    }
    if (address.detailedAddress.trim().length < 5) {
      setErrorMsg('Please enter a complete street/house delivery address.');
      return false;
    }
    return true;
  };

  const finalizeOrder = async (paymentDetails?: PaymentGatewaySuccessResult) => {
    const safeEmail = address.email.trim() || currentUser?.email || 'customer@thesteps.com.bd';
    const normalizedAddress: BangladeshAddress = {
      ...address,
      fullName: address.fullName.trim(),
      phone: address.phone.trim(),
      email: safeEmail,
      detailedAddress: address.detailedAddress.trim()
    };

    const channelInfo = getPaymentChannelInfo(paymentMethod);
    const emiNote =
      paymentDetails?.emiPlan && paymentDetails.emiPlan !== 'full'
        ? ` · EMI ${paymentDetails.emiPlan.toUpperCase()}`
        : '';

    const order = await createOrder({
      customerName: normalizedAddress.fullName,
      contactNumber: normalizedAddress.phone,
      email: safeEmail,
      shippingAddress: normalizedAddress,
      billingAddress: normalizedAddress,
      items: cart,
      subtotal,
      discount,
      shippingFee,
      grandTotal: paymentSession?.amount ?? grandTotal,
      couponCode: appliedCoupon?.code,
      paymentMethod,
      paymentStatus: paymentDetails
        ? paymentDetails.paymentStatus
        : grandTotal <= 0
        ? 'paid'
        : 'pending',
      paymentSessionId: paymentDetails?.paymentSessionId,
      transactionId: paymentDetails?.transactionId,
      emiPlan: paymentDetails?.emiPlan,
      orderNumber: paymentSession?.orderNumber,
      idempotencyKey,
      remarks: paymentDetails
        ? `EPS ${channelInfo.name} (${channelInfo.categoryLabel}) ref: ${paymentDetails.transactionId}${emiNote}`
        : grandTotal <= 0
        ? 'Paid in full by voucher'
        : 'Cash on Delivery confirmed via Checkout page'
    });

    clearCart();
    onOrderConfirmed(order);
    addToast('Order Placed', `Order ${order.orderNumber} confirmed successfully.`, 'success');
    navigate(`/order-confirmation/${encodeURIComponent(order.orderNumber)}`, {
      state: { order }
    });
  };

  const handlePlaceOrder = async () => {
    setErrorMsg('');
    if (!validateStep1()) {
      setStep(1);
      return;
    }

    if (paymentMethod === 'cod' || grandTotal <= 0) {
      setSubmitting(true);
      try {
        await finalizeOrder();
      } catch (err: any) {
        setErrorMsg(
          err?.message || 'Unable to complete order right now. Please review your details and try again.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      const safeEmail = address.email.trim() || currentUser?.email || 'customer@thesteps.com.bd';
      const initiated = await apiRequest<{
        paymentSessionId: string;
        orderNumber: string;
        amount: number;
        debugOtp?: string;
      }>('/api/commerce/payments/initiate', {
        method: 'POST',
        body: {
          paymentMethod,
          items: cart,
          division: address.division,
          couponCode: appliedCoupon?.code,
          customerName: address.fullName.trim(),
          contactNumber: address.phone.trim(),
          email: safeEmail
        }
      });

      setPaymentSession({
        paymentSessionId: initiated.paymentSessionId,
        orderNumber: initiated.orderNumber,
        amount: initiated.amount,
        debugOtp: initiated.debugOtp
      });
      setIsGatewayOpen(true);
    } catch (err: any) {
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        setErrorMsg(err.message || 'Could not initiate online payment.');
        return;
      }
      setErrorMsg(
        err?.message || 'EPS payment gateway is temporarily unavailable. Please try again or choose Cash on Delivery.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGatewaySuccess = async (result: PaymentGatewaySuccessResult) => {
    setIsGatewayOpen(false);
    setSubmitting(true);
    setErrorMsg('');
    try {
      await finalizeOrder(result);
    } catch (err: any) {
      const msg = err?.message || 'Failed to finalize order after payment authorization.';
      setErrorMsg(msg);
      addToast('Order Finalization Error', msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const getGroupIcon = (group: string) => {
    if (group === 'MFS') return Wallet;
    if (group === 'Card') return CreditCard;
    if (group === 'Bank') return Building2;
    return Banknote;
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Breadcrumb & Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-neutral-200">
        <div>
          <nav className="flex items-center gap-1.5 text-xs text-neutral-500 mb-1.5">
            <Link to="/cart" className="hover:text-[#ff4300] inline-flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Cart
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-[#292933] font-medium">Secure Checkout</span>
          </nav>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#292933]">Checkout (BDT ৳)</h1>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#1b8a3a] font-medium">
          <Lock className="w-4 h-4" />
          <span>256-Bit Encrypted · EPS Bangladesh Gateway</span>
        </div>
      </div>

      {/* Stepper */}
      <div className="bg-white border border-neutral-200 rounded-lg p-4 grid grid-cols-3 gap-2">
        {[
          { num: 1, label: 'Shipping Address' },
          { num: 2, label: 'Payment Method' },
          { num: 3, label: 'Review & Place Order' }
        ].map((s) => {
          const active = step === s.num;
          const done = step > s.num;
          return (
            <button
              key={s.num}
              type="button"
              onClick={() => {
                if (s.num === 1) setStep(1);
                else if (validateStep1()) setStep(s.num as 1 | 2 | 3);
              }}
              className={`flex items-center gap-2.5 p-2 rounded text-left cursor-pointer transition-colors ${
                active ? 'bg-[#fff2ed] text-[#ff4300]' : done ? 'text-[#1b8a3a]' : 'text-neutral-400'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                  active
                    ? 'bg-[#ff4300] text-white'
                    : done
                    ? 'bg-[#1b8a3a] text-white'
                    : 'bg-neutral-200 text-neutral-500'
                }`}
              >
                {done ? <CheckCircle2 className="w-4 h-4" /> : s.num}
              </span>
              <span className="text-xs sm:text-sm font-semibold truncate">{s.label}</span>
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3.5 flex items-start gap-2.5 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Step Forms */}
        <div className="lg:col-span-8 space-y-5">
          {step === 1 && (
            <section className="bg-white border border-neutral-200 rounded-lg p-5 sm:p-6 space-y-4">
              <h2 className="text-lg font-bold text-[#292933] flex items-center gap-2">
                <Truck className="w-5 h-5 text-[#ff4300]" />
                <span>1. Delivery Details (All 64 Districts)</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={address.fullName}
                    onChange={(e) => setAddress({ ...address, fullName: e.target.value })}
                    placeholder="e.g., Tanvir Ahmed"
                    className="w-full px-3 py-2.5 text-sm border border-neutral-200 rounded focus:outline-none focus:border-[#ff4300]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Mobile Number *</label>
                  <input
                    type="tel"
                    required
                    value={address.phone}
                    onChange={(e) => setAddress({ ...address, phone: e.target.value })}
                    placeholder="017XXXXXXXX"
                    className="w-full px-3 py-2.5 text-sm border border-neutral-200 rounded font-mono-num focus:outline-none focus:border-[#ff4300]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Email (for invoice)</label>
                  <input
                    type="email"
                    value={address.email}
                    onChange={(e) => setAddress({ ...address, email: e.target.value })}
                    placeholder="name@example.com"
                    className="w-full px-3 py-2.5 text-sm border border-neutral-200 rounded focus:outline-none focus:border-[#ff4300]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Division *</label>
                  <select
                    value={address.division}
                    onChange={(e) => {
                      const nextDiv = e.target.value;
                      setSelectedDivision(nextDiv);
                      setAddress({
                        ...address,
                        division: nextDiv,
                        district: (BD_DISTRICTS_MAP[nextDiv] || ['City Center'])[0]
                      });
                    }}
                    className="w-full px-3 py-2.5 text-sm border border-neutral-200 rounded bg-white focus:outline-none focus:border-[#ff4300]"
                  >
                    {BD_DIVISIONS.map((div) => (
                      <option key={div} value={div}>{div}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">District *</label>
                  <select
                    value={address.district}
                    onChange={(e) => setAddress({ ...address, district: e.target.value })}
                    className="w-full px-3 py-2.5 text-sm border border-neutral-200 rounded bg-white focus:outline-none focus:border-[#ff4300]"
                  >
                    {districtOptions.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Thana / Upazila *</label>
                  <input
                    type="text"
                    value={address.upazila}
                    onChange={(e) => setAddress({ ...address, upazila: e.target.value })}
                    placeholder="e.g., Savar / Gulshan-2"
                    className="w-full px-3 py-2.5 text-sm border border-neutral-200 rounded focus:outline-none focus:border-[#ff4300]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Street / House / Flat Address *</label>
                <textarea
                  rows={2}
                  required
                  value={address.detailedAddress}
                  onChange={(e) => setAddress({ ...address, detailedAddress: e.target.value })}
                  placeholder="House, Road, Block, Landmark..."
                  className="w-full px-3 py-2.5 text-sm border border-neutral-200 rounded focus:outline-none focus:border-[#ff4300]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Postcode</label>
                  <input
                    type="text"
                    value={address.postcode || ''}
                    onChange={(e) => setAddress({ ...address, postcode: e.target.value })}
                    placeholder="e.g., 1340"
                    className="w-full px-3 py-2.5 text-sm border border-neutral-200 rounded font-mono-num focus:outline-none focus:border-[#ff4300]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Delivery Notes (Optional)</label>
                  <input
                    type="text"
                    value={address.deliveryNotes || ''}
                    onChange={(e) => setAddress({ ...address, deliveryNotes: e.target.value })}
                    placeholder="Call before arriving..."
                    className="w-full px-3 py-2.5 text-sm border border-neutral-200 rounded focus:outline-none focus:border-[#ff4300]"
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    if (validateStep1()) setStep(2);
                  }}
                  className="px-6 py-2.5 bg-[#ff4300] hover:bg-[#d93800] text-white text-sm font-semibold rounded cursor-pointer transition-colors"
                >
                  Continue to Payment
                </button>
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="bg-white border border-neutral-200 rounded-lg p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#292933] flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-[#ff4300]" />
                  <span>2. Select Payment Method (EPS Bangladesh)</span>
                </h2>
                <span className="text-xs text-neutral-500">Currency: BDT (৳)</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PAYMENT_OPTIONS.map((opt) => {
                  const Icon = getGroupIcon(opt.group);
                  const active = paymentMethod === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPaymentMethod(opt.id)}
                      className={`p-3.5 rounded-lg border text-left flex items-start gap-3 cursor-pointer transition-colors ${
                        active
                          ? 'border-[#ff4300] bg-[#fff2ed]'
                          : 'border-neutral-200 bg-white hover:border-neutral-400'
                      }`}
                    >
                      <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${active ? 'text-[#ff4300]' : 'text-neutral-500'}`} />
                      <div>
                        <p className="text-sm font-semibold text-[#292933]">{opt.label}</p>
                        <p className="text-xs text-neutral-500">{opt.subtitle}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {paymentMethod !== 'cod' && (
                <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-4 flex items-start gap-2.5 text-xs text-neutral-600">
                  <ShieldCheck className="w-4 h-4 text-[#1b8a3a] shrink-0 mt-0.5" />
                  <span>
                    When you confirm your order in Step 3, the secure{' '}
                    <strong className="text-[#292933]">EPS Bangladesh</strong> payment window will open so you can
                    complete verification using your chosen wallet, card, or bank deposit reference.
                  </span>
                </div>
              )}

              <div className="pt-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2.5 border border-neutral-300 text-neutral-700 text-sm font-semibold rounded cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-6 py-2.5 bg-[#ff4300] hover:bg-[#d93800] text-white text-sm font-semibold rounded cursor-pointer transition-colors"
                >
                  Review Order
                </button>
              </div>
            </section>
          )}

          {step === 3 && (
            <section className="bg-white border border-neutral-200 rounded-lg p-5 sm:p-6 space-y-5">
              <h2 className="text-lg font-bold text-[#292933] flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-[#1b8a3a]" />
                <span>3. Review &amp; Confirm Your Order</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-neutral-50 border border-neutral-200 rounded-lg p-4">
                <div>
                  <p className="text-xs font-semibold text-neutral-500 mb-1">Ship To</p>
                  <p className="font-semibold text-[#292933]">{address.fullName}</p>
                  <p className="text-xs text-neutral-600 mt-0.5">
                    {address.detailedAddress}, {address.upazila}, {address.district}, {address.division}
                  </p>
                  <p className="text-xs text-neutral-600 font-mono-num mt-0.5">{address.phone}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-neutral-500 mb-1">Payment Method</p>
                  <p className="font-semibold text-[#292933] uppercase">
                    {PAYMENT_OPTIONS.find((p) => p.id === paymentMethod)?.label || paymentMethod}
                  </p>
                  <p className="text-xs text-neutral-600 mt-0.5">Currency: Bangladeshi Taka (৳ BDT)</p>
                  <p className="text-xs text-neutral-600">
                    {paymentMethod === 'cod' ? 'Pay cash on delivery' : 'Authorized via EPS Bangladesh'}
                  </p>
                </div>
              </div>

              <div className="divide-y divide-neutral-200">
                {cart.map((item) => (
                  <div key={item.variantId} className="py-3 flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-[#292933] truncate">{item.productName}</p>
                      <p className="text-xs text-neutral-500">
                        {item.color} · {item.size} · Qty <span className="font-mono-num">{item.quantity}</span>
                      </p>
                    </div>
                    <span className="font-mono-num font-semibold text-[#292933] shrink-0">
                      {websiteSettings.currencySymbol}{(item.discountedPrice * item.quantity).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>

              <p className="text-xs text-neutral-500">
                By placing this order, you agree to our{' '}
                <Link to="/terms" className="text-[#008ED2] hover:underline">Terms &amp; Conditions</Link>,{' '}
                <Link to="/privacy" className="text-[#008ED2] hover:underline">Privacy Policy</Link>, and{' '}
                <Link to="/refund-policy" className="text-[#008ED2] hover:underline">Return &amp; Refund Policy</Link>.
              </p>

              <div className="pt-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  disabled={submitting}
                  className="px-4 py-2.5 border border-neutral-300 text-neutral-700 text-sm font-semibold rounded cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handlePlaceOrder}
                  className="px-7 py-3 bg-[#ff4300] hover:bg-[#d93800] disabled:opacity-60 text-white text-sm font-bold rounded cursor-pointer transition-colors"
                >
                  {submitting
                    ? 'Processing Payment...'
                    : `Confirm Order · ${websiteSettings.currencySymbol}${grandTotal.toLocaleString()}`}
                </button>
              </div>
            </section>
          )}
        </div>

        {/* Right: Order Summary */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-neutral-200 rounded-lg p-5 space-y-4 sticky top-24">
            <h2 className="text-base font-bold text-[#292933] pb-3 border-b border-neutral-200">
              Order Summary ({cart.reduce((s, i) => s + i.quantity, 0)} items)
            </h2>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between text-neutral-600">
                <span>Subtotal</span>
                <span className="font-mono-num text-[#292933]">{websiteSettings.currencySymbol}{subtotal.toLocaleString()}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-[#1b8a3a]">
                  <span>Discount {appliedCoupon ? `(${appliedCoupon.code})` : ''}</span>
                  <span className="font-mono-num">-{websiteSettings.currencySymbol}{discount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-neutral-600">
                <span>Shipping ({address.division})</span>
                <span className="font-mono-num text-[#292933]">
                  {shippingFee === 0 ? 'Free' : `${websiteSettings.currencySymbol}${shippingFee.toLocaleString()}`}
                </span>
              </div>
              <div className="pt-3 border-t border-neutral-200 flex justify-between text-base font-bold text-[#292933]">
                <span>Total Payable</span>
                <span className="font-mono-num text-[#ff4300]">
                  {websiteSettings.currencySymbol}{grandTotal.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-neutral-100 space-y-2 text-xs text-neutral-500">
              <p className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#1b8a3a] shrink-0" />
                <span>Buyer Protection: 7-day easy return &amp; refund</span>
              </p>
              <p className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#008ED2] shrink-0" />
                <span>Encrypted EPS MFS, Card &amp; Bank checkout</span>
              </p>
            </div>
          </div>
        </aside>
      </div>

      {paymentSession && (
        <PaymentGatewayModal
          isOpen={isGatewayOpen}
          paymentMethod={paymentMethod}
          amount={paymentSession.amount}
          orderNumber={paymentSession.orderNumber}
          paymentSessionId={paymentSession.paymentSessionId}
          debugOtpHint={paymentSession.debugOtp}
          customerName={address.fullName.trim()}
          onSuccess={handleGatewaySuccess}
          onCancel={() => {
            setIsGatewayOpen(false);
            setSubmitting(false);
          }}
        />
      )}
    </div>
  );
};
