import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2, Printer, Truck, RotateCcw, ArrowRight, Package } from 'lucide-react';
import { Order } from '../../types';
import { useStore } from '../../context/StoreContext';
import { apiRequest } from '../../services/apiClient';

interface OrderConfirmationPageProps {
  onPreviewInvoice: (order: Order) => void;
}

export const OrderConfirmationPage: React.FC<OrderConfirmationPageProps> = ({ onPreviewInvoice }) => {
  const { orderNumber } = useParams<{ orderNumber?: string }>();
  const location = useLocation();
  const { orders, websiteSettings } = useStore();
  const stateOrder = (location.state as { order?: Order } | null)?.order;
  const [order, setOrder] = useState<Order | null>(stateOrder || null);

  useEffect(() => {
    if (stateOrder) {
      setOrder(stateOrder);
      return;
    }
    if (!orderNumber) {
      setOrder(orders[0] || null);
      return;
    }
    const local = orders.find((o) => o.orderNumber.toUpperCase() === orderNumber.toUpperCase());
    if (local) {
      setOrder(local);
      return;
    }
    apiRequest<{ order: Order }>(`/api/commerce/orders/track/${encodeURIComponent(orderNumber)}`)
      .then((res) => {
        if (res?.order) setOrder(res.order);
      })
      .catch(() => { /* ignore */ });
  }, [orderNumber, stateOrder, orders]);

  if (!order) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <Package className="w-12 h-12 text-neutral-300 mx-auto" />
        <h1 className="text-2xl font-bold text-[#292933]">Order confirmation unavailable</h1>
        <p className="text-sm text-neutral-500">
          Use Order Tracking with your order ID to retrieve the latest status and invoice.
        </p>
        <div className="flex justify-center gap-3">
          <Link to="/track-order" className="px-5 py-2.5 bg-[#ff4300] text-white text-sm font-semibold rounded">
            Track an Order
          </Link>
          <Link to="/products" className="px-5 py-2.5 border border-neutral-300 text-[#292933] text-sm font-semibold rounded">
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
      <div className="bg-white border border-neutral-200 rounded-lg p-6 sm:p-8 text-center space-y-3">
        <div className="w-14 h-14 rounded-full bg-emerald-50 text-[#1b8a3a] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#292933]">Thank you — your order is confirmed</h1>
        <p className="text-sm text-neutral-600 max-w-xl mx-auto">
          We received order <span className="font-mono-num font-bold text-[#292933]">{order.orderNumber}</span>. A confirmation receipt and tracking reference are ready below.
        </p>
        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onPreviewInvoice(order)}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#292933] hover:bg-[#18181f] text-white text-sm font-semibold rounded cursor-pointer transition-colors"
          >
            <Printer className="w-4 h-4" />
            <span>View / Print Invoice</span>
          </button>
          <Link
            to={`/orders/${encodeURIComponent(order.orderNumber)}`}
            className="inline-flex items-center gap-2 px-5 py-2.5 border border-neutral-300 hover:border-[#008ED2] hover:text-[#008ED2] text-[#292933] text-sm font-semibold rounded transition-colors"
          >
            <Truck className="w-4 h-4" />
            <span>Track Shipment</span>
          </Link>
        </div>
      </div>

      <div className="bg-white border border-neutral-200 rounded-lg p-5 sm:p-8 space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-neutral-200 text-xs">
          <div>
            <p className="text-neutral-500">Order Number</p>
            <p className="font-mono-num font-bold text-[#292933] mt-0.5">{order.orderNumber}</p>
          </div>
          <div>
            <p className="text-neutral-500">Tracking Number</p>
            <p className="font-mono-num font-bold text-[#292933] mt-0.5">{order.trackingNumber || 'Pending'}</p>
          </div>
          <div>
            <p className="text-neutral-500">Payment Method</p>
            <p className="font-semibold text-[#292933] uppercase mt-0.5">
              {order.paymentMethod.replace('_', ' ')} ({order.paymentStatus})
            </p>
          </div>
          <div>
            <p className="text-neutral-500">Order Total (BDT)</p>
            <p className="font-mono-num font-bold text-[#ff4300] mt-0.5">
              {websiteSettings.currencySymbol}{order.grandTotal.toLocaleString()}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <div className="md:col-span-7 space-y-3">
            <h2 className="text-sm font-bold text-[#292933]">Items Ordered</h2>
            <div className="divide-y divide-neutral-200">
              {order.items.map((item, idx) => (
                <div key={`${item.variantId}-${idx}`} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-[#292933] truncate">{item.name}</p>
                    <p className="text-xs text-neutral-500">
                      {item.color} · {item.size} · Qty <span className="font-mono-num">{item.quantity}</span>
                    </p>
                  </div>
                  <span className="font-mono-num font-semibold text-[#292933] shrink-0">
                    {websiteSettings.currencySymbol}{item.total.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-neutral-200 space-y-1.5 text-sm">
              <div className="flex justify-between text-neutral-600">
                <span>Subtotal</span>
                <span className="font-mono-num">{websiteSettings.currencySymbol}{order.subtotal.toLocaleString()}</span>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-[#1b8a3a]">
                  <span>Discount</span>
                  <span className="font-mono-num">-{websiteSettings.currencySymbol}{order.discount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-neutral-600">
                <span>Shipping</span>
                <span className="font-mono-num">
                  {order.shippingFee === 0 ? 'Free' : `${websiteSettings.currencySymbol}${order.shippingFee.toLocaleString()}`}
                </span>
              </div>
              <div className="flex justify-between font-bold text-[#292933] pt-2 border-t border-neutral-100">
                <span>Total</span>
                <span className="font-mono-num text-[#ff4300]">
                  {websiteSettings.currencySymbol}{order.grandTotal.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          <div className="md:col-span-5 space-y-4 text-sm">
            <div>
              <h2 className="text-sm font-bold text-[#292933] mb-1">Delivery Address</h2>
              <p className="font-medium text-[#292933]">{order.shippingAddress.fullName}</p>
              <p className="text-xs text-neutral-600 mt-0.5 leading-relaxed">
                {order.shippingAddress.detailedAddress}, {order.shippingAddress.upazila}, {order.shippingAddress.district}, {order.shippingAddress.division}
              </p>
              <p className="text-xs text-neutral-600 font-mono-num mt-0.5">{order.contactNumber}</p>
            </div>
            <div className="text-xs text-neutral-500 pt-2 border-t border-neutral-100 space-y-1.5">
              <p>Estimated delivery: Inside Dhaka &amp; Savar 24–48 hrs · Outside Dhaka 2–4 working days.</p>
              {order.transactionId && (
                <p>
                  EPS Reference: <span className="font-mono-num text-[#292933]">{order.transactionId}</span>
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2 pt-2">
              <Link
                to={`/returns?order=${encodeURIComponent(order.orderNumber)}`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#008ED2] hover:underline"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Need a return or size exchange later?</span>
              </Link>
              <Link
                to="/products"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#ff4300] hover:underline"
              >
                <span>Continue Shopping</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
