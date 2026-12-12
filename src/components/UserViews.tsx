import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, MapPin, Plus, Search, X } from 'lucide-react';
import type { ArrivalItem, LiveStockItem } from '../types';
import { compareFefo } from '../utils/storage';

/* -------------------------------------------------------------------------- */
/* 1. USER STOCK (FEFO)                                                       */
/* -------------------------------------------------------------------------- */
interface UserStockViewProps {
  locations: string[];
  liveStock: LiveStockItem[];
  selectedLocation: string;
  onSelectLocation: (loc: string) => void;
  onOpenAddStock: (presetLocation: string) => void;
}

export const UserStockView: React.FC<UserStockViewProps> = ({
  locations,
  liveStock,
  selectedLocation,
  onSelectLocation,
  onOpenAddStock,
}) => {
  const [locInput, setLocInput] = useState(selectedLocation === 'ALL' ? '' : selectedLocation);
  const [showLocDropdown, setShowLocDropdown] = useState(false);
  const [productQuery, setProductQuery] = useState('');
  const locWrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLocInput(selectedLocation === 'ALL' ? '' : selectedLocation);
  }, [selectedLocation]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (locWrapperRef.current && !locWrapperRef.current.contains(e.target as Node)) {
        setShowLocDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const locMatches = useMemo(() => {
    const q = locInput.trim().toUpperCase();
    return locations.filter((loc) => loc.toUpperCase().includes(q));
  }, [locations, locInput]);

  const filteredStock = useMemo(() => {
    const prodQ = productQuery.trim().toLowerCase();
    return liveStock
      .filter((item) => {
        const matchLoc =
          selectedLocation === 'ALL' ||
          item.location.toUpperCase() === selectedLocation.toUpperCase();
        const matchProd =
          prodQ === '' ||
          item.description.toLowerCase().includes(prodQ) ||
          item.partNumber.toLowerCase().includes(prodQ) ||
          item.wdr.toLowerCase().includes(prodQ);
        return matchLoc && matchProd;
      })
      .sort(compareFefo);
  }, [liveStock, selectedLocation, productQuery]);

  const hasLocationSelected = selectedLocation !== 'ALL' || locInput.trim() !== '';

  const handleLocInputChange = (val: string) => {
    setLocInput(val);
    const upper = val.trim().toUpperCase();
    onSelectLocation(upper === '' ? 'ALL' : upper);
    setShowLocDropdown(true);
  };

  const handlePickLocation = (loc: string) => {
    onSelectLocation(loc);
    setLocInput(loc === 'ALL' ? '' : loc);
    setShowLocDropdown(false);
  };

  return (
    <section className="space-y-4 animate-pop">
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Stock</h2>
            <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              FEFO Order
            </span>
          </div>
          {hasLocationSelected && (
            <button
              type="button"
              onClick={() => onOpenAddStock(selectedLocation !== 'ALL' ? selectedLocation : '')}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add New Product</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="relative" ref={locWrapperRef}>
            <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={locInput}
              onFocus={() => setShowLocDropdown(true)}
              onChange={(e) => handleLocInputChange(e.target.value)}
              placeholder="All Locations"
              aria-label="Filter by location"
              className="w-full min-h-[40px] pl-9 pr-8 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-indigo-500 focus:outline-none text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100"
            />
            {(locInput !== '' || selectedLocation !== 'ALL') && (
              <button
                type="button"
                onClick={() => handlePickLocation('ALL')}
                aria-label="Clear location filter"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            {showLocDropdown && (
              <div className="absolute left-0 right-0 mt-1 max-h-52 overflow-y-auto bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 shadow-lg z-20 divide-y divide-slate-100 dark:divide-slate-800">
                <button
                  type="button"
                  onClick={() => handlePickLocation('ALL')}
                  className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  All Locations
                </button>
                {locMatches.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => handlePickLocation(loc)}
                    className="w-full text-left px-3.5 py-2.5 text-xs font-mono font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {loc}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={productQuery}
              onChange={(e) => setProductQuery(e.target.value)}
              placeholder="Search Description, Part No, or WDR..."
              aria-label="Search stock"
              className="w-full min-h-[40px] pl-9 pr-8 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-indigo-500 focus:outline-none text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100"
            />
            {productQuery !== '' && (
              <button
                type="button"
                onClick={() => setProductQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {filteredStock.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
            No stock items match your current filter.
          </p>
          {selectedLocation !== 'ALL' && (
            <button
              type="button"
              onClick={() => onOpenAddStock(selectedLocation)}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add New Product to {selectedLocation}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
          {filteredStock.map((item, idx) => (
            <div
              key={item.id}
              className={`p-4 flex items-center justify-between gap-4 ${
                idx === 0 ? 'bg-emerald-50/40 dark:bg-emerald-950/15' : ''
              }`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-300">
                    {item.location}
                  </span>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                    ·
                  </span>
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                    {item.partNumber}
                  </span>
                  {idx === 0 && (
                    <>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                        ·
                      </span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        FEFO #1 (Next to Pick)
                      </span>
                    </>
                  )}
                </div>
                <div className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                  {item.description}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    WDR <strong className="font-mono text-slate-800 dark:text-slate-200">{item.wdr}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Expire{' '}
                    <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {item.expireDate}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="block text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                  {item.quantity}
                </span>
                <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Qty
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. USER INBOUND                                                            */
/* -------------------------------------------------------------------------- */
interface UserInboundViewProps {
  arrivalTransit: ArrivalItem[];
  locations: string[];
  onRequestInbound: (params: {
    batch: ArrivalItem;
    editedWdr: string;
    editedExpire: string;
    qty: number;
    toLocation: string;
  }) => void;
}

export const UserInboundView: React.FC<UserInboundViewProps> = ({
  arrivalTransit,
  locations,
  onRequestInbound,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedPart, setExpandedPart] = useState<string | null>(null);
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);

  const [editWdr, setEditWdr] = useState('');
  const [editExpire, setEditExpire] = useState('');
  const [putawayQty, setPutawayQty] = useState('');
  const [toLocation, setToLocation] = useState('');
  const [showLocDrop, setShowLocDrop] = useState(false);
  const locDropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (locDropRef.current && !locDropRef.current.contains(e.target as Node)) {
        setShowLocDrop(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const totalPendingUnits = useMemo(
    () => arrivalTransit.reduce((sum, item) => sum + Number(item.quantity), 0),
    [arrivalTransit]
  );

  const groupedProducts = useMemo(() => {
    const map = new Map<
      string,
      { partNumber: string; description: string; totalQty: number; batches: ArrivalItem[] }
    >();
    arrivalTransit.forEach((item) => {
      if (!map.has(item.partNumber)) {
        map.set(item.partNumber, {
          partNumber: item.partNumber,
          description: item.description,
          totalQty: 0,
          batches: [],
        });
      }
      const group = map.get(item.partNumber)!;
      group.totalQty += Number(item.quantity);
      group.batches.push(item);
    });
    const q = searchQuery.trim().toLowerCase();
    const list = Array.from(map.values());
    if (!q) return list;
    return list.filter(
      (p) => p.description.toLowerCase().includes(q) || p.partNumber.toLowerCase().includes(q)
    );
  }, [arrivalTransit, searchQuery]);

  const activeBatch = useMemo(() => {
    if (!expandedPart) return null;
    const prod = groupedProducts.find((p) => p.partNumber === expandedPart);
    if (!prod || prod.batches.length === 0) return null;
    return prod.batches.find((b) => b.id === selectedBatchId) || prod.batches[0];
  }, [groupedProducts, expandedPart, selectedBatchId]);

  useEffect(() => {
    if (activeBatch) {
      setEditWdr(activeBatch.wdr);
      setEditExpire(activeBatch.expireDate);
      setPutawayQty(String(activeBatch.quantity));
      setToLocation('');
      setShowLocDrop(false);
    }
  }, [activeBatch?.id]);

  const locationMatches = useMemo(() => {
    const q = toLocation.trim().toUpperCase();
    return locations.filter((l) => l.toUpperCase().includes(q));
  }, [locations, toLocation]);

  const handleToggleProduct = (partNumber: string, firstBatchId?: string) => {
    if (expandedPart === partNumber) {
      setExpandedPart(null);
      setSelectedBatchId(null);
    } else {
      setExpandedPart(partNumber);
      setSelectedBatchId(firstBatchId ?? null);
    }
  };

  return (
    <section className="space-y-4 animate-pop">
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Inbound</h2>
          <span className="text-xs font-semibold font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
            {totalPendingUnits} Pending Units
          </span>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Description or Part No..."
            aria-label="Search inbound arrivals"
            className="w-full min-h-[40px] pl-10 pr-9 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-indigo-500 focus:outline-none text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100"
          />
          {searchQuery !== '' && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear inbound search"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {arrivalTransit.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm font-medium text-slate-500 dark:text-slate-400">
          No pending arrival items. Ask an Admin to upload an Arrival Report CSV.
        </div>
      ) : groupedProducts.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm font-medium text-slate-500 dark:text-slate-400">
          No matching arrival items.
        </div>
      ) : (
        <div className="space-y-2.5">
          {groupedProducts.map((prod) => {
            const isExpanded = expandedPart === prod.partNumber;
            return (
              <div
                key={prod.partNumber}
                className={`rounded-xl bg-white dark:bg-slate-900 border overflow-hidden transition-colors ${
                  isExpanded
                    ? 'border-indigo-500 dark:border-indigo-500'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleToggleProduct(prod.partNumber, prod.batches[0]?.id)}
                  className="w-full text-left p-4 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        {prod.partNumber}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                        ·
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                        {prod.batches.length} batch{prod.batches.length > 1 ? 'es' : ''}
                      </span>
                    </div>
                    <div className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                      {prod.description}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-base font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                      {prod.totalQty}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </button>

                {isExpanded && activeBatch && (
                  <div className="p-4 bg-slate-50 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 space-y-3.5 animate-pop">
                    <div className="flex flex-wrap gap-2">
                      {prod.batches.map((b) => {
                        const isSelected = b.id === activeBatch.id;
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => setSelectedBatchId(b.id)}
                            className={`px-3 py-2 rounded-lg border text-left transition-colors ${
                              isSelected
                                ? 'bg-indigo-600 border-indigo-600 text-white'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-indigo-400'
                            }`}
                          >
                            <div className="text-xs font-mono font-semibold">{b.wdr}</div>
                            <div
                              className={`text-[11px] font-mono tabular-nums ${
                                isSelected ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {b.expireDate} · Qty {b.quantity}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="bg-white dark:bg-slate-900 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            WDR
                          </label>
                          <input
                            type="text"
                            value={editWdr}
                            onChange={(e) => setEditWdr(e.target.value)}
                            className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono font-semibold uppercase text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            Expire Date
                          </label>
                          <input
                            type="date"
                            value={editExpire}
                            onChange={(e) => setEditExpire(e.target.value)}
                            className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono font-medium text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            Quantity (Max {activeBatch.quantity})
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={activeBatch.quantity}
                            value={putawayQty}
                            onChange={(e) => setPutawayQty(e.target.value)}
                            className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                          />
                        </div>

                        <div className="relative" ref={locDropRef}>
                          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            Location
                          </label>
                          <input
                            type="text"
                            autoComplete="off"
                            value={toLocation}
                            onFocus={() => setShowLocDrop(true)}
                            onChange={(e) => {
                              setToLocation(e.target.value);
                              setShowLocDrop(true);
                            }}
                            placeholder="Select Location..."
                            className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono font-semibold uppercase text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
                          />
                          {showLocDrop && locationMatches.length > 0 && (
                            <div className="absolute left-0 right-0 mt-1 max-h-36 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg z-30 divide-y divide-slate-100 dark:divide-slate-800">
                              {locationMatches.map((loc) => (
                                <button
                                  key={loc}
                                  type="button"
                                  onClick={() => {
                                    setToLocation(loc);
                                    setShowLocDrop(false);
                                  }}
                                  className="w-full text-left px-3 py-2 text-xs font-mono font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                                >
                                  {loc}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onRequestInbound({
                            batch: activeBatch,
                            editedWdr: editWdr.trim().toUpperCase(),
                            editedExpire: editExpire,
                            qty: parseInt(putawayQty, 10),
                            toLocation: toLocation.trim().toUpperCase(),
                          })
                        }
                        className="w-full min-h-[40px] py-2 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors"
                      >
                        Confirm Inbound
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. USER OUTBOUND (FEFO)                                                    */
/* -------------------------------------------------------------------------- */
interface UserOutboundViewProps {
  liveStock: LiveStockItem[];
  onRequestOutbound: (stockItem: LiveStockItem, qty: number) => void;
}

export const UserOutboundView: React.FC<UserOutboundViewProps> = ({
  liveStock,
  onRequestOutbound,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedPart, setExpandedPart] = useState<string | null>(null);
  const [selectedStockId, setSelectedStockId] = useState<string | null>(null);
  const [outQty, setOutQty] = useState('');

  const uniqueProducts = useMemo(() => {
    const map = new Map<
      string,
      { partNumber: string; description: string; totalQty: number; batches: LiveStockItem[] }
    >();
    liveStock.forEach((s) => {
      if (s.quantity <= 0) return;
      if (!map.has(s.partNumber)) {
        map.set(s.partNumber, {
          partNumber: s.partNumber,
          description: s.description,
          totalQty: 0,
          batches: [],
        });
      }
      const entry = map.get(s.partNumber)!;
      entry.totalQty += Number(s.quantity);
      entry.batches.push(s);
    });
    map.forEach((entry) => entry.batches.sort(compareFefo));

    const q = searchQuery.trim().toLowerCase();
    const list = Array.from(map.values());
    if (!q) return list;
    return list.filter(
      (p) => p.description.toLowerCase().includes(q) || p.partNumber.toLowerCase().includes(q)
    );
  }, [liveStock, searchQuery]);

  const handleToggleProduct = (partNumber: string, firstBatchId?: string) => {
    if (expandedPart === partNumber) {
      setExpandedPart(null);
      setSelectedStockId(null);
    } else {
      setExpandedPart(partNumber);
      setSelectedStockId(firstBatchId ?? null);
      setOutQty('');
    }
  };

  const handlePickBatch = (stockId: string) => {
    if (selectedStockId === stockId) {
      setSelectedStockId(null);
    } else {
      setSelectedStockId(stockId);
      setOutQty('');
    }
  };

  return (
    <section className="space-y-4 animate-pop">
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-baseline gap-2">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Outbound</h2>
          <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
            FEFO Pick Order
          </span>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Description or Part No..."
            aria-label="Search outbound stock"
            className="w-full min-h-[40px] pl-10 pr-9 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-rose-500 focus:outline-none text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100"
          />
          {searchQuery !== '' && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear outbound search"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {uniqueProducts.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm font-medium text-slate-500 dark:text-slate-400">
          No stock items available for outbound.
        </div>
      ) : (
        <div className="space-y-2.5">
          {uniqueProducts.map((prod) => {
            const isExpanded = expandedPart === prod.partNumber;
            return (
              <div
                key={prod.partNumber}
                className={`rounded-xl bg-white dark:bg-slate-900 border overflow-hidden transition-colors ${
                  isExpanded
                    ? 'border-rose-500 dark:border-rose-500'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleToggleProduct(prod.partNumber, prod.batches[0]?.id)}
                  className="w-full text-left p-4 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                        {prod.partNumber}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                        ·
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                        {prod.batches.length} batch{prod.batches.length > 1 ? 'es' : ''}
                      </span>
                    </div>
                    <div className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                      {prod.description}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {prod.totalQty}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </button>

                {isExpanded && (
                  <div className="p-4 bg-slate-50 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 space-y-2 animate-pop">
                    {prod.batches.map((item, idx) => {
                      const isPicked = selectedStockId === item.id;
                      return (
                        <div
                          key={item.id}
                          className={`rounded-lg bg-white dark:bg-slate-900 border overflow-hidden ${
                            isPicked
                              ? 'border-rose-500'
                              : idx === 0
                              ? 'border-amber-400 dark:border-amber-600'
                              : 'border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handlePickBatch(item.id)}
                            className="w-full text-left p-3 flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                                  {item.location}
                                </span>
                                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                                  ·
                                </span>
                                <span className="font-mono text-slate-600 dark:text-slate-300">
                                  {item.wdr}
                                </span>
                                {idx === 0 && (
                                  <>
                                    <span
                                      aria-hidden="true"
                                      className="text-slate-300 dark:text-slate-700"
                                    >
                                      ·
                                    </span>
                                    <span className="font-semibold text-amber-700 dark:text-amber-400">
                                      FEFO #1
                                    </span>
                                  </>
                                )}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                Expire{' '}
                                <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                                  {item.expireDate}
                                </strong>
                              </div>
                            </div>
                            <span className="text-base font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                              {item.quantity}
                            </span>
                          </button>

                          {isPicked && (
                            <div className="px-3 pb-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 animate-pop">
                              <input
                                type="number"
                                min={1}
                                max={item.quantity}
                                value={outQty}
                                onChange={(e) => setOutQty(e.target.value)}
                                placeholder={`Out Qty (Max ${item.quantity})`}
                                className="flex-1 min-h-[40px] px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 focus:border-rose-500 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  onRequestOutbound(item, parseInt(outQty || '0', 10))
                                }
                                className="min-h-[40px] px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs transition-colors whitespace-nowrap"
                              >
                                Confirm Out
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
