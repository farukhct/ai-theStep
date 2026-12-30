import React, { useCallback, useEffect, useState } from 'react';
import { Truck, Plus, Save, PackageCheck, ExternalLink } from 'lucide-react';
import { CourierCompany, ShipmentRecord, ShipmentStatus } from '../../types';
import { apiRequest, ApiError } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { useNotification } from '../../context/NotificationContext';

const SHIPMENT_STATUS_OPTIONS: Array<{ value: ShipmentStatus; label: string }> = [
  { value: 'pending', label: 'Pending' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'picked_up', label: 'Picked Up' },
  { value: 'in_transit', label: 'In Transit' },
  { value: 'out_for_delivery', label: 'Out for Delivery' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'failed', label: 'Failed' },
  { value: 'returned', label: 'Returned (RTO)' }
];

export const ShippingCourierView: React.FC = () => {
  const { refreshSessionUser } = useAuth();
  const { orders } = useStore();
  const { addToast } = useNotification();

  const [couriers, setCouriers] = useState<CourierCompany[]>([]);
  const [shipments, setShipments] = useState<ShipmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingCouriers, setSavingCouriers] = useState(false);

  const [orderNumber, setOrderNumber] = useState('');
  const [courierId, setCourierId] = useState('steadfast');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [creating, setCreating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, sRes] = await Promise.all([
        apiRequest<{ couriers: CourierCompany[] }>('/api/commerce/couriers'),
        apiRequest<{ shipments: ShipmentRecord[] }>('/api/commerce/shipments')
      ]);
      setCouriers(cRes.couriers);
      setShipments(sRes.shipments);
      if (cRes.couriers.length > 0 && !cRes.couriers.some((c) => c.id === courierId)) {
        setCourierId(cRes.couriers[0].id);
      }
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 401) {
        addToast('Session Expired', 'Please sign in again to manage shipping.', 'warning');
        refreshSessionUser().catch(() => { /* handled by guard */ });
        return;
      }
      addToast('Load Failed', err?.message || 'Unable to load couriers and shipments.', 'error');
    } finally {
      setLoading(false);
    }
  }, [courierId, addToast, refreshSessionUser]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAssignShipment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderNumber.trim() || !trackingNumber.trim()) {
      addToast('Missing Details', 'Enter an order number and courier tracking number.', 'warning');
      return;
    }
    setCreating(true);
    try {
      await apiRequest('/api/commerce/shipments', {
        method: 'POST',
        body: {
          orderNumber: orderNumber.trim(),
          courierId,
          trackingNumber: trackingNumber.trim(),
          notes: notes.trim()
        }
      });
      setOrderNumber('');
      setTrackingNumber('');
      setNotes('');
      addToast('Shipment Assigned', 'Courier tracking record created.', 'success');
      await loadData();
    } catch (err: any) {
      addToast('Assign Failed', err?.message || 'Could not assign courier shipment.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleStatusChange = async (id: string, status: ShipmentStatus) => {
    try {
      await apiRequest(`/api/commerce/shipments/${id}`, {
        method: 'PATCH',
        body: { status }
      });
      setShipments((prev) => prev.map((s) => (s.id === id ? { ...s, status } : s)));
      addToast('Delivery Updated', `Shipment status set to ${status.replace(/_/g, ' ')}.`, 'success');
    } catch (err: any) {
      addToast('Update Failed', err?.message || 'Unable to update shipment status.', 'error');
    }
  };

  const handleSaveCouriers = async () => {
    setSavingCouriers(true);
    try {
      const res = await apiRequest<{ couriers: CourierCompany[] }>('/api/commerce/couriers', {
        method: 'PUT',
        body: { couriers }
      });
      setCouriers(res.couriers);
      addToast('Couriers Saved', 'Bangladesh courier charges and status updated.', 'success');
    } catch (err: any) {
      addToast('Save Failed', err?.message || 'Unable to save courier configuration.', 'error');
    } finally {
      setSavingCouriers(false);
    }
  };

  const activeOrders = orders.filter((o) => o.orderStatus !== 'cancelled').slice(0, 25);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#E6F0FC] dark:bg-[#2C7BE5]/20 text-[#2C7BE5] flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Shipping, Delivery &amp; Courier Management
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Assign Bangladesh couriers (Steadfast, Pathao, RedX, Sundarban, eCourier), track consignments, and update delivery statuses.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSaveCouriers}
          disabled={savingCouriers}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2C7BE5] hover:bg-[#2769B8] disabled:opacity-50 text-white text-xs font-semibold rounded-md cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{savingCouriers ? 'Saving...' : 'Save Courier Rates'}</span>
        </button>
      </div>

      {/* Assign Shipment Form */}
      <form
        onSubmit={handleAssignShipment}
        className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5 space-y-4"
      >
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <PackageCheck className="w-4 h-4 text-[#2C7BE5]" />
          <span>Assign Order to Courier</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">Order Number *</label>
            <input
              list="admin-order-numbers"
              type="text"
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="e.g. SD-26-8891"
              className="w-full px-2.5 py-2 text-xs font-mono-num bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md"
            />
            <datalist id="admin-order-numbers">
              {activeOrders.map((o) => (
                <option key={o.id} value={o.orderNumber}>{o.customerName}</option>
              ))}
            </datalist>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">Courier Company</label>
            <select
              value={courierId}
              onChange={(e) => setCourierId(e.target.value)}
              className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md"
            >
              {couriers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">Tracking Number *</label>
            <input
              type="text"
              required
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              placeholder="e.g. SF-BD-900421"
              className="w-full px-2.5 py-2 text-xs font-mono-num bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">Delivery Note</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Fragile / call before delivery"
              className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md"
            />
          </div>
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#2C7BE5] hover:bg-[#2769B8] disabled:opacity-50 text-white text-xs font-semibold rounded-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{creating ? 'Assigning...' : 'Create Shipment'}</span>
          </button>
        </div>
      </form>

      {/* Shipments Table */}
      <div className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-700/60">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Active Shipments ({shipments.length})
          </h3>
        </div>
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading shipments...</div>
        ) : shipments.length === 0 ? (
          <div className="p-10 text-center space-y-1">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">No shipments assigned yet</p>
            <p className="text-xs text-slate-500">Assign any active order above to generate a courier tracking entry.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#0B1727] text-slate-500 uppercase tracking-wide text-[10px]">
                <tr>
                  <th className="px-4 py-2.5">Order</th>
                  <th className="px-4 py-2.5">Customer / Zone</th>
                  <th className="px-4 py-2.5">Courier</th>
                  <th className="px-4 py-2.5">Tracking ID</th>
                  <th className="px-4 py-2.5 text-right">Fee</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {shipments.map((s) => {
                  const courierObj = couriers.find((c) => c.id === s.courierId);
                  const trackUrl =
                    courierObj?.trackingUrlTemplate
                      ? `${courierObj.trackingUrlTemplate}${encodeURIComponent(s.trackingNumber)}`
                      : '';
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-2.5 font-mono-num font-bold text-slate-900 dark:text-white">{s.orderNumber}</td>
                      <td className="px-4 py-2.5">
                        <p className="font-semibold text-slate-800 dark:text-slate-200">{s.customerName}</p>
                        <p className="text-[11px] text-slate-500">{s.district}, {s.division}</p>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{s.courierName}</td>
                      <td className="px-4 py-2.5 font-mono-num">
                        {trackUrl ? (
                          <a
                            href={trackUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#2C7BE5] hover:underline"
                          >
                            <span>{s.trackingNumber}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          s.trackingNumber
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono-num">৳{s.shippingCost}</td>
                      <td className="px-4 py-2.5">
                        <select
                          value={s.status}
                          onChange={(e) => handleStatusChange(s.id, e.target.value as ShipmentStatus)}
                          className="px-2 py-1 text-xs bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded"
                        >
                          {SHIPMENT_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Courier Rates Configuration */}
      <div className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5 space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Bangladesh Courier Directory &amp; Rates (BDT ৳)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {couriers.map((c, idx) => (
            <div key={c.id} className="p-3.5 bg-slate-50 dark:bg-[#0B1727]/70 border border-slate-200 dark:border-slate-700 rounded-md space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={c.name}
                  onChange={(e) =>
                    setCouriers((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
                  }
                  className="text-xs font-bold bg-transparent border-b border-transparent focus:border-[#2C7BE5] focus:outline-none text-slate-900 dark:text-white"
                />
                <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={c.enabled}
                    onChange={(e) =>
                      setCouriers((prev) => prev.map((x, i) => (i === idx ? { ...x, enabled: e.target.checked } : x)))
                    }
                    className="accent-[#2C7BE5]"
                  />
                  <span>Active</span>
                </label>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div>
                  <span className="text-slate-500 block">Inside Dhaka (৳)</span>
                  <input
                    type="number"
                    min={0}
                    value={c.insideDhakaCharge}
                    onChange={(e) =>
                      setCouriers((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, insideDhakaCharge: Number(e.target.value) } : x))
                      )
                    }
                    className="w-full mt-0.5 px-2 py-1 font-mono-num bg-white dark:bg-[#121E2D] border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
                <div>
                  <span className="text-slate-500 block">Outside Dhaka (৳)</span>
                  <input
                    type="number"
                    min={0}
                    value={c.outsideDhakaCharge}
                    onChange={(e) =>
                      setCouriers((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, outsideDhakaCharge: Number(e.target.value) } : x))
                      )
                    }
                    className="w-full mt-0.5 px-2 py-1 font-mono-num bg-white dark:bg-[#121E2D] border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
                <div>
                  <span className="text-slate-500 block">COD Fee (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    step="0.5"
                    value={c.codChargePercent}
                    onChange={(e) =>
                      setCouriers((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, codChargePercent: Number(e.target.value) } : x))
                      )
                    }
                    className="w-full mt-0.5 px-2 py-1 font-mono-num bg-white dark:bg-[#121E2D] border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
