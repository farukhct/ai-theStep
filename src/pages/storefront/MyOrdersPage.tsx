import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, Printer, Truck, LogIn, ArrowRight, RotateCcw } from 'lucide-react';
import { Order } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';

interface MyOrdersPageProps {
  onPreviewInvoice: (order: Order) => void;
  onOpenAuth: () => void;
}

export const MyOrdersPage: React.FC<MyOrdersPageProps> = ({ onPreviewInvoice, onOpenAuth }) => {
  const { currentUser } = useAuth();
  const { orders, websiteSettings } = useStore();
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'delivered' | 'closed'>('all');

  if (!currentUser) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <Package className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
        <h1 className="text-2xl font-bold text-[#292933]">Sign in to view your orders</h1>
        <p className="text-sm text-neutral-500 mt-1">
          Access your complete order history, downloadable invoices, and live delivery status.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
          <button
            type="button"
            onClick={onOpenAuth}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#ff4300] hover:bg-[#d93800] text-white text-sm font-semibold rounded cursor-pointer transition-colors"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign In / Register</span>
          </button>
          <Link
            to="/track-order"
            className="inline-flex items-center gap-2 px-6 py-2.5 border border-neutral-300 hover:border-[#292933] text-[#292933] text-sm font-semibold rounded transition-colors"
          >
            <Truck className="w-4 h-4" />
            <span>Track as Guest</span>
          </Link>
        </div>
      </div>
    );
  }

  const userOrders = orders.filter(
    (o) =>
      o.customerId === currentUser.uid ||
      o.email.toLowerCase() === currentUser.email.toLowerCase() ||
      (currentUser.phoneNumber && o.contactNumber.includes(currentUser.phoneNumber.slice(-8)))
  );

  const visibleOrders = userOrders.filter((o) => {
    if (statusFilter === 'active') return ['pending_payment', 'paid', 'confirmed', 'processing', 'packed', 'shipped'].includes(o.orderStatus);
    if (statusFilter === 'delivered') return o.orderStatus === 'delivered';
    if (statusFilter === 'closed') return ['cancelled', 'returned', 'refunded'].includes(o.orderStatus);
    return true;
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-neutral-200 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#292933]">My Orders</h1>
          <p className="text-sm text-neutral-500 mt-1">
            <span className="font-mono-num font-medium text-[#292933]">{userOrders.length}</span> order(s) for {currentUser.email}
          </p>
        </div>
        <Link to="/products" className="text-sm font-medium text-[#ff4300] hover:underline">
          Continue shopping
        </Link>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-white border border-neutral-200 rounded-lg text-xs">
          {[
            { id: 'all', label: 'All' },
            { id: 'active', label: 'In Progress' },
            { id: 'delivered', label: 'Delivered' },
            { id: 'closed', label: 'Returns / Cancelled' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id as any)}
              className={`px-3 py-1.5 rounded font-medium cursor-pointer transition-colors ${
                statusFilter === tab.id ? 'bg-[#292933] text-white' : 'text-neutral-600 hover:text-[#292933]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <Link to="/returns" className="text-xs font-medium text-[#008ED2] hover:underline inline-flex items-center gap-1">
          <RotateCcw className="w-3.5 h-3.5" />
          <span>View Returns &amp; Refunds</span>
        </Link>
      </div>

      {visibleOrders.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-lg p-12 text-center">
          <Package className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-[#292933]">No orders in this view</h2>
          <p className="text-sm text-neutral-500 mt-1">
            Once you complete checkout, your orders and invoices will appear here.
          </p>
          <Link
            to="/products"
            className="inline-flex items-center gap-2 mt-5 px-5 py-2.5 bg-[#ff4300] hover:bg-[#d93800] text-white text-sm font-semibold rounded"
          >
            <span>Browse Products</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleOrders.map((order) => (
            <div key={order.id} className="bg-white border border-neutral-200 rounded-lg p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-3">
                <div>
                  <p className="text-base font-bold text-[#292933] font-mono-num">{order.orderNumber}</p>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    {new Date(order.orderDate).toLocaleDateString()} · {order.items.length} item(s) ·{' '}
                    <span className="capitalize font-medium text-[#292933]">{order.orderStatus.replace('_', ' ')}</span> ·{' '}
                    <span className="capitalize">{order.paymentStatus}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold text-[#ff4300] font-mono-num mr-2">
                    {websiteSettings.currencySymbol}{order.grandTotal.toLocaleString()}
                  </span>
                  <Link
                    to={`/orders/${encodeURIComponent(order.orderNumber)}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-neutral-200 hover:border-[#008ED2] hover:text-[#008ED2] rounded transition-colors"
                  >
                    <Truck className="w-3.5 h-3.5" />
                    Details
                  </Link>
                  <Link
                    to={`/returns?order=${encodeURIComponent(order.orderNumber)}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-neutral-200 hover:border-[#ff4300] hover:text-[#ff4300] rounded transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Return
                  </Link>
                  <button
                    type="button"
                    onClick={() => onPreviewInvoice(order)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-neutral-200 hover:border-[#292933] rounded cursor-pointer transition-colors"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Invoice
                  </button>
                </div>
              </div>

              <div className="divide-y divide-neutral-100">
                {order.items.map((item, idx) => (
                  <div key={`${order.id}-${idx}`} className="py-2 flex items-center justify-between gap-3 text-sm">
                    <span className="text-neutral-700 truncate">
                      {item.name} <span className="text-neutral-400 font-mono-num">×{item.quantity}</span>
                    </span>
                    <span className="font-mono-num text-[#292933] shrink-0">
                      {websiteSettings.currencySymbol}{item.total.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
