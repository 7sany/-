import { Fragment, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  Hotel,
  LayoutGrid,
  Lock,
  LogIn,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Table2,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  buildGoogleSearchHotelUrl,
  formatGroupTextForAudience,
  formatIqdNumber,
  formatPriceForDisplay,
  getContrastingTextColor,
  isSafeHttpUrl,
  type BrandingSettings,
  type CompanySettings,
  type CurrencyMode,
  type EffectiveRole,
  type GroupRecord,
} from '../lib/constants';
import { useLanguage } from '../lib/i18n';

interface GroupsSectionProps {
  groups: GroupRecord[];
  loading: boolean;
  effectiveRole: EffectiveRole;
  isAdmin: boolean;
  hasUser: boolean;
  branding: BrandingSettings;
  companyInfo: CompanySettings;
  currencyMode: CurrencyMode;
  onChangeCurrency: (mode: CurrencyMode) => void;
  onAddGroup: () => void;
  onOpenImport?: () => void;
  onEditGroup: (group: GroupRecord) => void;
  onDeleteGroup: (group: GroupRecord) => void;
  onSignIn: () => void;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
}

interface ParsedDurationRow {
  duration: string;
  price: string;
  single: string;
}

function parseGroupExtraDetails(extraTours: string): {
  headerLines: string[];
  durationRows: ParsedDurationRow[];
  otherLines: string[];
} {
  const lines = extraTours
    ? extraTours
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
    : [];

  const headerLines: string[] = [];
  const durationRows: ParsedDurationRow[] = [];
  const otherLines: string[] = [];

  for (const line of lines) {
    // Match structured Excel-imported rows: "• 4 ايام 3 ليالي ...: 550,000 د.ع (سنكل +100,000 د.ع)"
    if (line.startsWith('•') && line.includes(':')) {
      const body = line.replace(/^•\s*/, '');
      const colonIdx = body.indexOf(':');
      const duration = body.slice(0, colonIdx).trim();
      const rest = body.slice(colonIdx + 1).trim();
      const singleMatch = rest.match(/\(سنكل\s*([^)]+)\)/);
      const price = rest.replace(/\(سنكل\s*[^)]+\)/, '').trim();
      const single = singleMatch ? singleMatch[1].trim() : '';
      durationRows.push({ duration, price, single });
      continue;
    }
    if (line.startsWith('خيارات المدد والأسعار')) {
      continue;
    }
    if (line.includes('طيران') || line.includes('تواريخ السفر')) {
      headerLines.push(line);
      continue;
    }
    otherLines.push(line);
  }

  return { headerLines, durationRows, otherLines };
}

export function GroupsSection({
  groups,
  loading,
  effectiveRole,
  isAdmin,
  hasUser,
  branding,
  companyInfo,
  currencyMode,
  onChangeCurrency,
  onAddGroup,
  onOpenImport,
  onEditGroup,
  onDeleteGroup,
  onSignIn,
  onNotify,
}: GroupsSectionProps) {
  const { lang, t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [destinationTab, setDestinationTab] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const accentTextColor = getContrastingTextColor(branding.accentColor);

  const destinationTabs = useMemo(() => {
    const counts = new Map<string, number>();
    for (const g of groups) {
      const dest = (g.destination || '').trim();
      if (!dest) continue;
      counts.set(dest, (counts.get(dest) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ar'));
  }, [groups]);

  const activeDestTab =
    destinationTab !== 'ALL' && destinationTabs.some((d) => d.name === destinationTab)
      ? destinationTab
      : 'ALL';

  const filteredGroups = useMemo(() => {
    const base =
      activeDestTab === 'ALL'
        ? groups
        : groups.filter((g) => (g.destination || '').trim() === activeDestTab);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter((g) =>
      [g.title, g.destination, g.days, g.hotelName, g.extraTours, g.notes]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [activeDestTab, groups, searchQuery]);

  const fmt = (raw: string, fallback = '—') =>
    formatPriceForDisplay(raw, currencyMode, companyInfo.exchangeRate, fallback, lang);

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const handleCopy = async (
    group: GroupRecord,
    audience: 'admin' | 'company' | 'traveler' | 'public',
    suffix: string
  ) => {
    const text = formatGroupTextForAudience(group, audience, {
      currency: currencyMode,
      exchangeRate: companyInfo.exchangeRate,
      lang,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(`${group.id}_${suffix}`);
      onNotify(
        audience === 'company'
          ? t(
              'تم نسخ تفاصيل الكروب (تسديد ومبيع وسعر السنكل).',
              'Copied group details (Settlement, Selling, Single Price).'
            )
          : audience === 'traveler'
          ? t('تم نسخ تفاصيل الكروب للمسافر.', 'Copied traveler group details.')
          : t('تم نسخ تفاصيل الكروب بنجاح.', 'Group details copied.')
      );
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      onNotify(t('تعذّر النسخ التلقائي.', 'Could not copy automatically.'), 'error');
    }
  };

  const renderExpandedDetails = (group: GroupRecord) => {
    const hotelSearchUrl = group.hotelName
      ? buildGoogleSearchHotelUrl(group.hotelName, group.destination)
      : '';
    const hasMapUrl = isSafeHttpUrl(group.hotelLocationUrl);
    const { headerLines, durationRows, otherLines } = parseGroupExtraDetails(group.extraTours);

    return (
      <div className="space-y-4">
        {/* Flight & Dates Summary */}
        {headerLines.length > 0 ? (
          <div className="rounded-xl border border-sky-200/80 bg-sky-50/70 px-3.5 py-2.5 text-xs font-semibold leading-6 text-[#082653] dark:border-sky-900/60 dark:bg-sky-950/35 dark:text-sky-200">
            {headerLines.map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </div>
        ) : null}

        {/* Extra pricing strip for Admin/Company/Traveler on compact cards */}
        {effectiveRole === 'admin' && (group.traveler || group.travelerSingle || group.adminCost) ? (
          <div className="flex flex-wrap gap-x-5 gap-y-1 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300">
            {group.traveler ? (
              <span className="tabular-nums">
                {t('سعر المسافر:', 'Traveler:')}{' '}
                <strong className="text-emerald-700 dark:text-emerald-400">
                  {fmt(group.traveler).primary}
                </strong>
              </span>
            ) : null}
            {group.travelerSingle ? (
              <span className="tabular-nums">
                {t('سنكل المسافر:', 'Traveler Single:')}{' '}
                <strong>{fmt(group.travelerSingle).primary}</strong>
              </span>
            ) : null}
            {group.adminCost ? (
              <span className="tabular-nums">
                {t('التكلفة الخاصة:', 'Private Cost:')}{' '}
                <strong className="text-rose-700 dark:text-rose-400">
                  {fmt(group.adminCost).primary}
                </strong>
              </span>
            ) : null}
          </div>
        ) : null}

        {/* Structured Excel-Style Durations & Prices Table */}
        {durationRows.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-[#101c30]">
            <table className="w-full min-w-[360px] text-start text-xs">
              <thead className="bg-slate-100 text-[11px] font-extrabold text-[#082653] dark:bg-slate-800 dark:text-sky-300">
                <tr>
                  <th className="px-3 py-2 text-start">{t('المدة والأيام', 'Duration & Days')}</th>
                  <th className="px-3 py-2 text-start">{t('سعر البيع', 'Price')}</th>
                  <th className="px-3 py-2 text-start">{t('فرق السنكل', 'Single Supp.')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {durationRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2 font-semibold text-slate-700 dark:text-slate-200">
                      {row.duration}
                    </td>
                    <td dir="ltr" className="tabular-nums px-3 py-2 font-extrabold text-emerald-700 dark:text-emerald-400">
                      {row.price}
                    </td>
                    <td dir="ltr" className="tabular-nums px-3 py-2 font-bold text-amber-800 dark:text-amber-300">
                      {row.single || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {/* Child / Infant / Other extra lines */}
        {otherLines.length > 0 ? (
          <div>
            <div className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-[#082653] dark:text-sky-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{t('تفاصيل إضافية', 'Additional Details')}</span>
            </div>
            <ul className="space-y-1 text-xs leading-6 text-slate-700 dark:text-slate-200">
              {otherLines.map((line, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {/* Hotel Notes */}
        {group.notes ? (
          <div className="rounded-xl border border-slate-200/70 bg-white px-3.5 py-2.5 text-xs leading-6 text-slate-600 whitespace-pre-line dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-300">
            {group.notes}
          </div>
        ) : null}

        {/* Hotel Search / Map Links & Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-3 dark:border-slate-700/70">
          <div className="flex flex-wrap items-center gap-2">
            {group.hotelName ? (
              <a
                href={hotelSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={t('اضغط للبحث عن الفندق في Google', 'Click to search this hotel on Google')}
                className="inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs font-bold text-[#082653] transition hover:bg-blue-100 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300"
              >
                <Hotel className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{group.hotelName}</span>
                <Search className="h-3 w-3 shrink-0 opacity-70" />
              </a>
            ) : null}
            {hasMapUrl ? (
              <a
                href={group.hotelLocationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>{t('موقع الفندق', 'Hotel Location')}</span>
                <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
              </a>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {effectiveRole === 'admin' ? (
              <>
                <button
                  type="button"
                  onClick={() => handleCopy(group, 'company', 'co')}
                  className="brand-primary-bg inline-flex cursor-pointer items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold text-white transition hover:opacity-90"
                >
                  {copiedKey === `${group.id}_co` ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Building2 className="h-3.5 w-3.5" />
                  )}
                  <span>{t('نسخ (تسديد ومبيع)', 'Copy B2B')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(group, 'traveler', 'tr')}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold transition hover:opacity-90"
                  style={{ backgroundColor: branding.accentColor, color: accentTextColor }}
                >
                  {copiedKey === `${group.id}_tr` ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <UserCheck className="h-3.5 w-3.5" />
                  )}
                  <span>{t('نسخ للمسافر', 'Copy Traveler')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(group, 'admin', 'adm')}
                  className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  title={t('نسخ الكل مع التكلفة الخاصة', 'Copy all with private cost')}
                >
                  {copiedKey === `${group.id}_adm` ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => onEditGroup(group)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>{t('تعديل', 'Edit')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteGroup(group)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-red-200 bg-white px-2.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:bg-slate-800 dark:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t('حذف', 'Delete')}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    group,
                    effectiveRole === 'company'
                      ? 'company'
                      : effectiveRole === 'traveler'
                      ? 'traveler'
                      : 'public',
                    'self'
                  )
                }
                className="brand-primary-bg inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90"
              >
                {copiedKey === `${group.id}_self` ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === `${group.id}_self` ? t('تم النسخ', 'Copied') : t('نسخ تفاصيل الكروب', 'Copy Details')}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <section className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t(
              'ابحث عن كروب أو وجهة أو اسم فندق... مثال: اسطنبول، بيروت، دبي',
              'Search group, destination, or hotel... e.g. Istanbul, Beirut, Dubai'
            )}
            aria-label={t('البحث عن كروب سياحي', 'Search tour groups')}
            className="w-full rounded-xl border border-slate-200 bg-white py-3 ps-10 pe-4 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#5479ac] focus:ring-2 focus:ring-[#082653]/10 dark:border-slate-700 dark:bg-[#101c30] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400 dark:focus:ring-sky-400/15"
          />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isAdmin ? (
            <>
              {onOpenImport ? (
                <button
                  type="button"
                  onClick={onOpenImport}
                  className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-[#082653] transition hover:bg-slate-50 sm:flex-initial dark:border-slate-700 dark:bg-[#101c30] dark:text-sky-300 dark:hover:bg-slate-800"
                >
                  <FileSpreadsheet className="h-4 w-4 shrink-0" />
                  <span>{t('استيراد إكسل', 'Import Excel')}</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={onAddGroup}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 py-3 text-sm font-bold transition hover:opacity-90 sm:flex-initial"
                style={{ backgroundColor: branding.accentColor, color: accentTextColor }}
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span>{t('إضافة كروب', 'Add Group')}</span>
              </button>
            </>
          ) : !hasUser ? (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 py-3 text-sm font-bold transition hover:opacity-90 sm:flex-initial"
              style={{ backgroundColor: branding.accentColor, color: accentTextColor }}
            >
              <LogIn className="h-4 w-4 shrink-0" />
              <span>{t('سجّل لعرض الأسعار', 'Sign in for prices')}</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Status, View Mode Switcher & Currency Toggle */}
      <div className="flex flex-col items-start gap-2 text-xs text-slate-500 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-2">
          <span className="tabular-nums font-medium">
            {loading
              ? t('جاري تحميل الكروبات...', 'Loading groups...')
              : t(
                  `${filteredGroups.length} كروب — اضغط على أي صف لعرض كل التفاصيل والمدد`,
                  `${filteredGroups.length} groups — tap any row to expand details`
                )}
          </span>
          {searchQuery.trim() && !loading ? (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="cursor-pointer font-semibold text-slate-700 underline-offset-4 hover:underline dark:text-slate-200"
              >
                {t('مسح البحث', 'Clear search')}
              </button>
            </>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Table / Cards Switcher */}
          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-[#101c30]">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                viewMode === 'table'
                  ? 'brand-primary-bg text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>{t('جدول', 'Table')}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                viewMode === 'cards'
                  ? 'brand-primary-bg text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>{t('بطاقات', 'Cards')}</span>
            </button>
          </div>

          {companyInfo.exchangeRate > 0 ? (
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-[#101c30]">
              <ArrowLeftRight className="ms-1.5 h-3.5 w-3.5 text-slate-400" />
              <button
                type="button"
                onClick={() => onChangeCurrency('USD')}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  currencyMode === 'USD'
                    ? 'brand-primary-bg text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {t('دولار ($)', 'USD ($)')}
              </button>
              <button
                type="button"
                onClick={() => onChangeCurrency('IQD')}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  currencyMode === 'IQD'
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {t('عراقي (د.ع)', 'IQD')}
              </button>
              <span className="tabular-nums hidden px-2 text-[11px] text-slate-400 sm:inline dark:text-slate-500">
                $100 = {formatIqdNumber(companyInfo.exchangeRate * 100)}
              </span>
            </div>
          ) : null}
        </div>
      </div>

      {/* Country / Destination Tabs */}
      {destinationTabs.length > 0 ? (
        <div
          role="tablist"
          aria-label={t('الدول والوجهات', 'Countries & Destinations')}
          className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs dark:border-slate-800 dark:bg-[#101c30]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeDestTab === 'ALL'}
            onClick={() => {
              setDestinationTab('ALL');
              setExpandedId(null);
            }}
            className={`cursor-pointer whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
              activeDestTab === 'ALL'
                ? 'brand-primary-bg text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {t(`الكل (${groups.length})`, `All (${groups.length})`)}
          </button>
          {destinationTabs.map((d) => (
            <button
              key={d.name}
              type="button"
              role="tab"
              aria-selected={activeDestTab === d.name}
              onClick={() => {
                setDestinationTab(d.name);
                setExpandedId(null);
              }}
              className={`cursor-pointer whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                activeDestTab === d.name
                  ? 'brand-primary-bg text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {d.name} ({d.count})
            </button>
          ))}
        </div>
      ) : null}

      {/* Content */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-14 animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
          ))}
        </div>
      ) : filteredGroups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center dark:border-slate-700 dark:bg-[#101c30]">
          <div
            className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl text-white"
            style={{ backgroundColor: branding.primaryColor }}
          >
            <Compass className="h-6 w-6" />
          </div>
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            {searchQuery.trim()
              ? t('لا توجد كروبات مطابقة لبحثك.', 'No tour groups match your search.')
              : t('لا توجد كروبات سياحية مضافة حالياً.', 'No tour groups added yet.')}
          </p>
          {isAdmin && !searchQuery.trim() ? (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {onOpenImport ? (
                <button
                  type="button"
                  onClick={onOpenImport}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold transition hover:opacity-90"
                  style={{ backgroundColor: branding.accentColor, color: accentTextColor }}
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  <span>
                    {t(
                      'استيراد ملف الإكسل / باقة اسطنبول (36 فندق)',
                      'Import Excel / Istanbul Pack (36 hotels)'
                    )}
                  </span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={onAddGroup}
                className="brand-primary-bg inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold text-white transition hover:opacity-90"
              >
                <Plus className="h-4 w-4" />
                <span>{t('إضافة كروب يدوياً', 'Add group manually')}</span>
              </button>
            </div>
          ) : null}
        </div>
      ) : viewMode === 'table' ? (
        /* Excel-Style Compact Expandable Table */
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-[#101c30]">
          <table className="w-full min-w-[640px] border-collapse text-start text-xs sm:text-sm">
            <thead>
              <tr
                className="text-white"
                style={{ backgroundColor: branding.primaryColor }}
              >
                <th className="w-10 px-3 py-3 text-center text-[11px] font-bold">#</th>
                <th className="px-3.5 py-3 text-start text-xs font-extrabold">
                  {t('اسم الكروب / الفندق', 'Group / Hotel')}
                </th>
                <th className="px-3 py-3 text-start text-xs font-extrabold">
                  {t('المدة', 'Duration')}
                </th>
                {effectiveRole === 'admin' || effectiveRole === 'company' ? (
                  <>
                    <th className="px-3 py-3 text-start text-xs font-extrabold">
                      {t('تسديد', 'Settlement')}
                    </th>
                    <th className="px-3 py-3 text-start text-xs font-extrabold">
                      {t('مبيع', 'Selling')}
                    </th>
                    <th className="px-3 py-3 text-start text-xs font-extrabold">
                      {t('سعر السنكل', 'Single')}
                    </th>
                  </>
                ) : effectiveRole === 'traveler' ? (
                  <>
                    <th className="px-3 py-3 text-start text-xs font-extrabold">
                      {t('السعر', 'Price')}
                    </th>
                    <th className="px-3 py-3 text-start text-xs font-extrabold">
                      {t('سعر السنكل', 'Single')}
                    </th>
                  </>
                ) : (
                  <th className="px-3 py-3 text-start text-xs font-extrabold">
                    {t('السعر', 'Price')}
                  </th>
                )}
                <th className="w-24 px-3 py-3 text-center text-xs font-extrabold">
                  {t('التفاصيل', 'Details')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
              {filteredGroups.map((group, index) => {
                const isOpen = expandedId === group.id;
                const colSpan =
                  effectiveRole === 'admin' || effectiveRole === 'company'
                    ? 7
                    : effectiveRole === 'traveler'
                    ? 6
                    : 5;

                return (
                  <Fragment key={group.id}>
                    <tr
                      onClick={() => toggleExpand(group.id)}
                      className={`cursor-pointer transition ${
                        isOpen
                          ? 'bg-sky-50/70 dark:bg-sky-950/30'
                          : index % 2 === 1
                          ? 'bg-slate-50/50 hover:bg-slate-100/70 dark:bg-slate-900/20 dark:hover:bg-slate-800/50'
                          : 'bg-white hover:bg-slate-50 dark:bg-[#101c30] dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="tabular-nums px-3 py-3 text-center text-xs font-bold text-slate-400">
                        {index + 1}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="font-extrabold text-[#082653] dark:text-white">
                          {group.title}
                        </div>
                        {group.destination ? (
                          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {group.destination}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {group.days || '—'}
                      </td>
                      {effectiveRole === 'admin' || effectiveRole === 'company' ? (
                        <>
                          <td dir="ltr" className="tabular-nums px-3 py-3 whitespace-nowrap font-extrabold text-[#082653] dark:text-white">
                            {fmt(group.settlement).primary}
                          </td>
                          <td dir="ltr" className="tabular-nums px-3 py-3 whitespace-nowrap font-extrabold text-blue-700 dark:text-sky-300">
                            {fmt(group.selling).primary}
                          </td>
                          <td dir="ltr" className="tabular-nums px-3 py-3 whitespace-nowrap font-bold text-amber-800 dark:text-amber-300">
                            {fmt(group.single).primary}
                          </td>
                        </>
                      ) : effectiveRole === 'traveler' ? (
                        <>
                          <td dir="ltr" className="tabular-nums px-3 py-3 whitespace-nowrap font-extrabold text-emerald-700 dark:text-emerald-300">
                            {fmt(group.traveler, t('عند الطلب', 'On request')).primary}
                          </td>
                          <td dir="ltr" className="tabular-nums px-3 py-3 whitespace-nowrap font-bold text-[#082653] dark:text-white">
                            {fmt(group.travelerSingle).primary}
                          </td>
                        </>
                      ) : (
                        <td className="px-3 py-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            <Lock className="h-3 w-3" />
                            <span>{t('بعد الدخول', 'Sign in')}</span>
                          </span>
                        </td>
                      )}
                      <td className="px-3 py-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                            isOpen
                              ? 'brand-primary-bg text-white'
                              : 'bg-slate-100 text-[#082653] dark:bg-slate-800 dark:text-sky-300'
                          }`}
                        >
                          <span>{isOpen ? t('إخفاء', 'Hide') : t('عرض', 'View')}</span>
                          {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                        </span>
                      </td>
                    </tr>
                    {isOpen ? (
                      <tr className="bg-slate-50/90 dark:bg-slate-900/60">
                        <td colSpan={colSpan} className="p-4 sm:p-5">
                          {renderExpandedDetails(group)}
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        /* Collapsible Compact Cards View (closed until clicked) */
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredGroups.map((group) => {
            const isOpen = expandedId === group.id;
            return (
              <article
                key={group.id}
                className={`overflow-hidden rounded-2xl border bg-white shadow-xs transition dark:bg-[#101c30] ${
                  isOpen
                    ? 'border-[#082653]/40 dark:border-sky-500/40'
                    : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleExpand(group.id)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 p-4 text-start transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-base font-extrabold text-[#082653] dark:text-white">
                      {group.title}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {group.destination ? <span>{group.destination}</span> : null}
                      {group.days ? (
                        <span className="inline-flex items-center gap-1 text-[#082653] dark:text-sky-300">
                          <CalendarDays className="h-3 w-3" />
                          {group.days}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    {effectiveRole === 'admin' || effectiveRole === 'company' ? (
                      <div className="text-end">
                        <div className="text-[10px] font-semibold text-slate-400">{t('مبيع', 'Selling')}</div>
                        <div dir="ltr" className="tabular-nums text-sm font-extrabold text-blue-700 dark:text-sky-300">
                          {fmt(group.selling).primary}
                        </div>
                      </div>
                    ) : effectiveRole === 'traveler' ? (
                      <div className="text-end">
                        <div className="text-[10px] font-semibold text-slate-400">{t('السعر', 'Price')}</div>
                        <div dir="ltr" className="tabular-nums text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
                          {fmt(group.traveler, t('عند الطلب', 'On request')).primary}
                        </div>
                      </div>
                    ) : (
                      <Lock className="h-4 w-4 text-slate-400" />
                    )}
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-[#082653] dark:bg-slate-800 dark:text-sky-300">
                      {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </span>
                  </div>
                </button>

                {isOpen ? (
                  <div className="border-t border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/40">
                    {renderExpandedDetails(group)}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
