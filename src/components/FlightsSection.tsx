import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Calendar,
  Check,
  Clock,
  Copy,
  ExternalLink,
  MessageCircle,
  PlaneLanding,
  PlaneTakeoff,
  Search,
  Users,
  X,
} from 'lucide-react';
import {
  formatWhatsAppHref,
  getContrastingTextColor,
  type BrandingSettings,
  type CompanySettings,
} from '../lib/constants';
import {
  AIRPORTS,
  AIRPORT_BY_CODE,
  POPULAR_ROUTES,
  type AirportItem,
  type AirportRegion,
} from '../lib/airports';
import { useLanguage } from '../lib/i18n';

export type TripType = 'oneway' | 'roundtrip';

interface RecentFlightSearch {
  tripType: TripType;
  from: string;
  to: string;
  departDate: string;
  returnDate: string;
  adults: number;
  children: number;
  infants: number;
}

const RECENT_STORAGE_KEY = 'safir_recent_flights';

function getIsoDateOffset(daysFromToday: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function loadRecentSearches(): RecentFlightSearch[] {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RecentFlightSearch =>
          item &&
          typeof item === 'object' &&
          (item.tripType === 'oneway' || item.tripType === 'roundtrip') &&
          typeof item.from === 'string' &&
          typeof item.to === 'string' &&
          typeof item.departDate === 'string' &&
          Boolean(AIRPORT_BY_CODE[item.from]) &&
          Boolean(AIRPORT_BY_CODE[item.to])
      )
      .slice(0, 5);
  } catch {
    return [];
  }
}

function saveRecentSearches(items: RecentFlightSearch[]) {
  try {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(items.slice(0, 5)));
  } catch {
    // ignore storage errors
  }
}

interface AirportPickerProps {
  label: string;
  placeholder: string;
  valueCode: string;
  excludeCode?: string;
  icon: 'takeoff' | 'landing';
  onChange: (code: string) => void;
}

function AirportPicker({
  label,
  placeholder,
  valueCode,
  excludeCode,
  icon,
  onChange,
}: AirportPickerProps) {
  const { isEn, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = AIRPORT_BY_CODE[valueCode];

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return AIRPORTS.filter((a) => {
      if (excludeCode && a.code === excludeCode) return false;
      if (!q) return true;
      const haystack = [
        a.code,
        a.cityAr,
        a.cityEn,
        a.nameAr,
        a.nameEn,
        a.countryAr,
        a.countryEn,
        a.keywords ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [query, excludeCode]);

  const grouped = useMemo(() => {
    const sections: Array<{ region: AirportRegion; title: string; items: AirportItem[] }> = [
      {
        region: 'iraq',
        title: t('مطارات العراق', 'Iraq Airports'),
        items: filtered.filter((a) => a.region === 'iraq'),
      },
      {
        region: 'iran',
        title: t('مطارات إيران', 'Iran Airports'),
        items: filtered.filter((a) => a.region === 'iran'),
      },
      {
        region: 'international',
        title: t('وجهات إقليمية ودولية', 'Regional & International'),
        items: filtered.filter((a) => a.region === 'international'),
      },
    ];
    return sections.filter((s) => s.items.length > 0);
  }, [filtered, t]);

  const Icon = icon === 'takeoff' ? PlaneTakeoff : PlaneLanding;

  const displayLabel = selected
    ? `${isEn ? selected.cityEn : selected.cityAr} (${selected.code})`
    : '';

  return (
    <div ref={wrapperRef} className="relative">
      <label className="mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-300">
        {label}
      </label>
      <div className="relative">
        <Icon className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-[#082653] dark:text-sky-400" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          value={open ? query : displayLabel}
          placeholder={placeholder}
          onFocus={() => {
            setOpen(true);
            setQuery('');
          }}
          onChange={(e) => {
            setOpen(true);
            setQuery(e.target.value);
          }}
          className="w-full cursor-pointer rounded-xl border border-slate-200 bg-white py-3 ps-10 pe-9 text-sm font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400 outline-none transition focus:border-[#5479ac] focus:ring-2 focus:ring-[#082653]/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-sky-400 dark:focus:ring-sky-400/15"
        />
        {open && query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            aria-label={t('مسح', 'Clear')}
            className="absolute top-1/2 end-2.5 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : selected ? (
          <span
            dir="ltr"
            className="pointer-events-none absolute top-1/2 end-3 -translate-y-1/2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[#082653] dark:bg-slate-800 dark:text-sky-300"
          >
            {selected.code}
          </span>
        ) : null}
      </div>

      {open ? (
        <div className="absolute inset-x-0 top-full z-40 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-[#101c30]">
          {grouped.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              {t('لا يوجد مطار مطابق للبحث.', 'No matching airport found.')}
            </div>
          ) : (
            grouped.map((group) => (
              <div key={group.region}>
                <div className="sticky top-0 z-10 border-b border-slate-100 bg-slate-50 px-3 py-1.5 text-[11px] font-extrabold text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                  {group.title} ({group.items.length})
                </div>
                <div className="divide-y divide-slate-100/70 dark:divide-slate-800/60">
                  {group.items.map((airport) => {
                    const isSelected = airport.code === valueCode;
                    return (
                      <button
                        key={airport.code}
                        type="button"
                        onClick={() => {
                          onChange(airport.code);
                          setOpen(false);
                          setQuery('');
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2.5 text-start transition ${
                          isSelected
                            ? 'bg-sky-50 dark:bg-sky-950/40'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-[#082653] dark:text-white">
                            {isEn ? airport.cityEn : airport.cityAr}
                            <span className="ms-1.5 text-xs font-normal text-slate-500 dark:text-slate-400">
                              · {isEn ? airport.countryEn : airport.countryAr}
                            </span>
                          </div>
                          <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {isEn ? airport.nameEn : airport.nameAr}
                          </div>
                        </div>
                        <span
                          dir="ltr"
                          className={`shrink-0 rounded-md px-2 py-1 font-mono text-xs font-extrabold ${
                            isSelected
                              ? 'brand-primary-bg text-white'
                              : 'bg-slate-100 text-[#082653] dark:bg-slate-800 dark:text-sky-300'
                          }`}
                        >
                          {airport.code}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}

interface FlightsSectionProps {
  branding: BrandingSettings;
  companyInfo: CompanySettings;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
}

export function FlightsSection({
  branding,
  companyInfo,
  onNotify,
}: FlightsSectionProps) {
  const { isEn, t } = useLanguage();
  const today = useMemo(() => getIsoDateOffset(0), []);
  const accentBtnTextColor = getContrastingTextColor(branding.accentColor);

  const [tripType, setTripType] = useState<TripType>('roundtrip');
  const [fromCode, setFromCode] = useState('BGW');
  const [toCode, setToCode] = useState('MHD');
  const [departDate, setDepartDate] = useState(() => getIsoDateOffset(1));
  const [returnDate, setReturnDate] = useState(() => getIsoDateOffset(8));
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [infants, setInfants] = useState(0);
  const [copied, setCopied] = useState(false);
  const [recent, setRecent] = useState<RecentFlightSearch[]>(() => loadRecentSearches());
  const [showAllCodes, setShowAllCodes] = useState(false);
  const [regionFilter, setRegionFilter] = useState<'all' | AirportRegion>('iran');

  const fromAirport = AIRPORT_BY_CODE[fromCode];
  const toAirport = AIRPORT_BY_CODE[toCode];

  const handleSwap = () => {
    setFromCode(toCode);
    setToCode(fromCode);
  };

  const handleTripTypeChange = (next: TripType) => {
    setTripType(next);
    if (next === 'roundtrip' && returnDate < departDate) {
      setReturnDate(departDate);
    }
  };

  const handleDepartChange = (val: string) => {
    setDepartDate(val);
    if (returnDate && returnDate < val) {
      setReturnDate(val);
    }
  };

  const recordSearch = () => {
    if (!fromCode || !toCode || !departDate) return;
    const entry: RecentFlightSearch = {
      tripType,
      from: fromCode,
      to: toCode,
      departDate,
      returnDate: tripType === 'roundtrip' ? returnDate : '',
      adults,
      children,
      infants,
    };
    const deduped = recent.filter(
      (r) =>
        !(
          r.from === entry.from &&
          r.to === entry.to &&
          r.departDate === entry.departDate &&
          r.tripType === entry.tripType &&
          r.returnDate === entry.returnDate
        )
    );
    const updated = [entry, ...deduped].slice(0, 5);
    setRecent(updated);
    saveRecentSearches(updated);
  };

  const totalPassengers = adults + children + infants;

  const flightSummaryText = useMemo(() => {
    const fromLabel = fromAirport
      ? `${isEn ? fromAirport.cityEn : fromAirport.cityAr} (${fromAirport.code})`
      : fromCode;
    const toLabel = toAirport
      ? `${isEn ? toAirport.cityEn : toAirport.cityAr} (${toAirport.code})`
      : toCode;
    const paxParts: string[] = [];
    if (adults > 0) paxParts.push(t(`${adults} بالغ`, `${adults} Adult`));
    if (children > 0) paxParts.push(t(`${children} طفل`, `${children} Child`));
    if (infants > 0) paxParts.push(t(`${infants} رضيع`, `${infants} Infant`));

    if (isEn) {
      return [
        `Flight Inquiry — ${branding.brandTitle}`,
        `Type: ${tripType === 'oneway' ? 'One-Way' : 'Round-Trip'}`,
        `From: ${fromLabel}`,
        `To: ${toLabel}`,
        `Departure: ${departDate || 'Not selected'}`,
        tripType === 'roundtrip' ? `Return: ${returnDate || 'Not selected'}` : null,
        `Passengers: ${paxParts.join(', ')}`,
      ]
        .filter(Boolean)
        .join('\n');
    }

    return [
      `استفسار طيران — ${branding.brandTitle}`,
      `نوع الرحلة: ${tripType === 'oneway' ? 'ذهاب فقط' : 'ذهاب وعودة'}`,
      `من: ${fromLabel}`,
      `إلى: ${toLabel}`,
      `تاريخ الذهاب: ${departDate || 'غير محدد'}`,
      tripType === 'roundtrip' ? `تاريخ العودة: ${returnDate || 'غير محدد'}` : null,
      `المسافرون: ${paxParts.join(' · ')}`,
    ]
      .filter(Boolean)
      .join('\n');
  }, [adults, branding.brandTitle, children, departDate, fromAirport, fromCode, infants, isEn, returnDate, t, toAirport, toCode, tripType]);

  const lolouaSearchUrl = isEn
    ? 'https://loloua.com/en/?service=flights#home-search-box'
    : 'https://loloua.com/ar/?service=flights#home-search-box';

  const firstCompanyPhone = companyInfo.phones.find((p) => p.number.trim().length >= 3);
  const whatsappUrl = firstCompanyPhone
    ? `${formatWhatsAppHref(firstCompanyPhone.number)}?text=${encodeURIComponent(flightSummaryText)}`
    : null;

  const handleCopyDetails = async (silent = false) => {
    try {
      await navigator.clipboard.writeText(flightSummaryText);
      setCopied(true);
      if (!silent) {
        onNotify(t('تم نسخ تفاصيل الرحلة بنجاح.', 'Flight details copied.'));
      }
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      if (!silent) {
        onNotify(t('تعذّر النسخ التلقائي.', 'Auto-copy unavailable.'), 'error');
      }
    }
  };

  const handleOpenSystem = () => {
    recordSearch();
    void handleCopyDetails(true);
    onNotify(
      t(
        'تم فتح نظام الطيران (loloua.com) ونسخ تفاصيل رحلتك جاهزة.',
        'Opened loloua.com flight system and copied your route details.'
      )
    );
  };

  const directoryAirports = useMemo(() => {
    if (regionFilter === 'all') return AIRPORTS;
    return AIRPORTS.filter((a) => a.region === regionFilter);
  }, [regionFilter]);

  const iranCount = useMemo(() => AIRPORTS.filter((a) => a.region === 'iran').length, []);
  const iraqCount = useMemo(() => AIRPORTS.filter((a) => a.region === 'iraq').length, []);

  return (
    <div className="space-y-5">
      {/* Main Flight Search Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-[#101c30]">
        {/* Header Row */}
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#082653] dark:text-white">
              {t('بحث الرحلات والطيران', 'Flight Search')}
            </h2>
            <p className="mt-0.5 text-xs leading-6 text-slate-500 dark:text-slate-400">
              {t(
                `يشمل ${iraqCount} مطار عراقي و${iranCount} مطار إيراني وأهم الوجهات الدولية — متاح للجميع (المسافرين والشركات).`,
                `Includes ${iraqCount} Iraq airports, ${iranCount} Iran airports & key international hubs — open to all travelers and partners.`
              )}
            </p>
          </div>

          {/* Trip Type Toggle ABOVE fields */}
          <div
            role="tablist"
            aria-label={t('نوع الرحلة', 'Trip Type')}
            className="inline-flex w-full shrink-0 rounded-xl bg-slate-100 p-1 sm:w-auto dark:bg-slate-800"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tripType === 'oneway'}
              onClick={() => handleTripTypeChange('oneway')}
              className={`flex-1 cursor-pointer whitespace-nowrap rounded-lg px-4 py-2 text-xs font-extrabold transition sm:flex-initial sm:text-sm ${
                tripType === 'oneway'
                  ? 'brand-primary-bg text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {t('ذهاب فقط', 'One-Way')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tripType === 'roundtrip'}
              onClick={() => handleTripTypeChange('roundtrip')}
              className={`flex-1 cursor-pointer whitespace-nowrap rounded-lg px-4 py-2 text-xs font-extrabold transition sm:flex-initial sm:text-sm ${
                tripType === 'roundtrip'
                  ? 'brand-primary-bg text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {t('ذهاب وعودة', 'Round-Trip')}
            </button>
          </div>
        </div>

        {/* Popular Routes Quick Picks */}
        <div className="mb-4 flex flex-wrap items-center gap-1.5">
          <span className="me-1 text-[11px] font-bold text-slate-400">
            {t('وجهات سريعة:', 'Popular:')}
          </span>
          {POPULAR_ROUTES.map((route) => {
            const f = AIRPORT_BY_CODE[route.from];
            const dst = AIRPORT_BY_CODE[route.to];
            const active = fromCode === route.from && toCode === route.to;
            return (
              <button
                key={`${route.from}_${route.to}`}
                type="button"
                onClick={() => {
                  setFromCode(route.from);
                  setToCode(route.to);
                }}
                className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                  active
                    ? 'border-[#082653] bg-[#082653]/8 text-[#082653] dark:border-sky-400 dark:bg-sky-950/50 dark:text-sky-300'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {isEn ? `${f.cityEn} → ${dst.cityEn}` : `${f.cityAr} ← ${dst.cityAr}`}
              </button>
            );
          })}
        </div>

        {/* From / Swap / To */}
        <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <AirportPicker
            label={t('من (المطار / المدينة)', 'From (Airport / City)')}
            placeholder={t('ابحث باسم المدينة أو الكود... مثلاً: BGW', 'Search city or IATA code... e.g., BGW')}
            valueCode={fromCode}
            excludeCode={toCode}
            icon="takeoff"
            onChange={setFromCode}
          />

          <button
            type="button"
            onClick={handleSwap}
            title={t('تبديل المطارين', 'Swap airports')}
            aria-label={t('تبديل المطارين', 'Swap airports')}
            className="mx-auto flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[#082653] transition hover:bg-slate-100 md:mx-0 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-300 dark:hover:bg-slate-700"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>

          <AirportPicker
            label={t('إلى (الوجهة / المطار)', 'To (Destination / Airport)')}
            placeholder={t('ابحث باسم المدينة أو الكود... مثلاً: MHD', 'Search city or IATA code... e.g., MHD')}
            valueCode={toCode}
            excludeCode={fromCode}
            icon="landing"
            onChange={setToCode}
          />
        </div>

        {/* Dates & Passengers */}
        <div
          className={`mt-4 grid grid-cols-1 gap-3 ${
            tripType === 'roundtrip' ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-300">
              {t('تاريخ الذهاب', 'Departure Date')}
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="date"
                dir="ltr"
                min={today}
                value={departDate}
                onChange={(e) => handleDepartChange(e.target.value)}
                className="tabular-nums w-full rounded-xl border border-slate-200 bg-white py-3 ps-10 pe-3 text-sm font-bold text-slate-900 outline-none transition focus:border-[#5479ac] dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:border-sky-400"
              />
            </div>
          </div>

          {tripType === 'roundtrip' ? (
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-300">
                {t('تاريخ العودة', 'Return Date')}
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="date"
                  dir="ltr"
                  min={departDate || today}
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                  className="tabular-nums w-full rounded-xl border border-slate-200 bg-white py-3 ps-10 pe-3 text-sm font-bold text-slate-900 outline-none transition focus:border-[#5479ac] dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:border-sky-400"
                />
              </div>
            </div>
          ) : null}

          <div className={tripType === 'roundtrip' ? 'sm:col-span-2 lg:col-span-2' : 'sm:col-span-1 lg:col-span-2'}>
            <label className="mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-300">
              {t(`المسافرون (${totalPassengers})`, `Passengers (${totalPassengers})`)}
            </label>
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-1.5 dark:border-slate-700 dark:bg-slate-900/60">
              {[
                {
                  label: t('بالغ', 'Adults'),
                  val: adults,
                  min: 1,
                  max: 9,
                  set: setAdults,
                },
                {
                  label: t('طفل', 'Children'),
                  val: children,
                  min: 0,
                  max: 9,
                  set: setChildren,
                },
                {
                  label: t('رضيع', 'Infants'),
                  val: infants,
                  min: 0,
                  max: 4,
                  set: setInfants,
                },
              ].map((pax) => (
                <div
                  key={pax.label}
                  className="flex flex-col items-center justify-center rounded-lg bg-white px-2 py-1.5 dark:bg-slate-800"
                >
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    {pax.label}
                  </span>
                  <div className="mt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => pax.set(Math.max(pax.min, pax.val - 1))}
                      disabled={pax.val <= pax.min}
                      aria-label="-"
                      className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-slate-200 text-xs font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-35 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      -
                    </button>
                    <span className="tabular-nums min-w-[1.25rem] text-center text-sm font-extrabold text-[#082653] dark:text-white">
                      {pax.val}
                    </span>
                    <button
                      type="button"
                      onClick={() => pax.set(Math.min(pax.max, pax.val + 1))}
                      disabled={pax.val >= pax.max}
                      aria-label="+"
                      className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-slate-200 text-xs font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-35 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Summary & Actions */}
        <div className="mt-5 flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700/80 dark:bg-slate-900/50">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-sm font-extrabold text-[#082653] dark:text-white">
              <span dir="ltr" className="font-mono">
                {fromCode} → {toCode}
              </span>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                · {tripType === 'oneway' ? t('ذهاب فقط', 'One-Way') : t('ذهاب وعودة', 'Round-Trip')}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                · <Users className="h-3.5 w-3.5" /> {totalPassengers}
              </span>
            </div>
            <div className="tabular-nums mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {departDate}
              {tripType === 'roundtrip' && returnDate ? `  ⇄  ${returnDate}` : ''}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleCopyDetails(false)}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 sm:flex-initial dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? t('تم النسخ', 'Copied') : t('نسخ التفاصيل', 'Copy')}</span>
            </button>

            {whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={recordSearch}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-800 sm:flex-initial"
              >
                <MessageCircle className="h-4 w-4" />
                <span>{t('استفسار واتساب', 'WhatsApp')}</span>
              </a>
            ) : null}

            <a
              href={lolouaSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleOpenSystem}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition hover:opacity-90 sm:w-auto"
              style={{ backgroundColor: branding.accentColor, color: accentBtnTextColor }}
            >
              <Search className="h-4 w-4" />
              <span>{t('بحث وعرض الأسعار (Loloua)', 'Search Live Fares (Loloua)')}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <p className="mt-3 text-[11px] leading-5 text-slate-500 dark:text-slate-400">
          {t(
            'ملاحظة: يفتح زر البحث نظام الطيران الرسمي (loloua.com) مباشرة لمشاهدة الرحلات والأسعار المحدّثة لحظياً — ويتم نسخ مسارك وتواريخك تلقائياً لسهولة اللصق. فور تزويدنا بـ API الرسمي من الشركة ستظهر الأسعار داخل هذه الصفحة مباشرة.',
            'Note: The search button opens the official flight portal (loloua.com) to view live flights and fares while copying your selected route automatically. Once an official Search API key is provided, live fares will appear right inside this page.'
          )}
        </p>
      </section>

      {/* Recent Searches */}
      {recent.length > 0 ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-[#101c30]">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#082653] dark:text-white">
              <Clock className="h-4 w-4 text-slate-400" />
              <span>{t('آخر عمليات البحث', 'Recent Searches')}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setRecent([]);
                saveRecentSearches([]);
              }}
              className="cursor-pointer text-[11px] font-semibold text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              {t('مسح السجل', 'Clear')}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {recent.map((item, idx) => (
              <button
                key={`${item.from}_${item.to}_${item.departDate}_${idx}`}
                type="button"
                onClick={() => {
                  setTripType(item.tripType);
                  setFromCode(item.from);
                  setToCode(item.to);
                  setDepartDate(item.departDate);
                  if (item.returnDate) setReturnDate(item.returnDate);
                  setAdults(item.adults || 1);
                  setChildren(item.children || 0);
                  setInfants(item.infants || 0);
                }}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <span dir="ltr" className="font-mono font-extrabold text-[#082653] dark:text-sky-300">
                  {item.from} → {item.to}
                </span>
                <span className="tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                  {item.departDate}
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {/* Full Airport Codes Reference Table (collapsible) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-[#101c30]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-extrabold text-[#082653] dark:text-white">
              {t(`دليل كودات المطارات (${AIRPORTS.length})`, `Airport Codes Directory (${AIRPORTS.length})`)}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t('اضغط على أي مطار لاختياره كوجهة مباشرة.', 'Tap any airport to select it as your destination.')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAllCodes((prev) => !prev)}
            className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-[#082653] transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-300 dark:hover:bg-slate-700"
          >
            {showAllCodes ? t('إخفاء الدليل', 'Hide Directory') : t('عرض كل الكودات', 'Show All Codes')}
          </button>
        </div>

        {showAllCodes ? (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
              {[
                { id: 'iran' as const, label: t(`إيران (${iranCount})`, `Iran (${iranCount})`) },
                { id: 'iraq' as const, label: t(`العراق (${iraqCount})`, `Iraq (${iraqCount})`) },
                {
                  id: 'international' as const,
                  label: t(
                    `دولية (${AIRPORTS.length - iranCount - iraqCount})`,
                    `International (${AIRPORTS.length - iranCount - iraqCount})`
                  ),
                },
                { id: 'all' as const, label: t(`الكل (${AIRPORTS.length})`, `All (${AIRPORTS.length})`) },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRegionFilter(tab.id)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    regionFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101c30] dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {directoryAirports.map((a) => (
                <button
                  key={a.code}
                  type="button"
                  onClick={() => {
                    if (a.code !== fromCode) {
                      setToCode(a.code);
                      onNotify(
                        t(
                          `تم اختيار الوجهة: ${a.cityAr} (${a.code})`,
                          `Destination set: ${a.cityEn} (${a.code})`
                        )
                      );
                    }
                  }}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-start transition hover:border-slate-300 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900/50 dark:hover:border-slate-700 dark:hover:bg-slate-800"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-[#082653] dark:text-white">
                      {isEn ? a.cityEn : a.cityAr}
                    </div>
                    <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                      {isEn ? a.nameEn : a.nameAr}
                    </div>
                  </div>
                  <span
                    dir="ltr"
                    className="shrink-0 rounded bg-white px-2 py-0.5 font-mono text-xs font-extrabold text-[#082653] shadow-2xs dark:bg-slate-800 dark:text-sky-300"
                  >
                    {a.code}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
