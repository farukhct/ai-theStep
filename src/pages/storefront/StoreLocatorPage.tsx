import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, PhoneCall, Clock, Building2 } from 'lucide-react';
import { STORE_LOCATIONS_SEED } from '../../config/marketplaceData';

export const StoreLocatorPage: React.FC = () => {
  const [division, setDivision] = useState('All');

  const divisions = useMemo(
    () => ['All', ...Array.from(new Set(STORE_LOCATIONS_SEED.map((s) => s.division)))],
    []
  );

  const visible = useMemo(
    () =>
      division === 'All'
        ? STORE_LOCATIONS_SEED
        : STORE_LOCATIONS_SEED.filter((s) => s.division === division),
    [division]
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-200 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#292933] flex items-center gap-2.5">
            <Building2 className="w-6 h-6 text-[#ff4300]" />
            <span>Store &amp; Hub Locator</span>
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Find our Savar headquarters, experience stores, pickup hubs, and warranty desks across Bangladesh.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {divisions.map((div) => (
            <button
              key={div}
              type="button"
              onClick={() => setDivision(div)}
              className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer transition-colors ${
                division === div
                  ? 'bg-[#ff4300] text-white'
                  : 'bg-white border border-neutral-200 text-neutral-700 hover:border-[#ff4300]'
              }`}
            >
              {div}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {visible.map((hub) => (
          <div key={hub.id} className="bg-white border border-neutral-200 rounded-lg p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <p className="text-[11px] font-medium text-[#ff4300]">
                {hub.type} · {hub.division}
              </p>
              <h2 className="text-base font-bold text-[#292933]">{hub.name}</h2>
              <div className="space-y-1.5 text-xs text-neutral-600">
                <p className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-neutral-400 shrink-0 mt-0.5" />
                  <span>{hub.address}</span>
                </p>
                <p className="flex items-center gap-2">
                  <PhoneCall className="w-4 h-4 text-neutral-400 shrink-0" />
                  <span className="font-mono-num">{hub.phone}</span>
                </p>
                <p className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-neutral-400 shrink-0" />
                  <span>{hub.hours}</span>
                </p>
              </div>
            </div>
            <div className="pt-3 border-t border-neutral-100 text-[11px] text-neutral-500">
              Services: <span className="text-[#292933]">{hub.services.join(' · ')}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-neutral-100 border border-neutral-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-3 text-sm">
        <span className="text-neutral-700">Need directions or want to confirm pickup readiness?</span>
        <Link to="/contact" className="font-semibold text-[#ff4300] hover:underline">
          Message Support Desk
        </Link>
      </div>
    </div>
  );
};
