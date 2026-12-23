import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Briefcase,
  Calendar,
  Check,
  ClipboardPaste,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Lock,
  LogIn,
  MessageCircle,
  Plane,
  PlaneLanding,
  PlaneTakeoff,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  formatFlightTextForAudience,
  formatIqdNumber,
  formatPriceForDisplay,
  formatWhatsAppHref,
  getContrastingTextColor,
  parseUsdAmount,
  type BrandingSettings,
  type CompanySettings,
  type CurrencyMode,
  type EffectiveRole,
  type FlightRecord,
  type FlightTripType,
} from '../lib/constants';
import {
  AIRPORTS,
  AIRPORT_BY_CODE,
  POPULAR_ROUTES,
  type AirportItem,
  type AirportRegion,
} from '../lib/airports';
import { useLanguage } from '../lib/i18n';

export type TripType = FlightTripType;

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
          className="w-full cursor-pointer rounded-xl border border-slate-200 bg-white py-3 ps-10 pe-12 text-sm font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400 outline-none transition focus:border-[#5479ac] focus:ring-2 focus:ring-[#082653]/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-sky-400 dark:focus:ring-sky-400/15"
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
  flights: FlightRecord[];
  loading: boolean;
  effectiveRole: EffectiveRole;
  isAdmin: boolean;
  hasUser: boolean;
  branding: BrandingSettings;
  companyInfo: CompanySettings;
  currencyMode: CurrencyMode;
  onChangeCurrency: (mode: CurrencyMode) => void;
  onAddFlight: (
    mode: 'single' | 'bulk',
    prefill?: {
      tripType: FlightTripType;
      fromCode: string;
      toCode: string;
      departDate: string;
      returnDate: string;
    }
  ) => void;
  onEditFlight: (flight: FlightRecord) => void;
  onDeleteFlight: (flight: FlightRecord) => void;
  onSignIn: () => void;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
}

export function FlightsSection({
  flights,
  loading,
  effectiveRole,
  isAdmin,
  hasUser,
  branding,
  companyInfo,
  currencyMode,
  onChangeCurrency,
  onAddFlight,
  onEditFlight,
  onDeleteFlight,
  onSignIn,
  onNotify,
}: FlightsSectionProps) {
  const { lang, isEn, t } = useLanguage();
  const today = useMemo(() => getIsoDateOffset(0), []);
  const accentBtnTextColor = getContrastingTextColor(branding.accentColor);
  const resultsRef = useRef<HTMLDivElement>(null);

  const [tripType, setTripType] = useState<TripType>('roundtrip');
  const [fromCode, setFromCode] = useState('BGW');
  const [toCode, setToCode] = useState('MHD');
  const [departDate, setDepartDate] = useState(() => getIsoDateOffset(1));
  const [returnDate, setReturnDate] = useState(() => getIsoDateOffset(8));
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [infants, setInfants] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [recent, setRecent] = useState<RecentFlightSearch[]>(() => loadRecentSearches());
  const [showAllCodes, setShowAllCodes] = useState(false);
  const [regionFilter, setRegionFilter] = useState<'all' | AirportRegion>('iran');
  const [resultsView, setResultsView] = useState<'route' | 'all'>('all');
  const [hasSearched, setHasSearched] = useState(false);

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
  const pricingSeats = adults + children; // infants typically priced separately

  const handleInAppSearch = () => {
    recordSearch();
    setResultsView('route');
    setHasSearched(true);
    window.setTimeout(() => {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const fmt = (raw: string, fallback = '—') =>
    formatPriceForDisplay(raw, currencyMode, companyInfo.exchangeRate, fallback, lang);

  const formatTotalPrice = (unitRaw: string, count: number) => {
    if (count <= 1 || !unitRaw) return '';
    const unit = parseUsdAmount(unitRaw);
    if (unit === null) return '';
    const total = unit * count;
    if (currencyMode === 'IQD' && companyInfo.exchangeRate > 0) {
      return `${formatIqdNumber(total * companyInfo.exchangeRate)} ${t('د.ع', 'IQD')}`;
    }
    return `$${Number.isInteger(total) ? total : total.toFixed(2)}`;
  };

  const routeSearchSummary = useMemo(() => {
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

  const firstCompanyPhone = companyInfo.phones.find((p) => p.number.trim().length >= 3);
  const generalWhatsappUrl = firstCompanyPhone
    ? `${formatWhatsAppHref(firstCompanyPhone.number)}?text=${encodeURIComponent(routeSearchSummary)}`
    : null;

  const lolouaFallbackUrl = isEn
    ? 'https://loloua.com/en/?service=flights#home-search-box'
    : 'https://loloua.com/ar/?service=flights#home-search-box';

  const audience: 'admin' | 'company' | 'traveler' | 'public' =
    effectiveRole === 'admin'
      ? 'admin'
      : effectiveRole === 'company'
      ? 'company'
      : effectiveRole === 'traveler'
      ? 'traveler'
      : 'public';

  // In-app flight matching
  const { exactMatches, otherDateMatches } = useMemo(() => {
    const sortByDate = (list: FlightRecord[]) =>
      [...list].sort((a, b) => {
        const da = `${a.departDate || '9999-99-99'} ${a.departTime || '99:99'}`;
        const db = `${b.departDate || '9999-99-99'} ${b.departTime || '99:99'}`;
        return da.localeCompare(db);
      });

    if (resultsView === 'all') {
      return { exactMatches: sortByDate(flights), otherDateMatches: [] as FlightRecord[] };
    }

    const sameRoute = flights.filter(
      (f) => f.fromCode === fromCode && f.toCode === toCode
    );
    const exact = sameRoute.filter(
      (f) => f.tripType === tripType && (!departDate || !f.departDate || f.departDate === departDate)
    );
    const exactIds = new Set(exact.map((f) => f.id));
    const nearby = sameRoute.filter((f) => !exactIds.has(f.id));
    return {
      exactMatches: sortByDate(exact),
      otherDateMatches: sortByDate(nearby),
    };
  }, [departDate, flights, fromCode, resultsView, toCode, tripType]);

  const handleCopyText = async (key: string, text: string, successMsg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify(successMsg);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      onNotify(t('تعذّر النسخ التلقائي.', 'Auto-copy unavailable.'), 'error');
    }
  };

  const directoryAirports = useMemo(() => {
    if (regionFilter === 'all') return AIRPORTS;
    return AIRPORTS.filter((a) => a.region === regionFilter);
  }, [regionFilter]);

  const iranCount = useMemo(() => AIRPORTS.filter((a) => a.region === 'iran').length, []);
  const iraqCount = useMemo(() => AIRPORTS.filter((a) => a.region === 'iraq').length, []);

  const renderFlightCard = (flight: FlightRecord) => {
    const fAirport = AIRPORT_BY_CODE[flight.fromCode];
    const tAirport = AIRPORT_BY_CODE[flight.toCode];
    const shareText = formatFlightTextForAudience(flight, audience, {
      currency: currencyMode,
      exchangeRate: companyInfo.exchangeRate,
      lang,
      passengers: pricingSeats,
      brandTitle: branding.brandTitle,
    });
    const whatsappHref = firstCompanyPhone
      ? `${formatWhatsAppHref(firstCompanyPhone.number)}?text=${encodeURIComponent(shareText)}`
      : null;
    const isCopied = copiedKey === flight.id;

    return (
      <article
        key={flight.id}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-slate-300 sm:p-5 dark:border-slate-800 dark:bg-[#101c30] dark:hover:border-slate-700"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Left: Airline + Timeline */}
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#082653] dark:bg-slate-800 dark:text-sky-300">
                  <Plane className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-sm font-extrabold text-[#082653] dark:text-white">
                    {flight.airline}
                    {flight.flightNumber ? (
                      <span dir="ltr" className="ms-2 font-mono text-xs font-bold text-slate-500 dark:text-slate-400">
                        {flight.flightNumber}
                      </span>
                    ) : null}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {flight.tripType === 'oneway' ? t('ذهاب فقط', 'One-Way') : t('ذهاب وعودة', 'Round-Trip')}
                    {flight.cabinClass ? ` · ${flight.cabinClass}` : ''}
                    {flight.stops ? ` · ${flight.stops}` : ''}
                  </div>
                </div>
              </div>

              {isAdmin ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onEditFlight(flight)}
                    aria-label={t('تعديل', 'Edit')}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100 hover:text-[#082653] dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteFlight(flight)}
                    aria-label={t('حذف', 'Delete')}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-rose-200 text-rose-600 transition hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : null}
            </div>

            {/* Route Timeline */}
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 rounded-xl bg-slate-50 px-3.5 py-3 dark:bg-slate-900/60">
              <div className="min-w-0">
                <div dir="ltr" className="tabular-nums text-lg font-extrabold text-[#082653] dark:text-white">
                  {flight.departTime || flight.fromCode}
                </div>
                <div className="truncate text-xs font-bold text-slate-700 dark:text-slate-200">
                  {fAirport ? (isEn ? fAirport.cityEn : fAirport.cityAr) : flight.fromCode}
                  <span dir="ltr" className="ms-1 font-mono text-[11px] text-slate-400">
                    ({flight.fromCode})
                  </span>
                </div>
                {flight.departDate ? (
                  <div dir="ltr" className="tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                    {flight.departDate}
                  </div>
                ) : null}
              </div>

              <div className="flex flex-col items-center gap-0.5 px-2 text-slate-400">
                <Plane className="h-4 w-4 text-[#082653] dark:text-sky-400" />
                <div className="h-px w-12 bg-slate-300 sm:w-20 dark:bg-slate-700" />
                <span className="text-[10px] font-semibold">
                  {flight.stops || t('مباشر', 'Direct')}
                </span>
              </div>

              <div className="min-w-0 text-end">
                <div dir="ltr" className="tabular-nums text-lg font-extrabold text-[#082653] dark:text-white">
                  {flight.arrivalTime || flight.toCode}
                </div>
                <div className="truncate text-xs font-bold text-slate-700 dark:text-slate-200">
                  {tAirport ? (isEn ? tAirport.cityEn : tAirport.cityAr) : flight.toCode}
                  <span dir="ltr" className="ms-1 font-mono text-[11px] text-slate-400">
                    ({flight.toCode})
                  </span>
                </div>
                {flight.tripType === 'roundtrip' && flight.returnDate ? (
                  <div className="tabular-nums text-[11px] font-semibold text-sky-700 dark:text-sky-400">
                    {t('عودة:', 'Return:')} <span dir="ltr">{flight.returnDate}{flight.returnTime ? ` ${flight.returnTime}` : ''}</span>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Meta Info Row */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {flight.baggage ? (
                <span className="inline-flex items-center gap-1">
                  <Briefcase className="h-3.5 w-3.5" />
                  {flight.baggage}
                </span>
              ) : null}
              {flight.seatsLeft ? (
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                  <Users className="h-3.5 w-3.5" />
                  {t(`مقاعد متبقية: ${flight.seatsLeft}`, `Seats left: ${flight.seatsLeft}`)}
                </span>
              ) : null}
              {flight.notes ? <span className="text-slate-600 dark:text-slate-300">{flight.notes}</span> : null}
            </div>
          </div>

          {/* Right: Role-Isolated Pricing + Actions */}
          <div className="flex shrink-0 flex-col justify-between gap-3 border-t border-slate-100 pt-3 lg:w-64 lg:border-t-0 lg:border-s lg:pt-0 lg:ps-5 dark:border-slate-800">
            {effectiveRole === 'admin' ? (
              <div className="grid grid-cols-3 gap-1.5 text-center lg:grid-cols-1 lg:text-start">
                <div className="rounded-lg bg-rose-50 px-2.5 py-1.5 dark:bg-rose-950/30">
                  <div className="text-[10px] font-bold text-rose-700 dark:text-rose-400">
                    {t('التكلفة', 'Cost')}
                  </div>
                  <div className="tabular-nums text-xs font-extrabold text-rose-900 dark:text-rose-200">
                    {fmt(flight.adminCost).primary}
                  </div>
                  {fmt(flight.adminCost).secondary ? (
                    <div className="tabular-nums text-[10px] font-semibold text-rose-700/80 dark:text-rose-300/80">
                      {fmt(flight.adminCost).secondary}
                    </div>
                  ) : null}
                </div>
                <div className="rounded-lg bg-sky-50 px-2.5 py-1.5 dark:bg-sky-950/30">
                  <div className="text-[10px] font-bold text-sky-700 dark:text-sky-400">
                    {t('سعر الشركات', 'Company')}
                  </div>
                  <div className="tabular-nums text-xs font-extrabold text-sky-900 dark:text-sky-200">
                    {fmt(flight.companyPrice).primary}
                  </div>
                  {fmt(flight.companyPrice).secondary ? (
                    <div className="tabular-nums text-[10px] font-semibold text-sky-700/80 dark:text-sky-300/80">
                      {fmt(flight.companyPrice).secondary}
                    </div>
                  ) : null}
                </div>
                <div className="rounded-lg bg-emerald-50 px-2.5 py-1.5 dark:bg-emerald-950/30">
                  <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                    {t('سعر المسافر', 'Traveler')}
                  </div>
                  <div className="tabular-nums text-xs font-extrabold text-emerald-900 dark:text-emerald-200">
                    {fmt(flight.travelerPrice).primary}
                  </div>
                  {fmt(flight.travelerPrice).secondary ? (
                    <div className="tabular-nums text-[10px] font-semibold text-emerald-700/80 dark:text-emerald-300/80">
                      {fmt(flight.travelerPrice).secondary}
                    </div>
                  ) : null}
                </div>
              </div>
            ) : effectiveRole === 'company' ? (
              <div className="rounded-xl bg-sky-50 px-3 py-2.5 dark:bg-sky-950/40">
                <div className="text-[11px] font-bold text-sky-700 dark:text-sky-400">
                  {t('سعر الشركات (للشخص)', 'Partner Price (per pax)')}
                </div>
                <div className="tabular-nums text-xl font-extrabold text-[#082653] dark:text-white">
                  {fmt(flight.companyPrice).primary}
                </div>
                {fmt(flight.companyPrice).secondary ? (
                  <div className="tabular-nums text-[11px] font-semibold text-sky-700/85 dark:text-sky-300/85">
                    {fmt(flight.companyPrice).secondary}
                  </div>
                ) : null}
                {pricingSeats > 1 && formatTotalPrice(flight.companyPrice, pricingSeats) ? (
                  <div className="tabular-nums mt-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {t(`الإجمالي (${pricingSeats}):`, `Total (${pricingSeats}):`)} {formatTotalPrice(flight.companyPrice, pricingSeats)}
                  </div>
                ) : null}
              </div>
            ) : effectiveRole === 'traveler' ? (
              <div className="rounded-xl bg-emerald-50 px-3 py-2.5 dark:bg-emerald-950/40">
                <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                  {t('السعر (للشخص)', 'Price (per pax)')}
                </div>
                <div className="tabular-nums text-xl font-extrabold text-[#082653] dark:text-white">
                  {fmt(flight.travelerPrice).primary}
                </div>
                {fmt(flight.travelerPrice).secondary ? (
                  <div className="tabular-nums text-[11px] font-semibold text-emerald-700/85 dark:text-emerald-300/85">
                    {fmt(flight.travelerPrice).secondary}
                  </div>
                ) : null}
                {pricingSeats > 1 && formatTotalPrice(flight.travelerPrice, pricingSeats) ? (
                  <div className="tabular-nums mt-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {t(`الإجمالي (${pricingSeats}):`, `Total (${pricingSeats}):`)} {formatTotalPrice(flight.travelerPrice, pricingSeats)}
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-center dark:border-slate-700 dark:bg-slate-900/60">
                <div className="mb-1 flex items-center justify-center gap-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  <Lock className="h-3.5 w-3.5" />
                  <span>{hasUser ? t('الحساب قيد المراجعة', 'Account pending') : t('سجّل الدخول لعرض السعر', 'Sign in to view price')}</span>
                </div>
                {!hasUser ? (
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="brand-primary-bg mt-1 inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-bold text-white transition hover:opacity-90"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>{t('دخول Google', 'Google Sign-In')}</span>
                  </button>
                ) : null}
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  handleCopyText(
                    flight.id,
                    shareText,
                    t('تم نسخ تفاصيل الرحلة.', 'Flight details copied.')
                  )
                }
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {isCopied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{isCopied ? t('نُسخ', 'Copied') : t('نسخ', 'Copy')}</span>
              </button>
              {whatsappHref ? (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-800"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>{t('حجز واتساب', 'Book')}</span>
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </article>
    );
  };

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
                `ابحث مباشرة داخل التطبيق — يشمل ${iraqCount} مطار عراقي و${iranCount} مطار إيراني وأهم الوجهات الدولية.`,
                `Search directly inside the app — ${iraqCount} Iraq airports, ${iranCount} Iran airports & key international hubs.`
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
                  setResultsView('route');
                  setHasSearched(true);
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
            onChange={(code) => {
              setFromCode(code);
              if (hasSearched) setResultsView('route');
            }}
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
            onChange={(code) => {
              setToCode(code);
              if (hasSearched) setResultsView('route');
            }}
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
                { label: t('بالغ', 'Adults'), val: adults, min: 1, max: 9, set: setAdults },
                { label: t('طفل', 'Children'), val: children, min: 0, max: 9, set: setChildren },
                { label: t('رضيع', 'Infants'), val: infants, min: 0, max: 4, set: setInfants },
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

        {/* Summary & IN-APP Search Button */}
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
              onClick={() =>
                handleCopyText(
                  'route_summary',
                  routeSearchSummary,
                  t('تم نسخ تفاصيل البحث بنجاح.', 'Search details copied.')
                )
              }
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 sm:flex-initial dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {copiedKey === 'route_summary' ? (
                <Check className="h-4 w-4 text-emerald-600" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span>{copiedKey === 'route_summary' ? t('نُسخ', 'Copied') : t('نسخ', 'Copy')}</span>
            </button>

            {generalWhatsappUrl ? (
              <a
                href={generalWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={recordSearch}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-800 sm:flex-initial"
              >
                <MessageCircle className="h-4 w-4" />
                <span>{t('واتساب', 'WhatsApp')}</span>
              </a>
            ) : null}

            <button
              type="button"
              onClick={handleInAppSearch}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-extrabold transition hover:opacity-90 sm:w-auto"
              style={{ backgroundColor: branding.accentColor, color: accentBtnTextColor }}
            >
              <Search className="h-4 w-4" />
              <span>{t('بحث عن الرحلات', 'Search Flights')}</span>
            </button>
          </div>
        </div>
      </section>

      {/* IN-APP FLIGHT RESULTS */}
      <section ref={resultsRef} className="space-y-3">
        {/* Results Toolbar */}
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-[#101c30]">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setResultsView('all')}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  resultsView === 'all'
                    ? 'bg-white text-[#082653] shadow-xs dark:bg-[#101c30] dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t(`كل الرحلات (${flights.length})`, `All Flights (${flights.length})`)}
              </button>
              <button
                type="button"
                onClick={() => setResultsView('route')}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  resultsView === 'route'
                    ? 'bg-white text-[#082653] shadow-xs dark:bg-[#101c30] dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <span dir="ltr" className="font-mono">
                  {fromCode} → {toCode}
                </span>
              </button>
            </div>

            {companyInfo.exchangeRate > 0 ? (
              <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-900/60">
                <button
                  type="button"
                  onClick={() => onChangeCurrency('USD')}
                  className={`cursor-pointer rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                    currencyMode === 'USD'
                      ? 'brand-primary-bg text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  USD
                </button>
                <button
                  type="button"
                  onClick={() => onChangeCurrency('IQD')}
                  className={`cursor-pointer rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                    currencyMode === 'IQD'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  IQD
                </button>
              </div>
            ) : null}
          </div>

          {isAdmin ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onAddFlight('bulk', { tripType, fromCode, toCode, departDate, returnDate })
                }
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-[#082653] transition hover:bg-slate-100 sm:flex-initial dark:border-slate-700 dark:bg-slate-800 dark:text-sky-300 dark:hover:bg-slate-700"
              >
                <ClipboardPaste className="h-3.5 w-3.5" />
                <span>{t('استيراد سريع', 'Bulk Import')}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onAddFlight('single', { tripType, fromCode, toCode, departDate, returnDate })
                }
                className="brand-primary-bg inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition hover:opacity-90 sm:flex-initial"
              >
                <Plus className="h-4 w-4" />
                <span>{t('إضافة رحلة', 'Add Flight')}</span>
              </button>
            </div>
          ) : null}
        </div>

        {/* Results Content */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-36 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800/70"
              />
            ))}
          </div>
        ) : exactMatches.length > 0 ? (
          <div className="space-y-3">
            {exactMatches.map(renderFlightCard)}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center dark:border-slate-700 dark:bg-[#101c30]">
            <div
              className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl text-white"
              style={{ backgroundColor: branding.primaryColor }}
            >
              <Plane className="h-6 w-6" />
            </div>
            <h3 className="font-display text-base font-extrabold text-[#082653] dark:text-white">
              {resultsView === 'route'
                ? t(
                    `لا توجد رحلات مضافة حالياً لمسار ${fromCode} → ${toCode} بتاريخ ${departDate || 'المحدد'}`,
                    `No flights added yet for ${fromCode} → ${toCode} on ${departDate || 'selected date'}`
                  )
                : t('لا توجد رحلات مضافة في جدول البرنامج بعد.', 'No flights added to the app schedule yet.')}
            </h3>
            <p className="mx-auto mt-1.5 max-w-lg text-xs leading-6 text-slate-500 dark:text-slate-400">
              {isAdmin
                ? t(
                    'بدون API: أضف رحلاتك اليومية يدوياً أو الصق جدول Excel/Loloua دفعة واحدة لتظهر فوراً داخل البحث لكل المسافرين والشركات.',
                    'No API needed: add daily flights manually or paste rows from Excel/sheets to show them instantly in search for everyone.'
                  )
                : t(
                    'يمكنك الاستفسار فوراً عبر الواتساب للحصول على أفضل سعر متاح لهذه الرحلة، أو متابعة السستم الخارجي.',
                    'Send a WhatsApp inquiry for the latest live fare on this route, or check the external portal.'
                  )}
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {isAdmin ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      onAddFlight('single', { tripType, fromCode, toCode, departDate, returnDate })
                    }
                    className="brand-primary-bg inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white transition hover:opacity-90"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{t('إضافة رحلة لهذا المسار', 'Add flight for this route')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onAddFlight('bulk', { tripType, fromCode, toCode, departDate, returnDate })
                    }
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-[#082653] transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-300"
                  >
                    <ClipboardPaste className="h-4 w-4" />
                    <span>{t('استيراد سريع من جدول', 'Bulk Paste Import')}</span>
                  </button>
                </>
              ) : null}

              {generalWhatsappUrl ? (
                <a
                  href={generalWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-800"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>{t('طلب السعر عبر واتساب', 'Request Fare on WhatsApp')}</span>
                </a>
              ) : null}

              <a
                href={lolouaFallbackUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{t('فتح loloua.com (خارجي)', 'Open loloua.com (external)')}</span>
              </a>
            </div>
          </div>
        )}

        {/* Other dates on same route */}
        {resultsView === 'route' && otherDateMatches.length > 0 ? (
          <div className="space-y-2.5 pt-2">
            <h3 className="px-1 text-xs font-extrabold text-slate-600 dark:text-slate-300">
              {t(
                `رحلات أخرى متوفرة على نفس المسار (${fromCode} → ${toCode}):`,
                `Other available flights on ${fromCode} → ${toCode}:`
              )}
            </h3>
            <div className="space-y-3">
              {otherDateMatches.map(renderFlightCard)}
            </div>
          </div>
        ) : null}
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
                  setResultsView('route');
                  setHasSearched(true);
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
                      setResultsView('route');
                      setHasSearched(true);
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
