import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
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
  Globe2,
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
  X,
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
import {
  GROUP_SOURCES,
  classifyGroupCategory,
  getGroupSourceMeta,
  type ClassifiedGroup,
  type GroupSourceId,
} from '../lib/groupsHierarchy';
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
  onOpenImport?: (preferredSource?: GroupSourceId) => void;
  onEditGroup: (group: GroupRecord) => void;
  onDeleteGroup: (group: GroupRecord) => void;
  onBulkDeleteGroups?: (ids: string[], label: string) => void;
  onSignIn: () => void;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
}

interface ParsedDurationRow {
  duration: string;
  price: string;
  single: string;
}

interface EnrichedGroup {
  group: GroupRecord;
  meta: ClassifiedGroup;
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
  onBulkDeleteGroups,
  onSignIn,
  onNotify,
}: GroupsSectionProps) {
  const { lang, t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | GroupSourceId>('ALL');
  const [selectedCountry, setSelectedCountry] = useState<string>('ALL');
  const [selectedSub, setSelectedSub] = useState<string>('ALL');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerCountry, setPickerCountry] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const accentTextColor = getContrastingTextColor(branding.accentColor);

  // Close country picker on outside click
  useEffect(() => {
    if (!pickerOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [pickerOpen]);

  // Classify all groups once
  const allEnrichedGroups: EnrichedGroup[] = useMemo(
    () => groups.map((group) => ({ group, meta: classifyGroupCategory(group) })),
    [groups]
  );

  // Separate real tour groups from accidentally imported non-group rows (commissions / insurance / archive)
  const noiseGroups = useMemo(
    () => allEnrichedGroups.filter((e) => e.meta.isArchive),
    [allEnrichedGroups]
  );
  const enrichedGroups = useMemo(
    () => allEnrichedGroups.filter((e) => !e.meta.isArchive),
    [allEnrichedGroups]
  );

  // Counts per named Excel source (real groups only)
  const sourceCounts = useMemo(() => {
    const counts: Record<GroupSourceId, number> = { safari: 0, nokhba: 0 };
    for (const item of enrichedGroups) {
      counts[item.meta.source] += 1;
    }
    return counts;
  }, [enrichedGroups]);

  // Filter by selected Excel source
  const sourceScoped = useMemo(() => {
    if (sourceFilter === 'ALL') return enrichedGroups;
    return enrichedGroups.filter((e) => e.meta.source === sourceFilter);
  }, [enrichedGroups, sourceFilter]);

  // Build Country -> Sub-program tree cleanly
  const countryTree = useMemo(() => {
    const map = new Map<
      string,
      { name: string; count: number; isArchive: boolean; subs: Map<string, number> }
    >();
    for (const { meta } of sourceScoped) {
      let node = map.get(meta.country);
      if (!node) {
        node = {
          name: meta.country,
          count: 0,
          isArchive: meta.isArchive,
          subs: new Map<string, number>(),
        };
        map.set(meta.country, node);
      }
      node.count += 1;
      node.subs.set(meta.subCategory, (node.subs.get(meta.subCategory) ?? 0) + 1);
    }

    return Array.from(map.values())
      .map((node) => ({
        name: node.name,
        count: node.count,
        isArchive: node.isArchive,
        subs: Array.from(node.subs.entries())
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ar')),
      }))
      .sort((a, b) => {
        if (a.isArchive !== b.isArchive) return a.isArchive ? 1 : -1;
        return b.count - a.count || a.name.localeCompare(b.name, 'ar');
      });
  }, [sourceScoped]);

  const activeCountry =
    selectedCountry !== 'ALL' && countryTree.some((c) => c.name === selectedCountry)
      ? selectedCountry
      : 'ALL';

  const activeCountryNode = useMemo(
    () => countryTree.find((c) => c.name === activeCountry) ?? null,
    [activeCountry, countryTree]
  );

  const activeSub =
    activeCountryNode &&
    selectedSub !== 'ALL' &&
    activeCountryNode.subs.some((s) => s.name === selectedSub)
      ? selectedSub
      : 'ALL';

  const filteredEnriched = useMemo(() => {
    let list = sourceScoped;
    if (activeCountry !== 'ALL') {
      list = list.filter((e) => e.meta.country === activeCountry);
    }
    if (activeSub !== 'ALL') {
      list = list.filter((e) => e.meta.subCategory === activeSub);
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(({ group: g, meta }) =>
      [g.title, meta.displayTitle, meta.country, meta.subCategory, g.destination, g.days, g.hotelName, g.extraTours, g.notes]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [activeCountry, activeSub, searchQuery, sourceScoped]);

  // Inside dropdown panel: show sub-programs for hovered/clicked country (or currently selected country)
  const previewCountryName =
    pickerCountry && countryTree.some((c) => c.name === pickerCountry)
      ? pickerCountry
      : activeCountry !== 'ALL'
      ? activeCountry
      : countryTree[0]?.name ?? null;
  const previewCountryNode = countryTree.find((c) => c.name === previewCountryName) ?? null;

  const fmt = (raw: string, fallback = '—') =>
    formatPriceForDisplay(raw, currencyMode, companyInfo.exchangeRate, fallback, lang);

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const handleSelectCountryAll = (country: string) => {
    setSelectedCountry(country);
    setSelectedSub('ALL');
    setExpandedId(null);
    setPickerOpen(false);
  };

  const handleSelectCountrySub = (country: string, sub: string) => {
    setSelectedCountry(country);
    setSelectedSub(sub);
    setExpandedId(null);
    setPickerOpen(false);
  };

  const handleClearFilters = () => {
    setSelectedCountry('ALL');
    setSelectedSub('ALL');
    setSearchQuery('');
    setExpandedId(null);
  };

  const renderPriceCell = (raw: string, textClass: string, fallback = '—') => {
    const info = fmt(raw, fallback);
    if (!raw.trim()) {
      return <span className="text-slate-400">{fallback}</span>;
    }
    return (
      <div className="max-w-[140px] leading-tight">
        <div className={`${textClass} break-words line-clamp-2`}>{info.primary}</div>
        {info.secondary ? (
          <div className="mt-0.5 text-[10px] font-semibold text-slate-400 dark:text-slate-500">
            {info.secondary}
          </div>
        ) : null}
      </div>
    );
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

  const renderExpandedDetails = (group: GroupRecord, meta: ClassifiedGroup) => {
    const hotelSearchUrl = group.hotelName
      ? buildGoogleSearchHotelUrl(group.hotelName, meta.country)
      : '';
    const hasMapUrl = isSafeHttpUrl(group.hotelLocationUrl);
    const { headerLines, durationRows, otherLines } = parseGroupExtraDetails(group.extraTours);
    const srcMeta = getGroupSourceMeta(meta.source);

    return (
      <div className="space-y-4">
        {/* Clean compact badge bar */}
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <span className="rounded-lg bg-slate-200/80 px-2.5 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {t(srcMeta.labelAr, srcMeta.labelEn)}
          </span>
          <span className="rounded-lg bg-sky-100 px-2.5 py-1 text-[#082653] dark:bg-sky-950/60 dark:text-sky-300">
            {meta.country} · {meta.subCategory}
          </span>
        </div>

        {/* Flight & Dates Summary */}
        {headerLines.length > 0 ? (
          <div className="rounded-xl border border-sky-200/80 bg-sky-50/70 px-3.5 py-2.5 text-xs font-semibold leading-6 text-[#082653] dark:border-sky-900/60 dark:bg-sky-950/35 dark:text-sky-200">
            {headerLines.map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </div>
        ) : null}

        {/* Extra pricing strip for Admin */}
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
                    <td dir="ltr" className="tabular-nums px-3 py-2">
                      {renderPriceCell(
                        row.price,
                        'font-extrabold text-emerald-700 dark:text-emerald-400'
                      )}
                    </td>
                    <td dir="ltr" className="tabular-nums px-3 py-2">
                      {row.single
                        ? renderPriceCell(
                            row.single.replace(/^\+/, ''),
                            'font-bold text-amber-800 dark:text-amber-300'
                          )
                        : '—'}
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
          <div className="whitespace-pre-line rounded-xl border border-slate-200/70 bg-white px-3.5 py-2.5 text-xs leading-6 text-slate-600 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-300">
            {group.notes}
          </div>
        ) : null}

        {/* Hotel Search / Map Links & Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-3 dark:border-slate-700/70">
          <div className="flex flex-wrap items-center gap-2">
            {group.hotelName && !/^[-–—._\s]+$/.test(group.hotelName) ? (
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
    <section className="space-y-3.5">
      {/* Row 1: Named Excel Sources Switcher (اكسل سفاري / اكسل رحلة النخبة / الكل) */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label={t('ملفات الإكسل والمصادر', 'Excel Sources')}
          className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1 shadow-xs dark:border-slate-800 dark:bg-[#101c30]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={sourceFilter === 'ALL'}
            onClick={() => {
              setSourceFilter('ALL');
              setSelectedCountry('ALL');
              setSelectedSub('ALL');
              setExpandedId(null);
            }}
            className={`cursor-pointer whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
              sourceFilter === 'ALL'
                ? 'brand-primary-bg text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {t(`الكل (${enrichedGroups.length})`, `All (${enrichedGroups.length})`)}
          </button>
          {GROUP_SOURCES.map((src) => (
            <button
              key={src.id}
              type="button"
              role="tab"
              aria-selected={sourceFilter === src.id}
              onClick={() => {
                setSourceFilter(src.id);
                setSelectedCountry('ALL');
                setSelectedSub('ALL');
                setExpandedId(null);
              }}
              className={`cursor-pointer whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                sourceFilter === src.id
                  ? 'brand-primary-bg text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {t(`${src.labelAr} (${sourceCounts[src.id]})`, `${src.labelEn} (${sourceCounts[src.id]})`)}
            </button>
          ))}
        </div>

        {/* Admin / Guest Primary Actions */}
        <div className="flex shrink-0 items-center gap-2">
          {isAdmin ? (
            <>
              {onOpenImport ? (
                <button
                  type="button"
                  onClick={() =>
                    onOpenImport(sourceFilter === 'nokhba' ? 'nokhba' : 'safari')
                  }
                  className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-[#082653] transition hover:bg-slate-50 sm:flex-initial dark:border-slate-700 dark:bg-[#101c30] dark:text-sky-300 dark:hover:bg-slate-800"
                >
                  <FileSpreadsheet className="h-4 w-4 shrink-0" />
                  <span>
                    {sourceFilter === 'nokhba'
                      ? t('استيراد اكسل رحلة النخبة', 'Import Al-Nokhba')
                      : t('استيراد إكسل', 'Import Excel')}
                  </span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={onAddGroup}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-extrabold transition hover:opacity-90 sm:flex-initial"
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
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 py-2.5 text-xs font-bold transition hover:opacity-90 sm:flex-initial"
              style={{ backgroundColor: branding.accentColor, color: accentTextColor }}
            >
              <LogIn className="h-4 w-4 shrink-0" />
              <span>{t('سجّل لعرض الأسعار', 'Sign in for prices')}</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Row 2: Calm Unified Control Bar — Country/Program Dropdown + Search */}
      <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#101c30]">
        {/* Interactive Country → Sub-Program Dropdown */}
        <div ref={pickerRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setPickerCountry(activeCountry !== 'ALL' ? activeCountry : countryTree[0]?.name ?? null);
              setPickerOpen((prev) => !prev);
            }}
            className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-extrabold text-[#082653] transition hover:border-[#082653]/40 hover:bg-slate-100/70 sm:min-w-[230px] dark:border-slate-700 dark:bg-slate-900/70 dark:text-white"
          >
            <span className="flex items-center gap-2 truncate">
              <Globe2 className="h-4 w-4 shrink-0 text-sky-700 dark:text-sky-400" />
              <span className="truncate">
                {activeCountry === 'ALL'
                  ? t(`اختر الدولة (${sourceScoped.length})`, `Select Country (${sourceScoped.length})`)
                  : activeSub === 'ALL'
                  ? `${activeCountry} (${activeCountryNode?.count ?? 0})`
                  : `${activeCountry} · ${activeSub}`}
              </span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                pickerOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {pickerOpen ? (
            <div className="absolute top-[calc(100%+8px)] start-0 z-40 w-[min(92vw,540px)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#101c30]">
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/60">
                <span className="text-xs font-extrabold text-[#082653] dark:text-white">
                  {t('اختر الدولة ثم نوع الكروب', 'Pick a country then program')}
                </span>
                <button
                  type="button"
                  onClick={() => handleSelectCountryAll('ALL')}
                  className="cursor-pointer rounded-lg px-2 py-1 text-[11px] font-bold text-sky-700 hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-sky-950/40"
                >
                  {t('عرض الكل', 'Show All')}
                </button>
              </div>

              {countryTree.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-slate-500">
                  {t('لا توجد دول مضافة في هذا الملف بعد.', 'No countries imported for this source yet.')}
                </div>
              ) : (
                <div className="grid max-h-[360px] grid-cols-1 divide-y divide-slate-100 overflow-y-auto sm:grid-cols-2 sm:divide-x sm:divide-y-0 sm:rtl:divide-x-reverse dark:divide-slate-800">
                  {/* Countries List */}
                  <div className="divide-y divide-slate-100/70 sm:max-h-[360px] sm:overflow-y-auto dark:divide-slate-800/70">
                    {countryTree.map((country) => {
                      const isPreview = previewCountryNode?.name === country.name;
                      const isActive = activeCountry === country.name;
                      return (
                        <button
                          key={country.name}
                          type="button"
                          onClick={() => setPickerCountry(country.name)}
                          onMouseEnter={() => setPickerCountry(country.name)}
                          className={`flex w-full cursor-pointer items-center justify-between gap-2 px-4 py-2.5 text-start text-xs font-bold transition ${
                            isPreview
                              ? 'bg-sky-50 text-[#082653] dark:bg-sky-950/50 dark:text-sky-200'
                              : isActive
                              ? 'bg-slate-50 text-[#082653] dark:bg-slate-800/60 dark:text-white'
                              : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <span className="truncate">{country.name}</span>
                          <span className="tabular-nums shrink-0 rounded-md bg-white px-1.5 py-0.5 text-[11px] font-extrabold text-slate-500 shadow-2xs dark:bg-slate-800 dark:text-slate-300">
                            {country.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Sub-programs List for Selected Country */}
                  <div className="bg-slate-50/60 p-3 sm:max-h-[360px] sm:overflow-y-auto dark:bg-slate-900/40">
                    {previewCountryNode ? (
                      <div className="space-y-1.5">
                        <div className="px-2 pb-1 text-[11px] font-extrabold text-slate-400">
                          {t(`برامج ${previewCountryNode.name}:`, `${previewCountryNode.name} programs:`)}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSelectCountryAll(previewCountryNode.name)}
                          className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-start text-xs font-extrabold transition ${
                            activeCountry === previewCountryNode.name && activeSub === 'ALL'
                              ? 'brand-primary-bg text-white'
                              : 'bg-white text-[#082653] hover:bg-sky-50 dark:bg-[#101c30] dark:text-white dark:hover:bg-slate-800'
                          }`}
                        >
                          <span>{t(`كل برامج ${previewCountryNode.name}`, `All ${previewCountryNode.name}`)}</span>
                          <span className="tabular-nums text-[11px] opacity-80">
                            {previewCountryNode.count}
                          </span>
                        </button>
                        {previewCountryNode.subs.map((sub) => {
                          const isSelected =
                            activeCountry === previewCountryNode.name && activeSub === sub.name;
                          return (
                            <button
                              key={sub.name}
                              type="button"
                              onClick={() => handleSelectCountrySub(previewCountryNode.name, sub.name)}
                              className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-start text-xs font-bold transition ${
                                isSelected
                                  ? 'brand-primary-bg text-white'
                                  : 'bg-white text-slate-700 hover:bg-sky-50 dark:bg-[#101c30] dark:text-slate-200 dark:hover:bg-slate-800'
                              }`}
                            >
                              <span className="truncate">{sub.name}</span>
                              <span className="tabular-nums shrink-0 text-[11px] opacity-75">
                                {sub.count}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t(
              'ابحث باسم الفندق أو الكروب...',
              'Search hotel or group name...'
            )}
            aria-label={t('البحث عن كروب سياحي', 'Search tour groups')}
            className="w-full rounded-xl bg-slate-50 py-2.5 ps-9 pe-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:bg-white focus:ring-2 focus:ring-[#082653]/15 dark:bg-slate-900/60 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
          />
        </div>

        {(activeCountry !== 'ALL' || searchQuery.trim()) ? (
          <button
            type="button"
            onClick={handleClearFilters}
            className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <X className="h-3.5 w-3.5" />
            <span>{t('مسح', 'Clear')}</span>
          </button>
        ) : null}
      </div>

      {/* Compact Sub-Programs Bar (shown ONLY after choosing a country with 2+ programs) */}
      {activeCountryNode && activeCountryNode.subs.length > 1 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setSelectedSub('ALL');
              setExpandedId(null);
            }}
            className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              activeSub === 'ALL'
                ? 'brand-primary-bg text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#101c30] dark:text-slate-300'
            }`}
          >
            {t(`الكل (${activeCountryNode.count})`, `All (${activeCountryNode.count})`)}
          </button>
          {activeCountryNode.subs.map((sub) => (
            <button
              key={sub.name}
              type="button"
              onClick={() => {
                setSelectedSub(sub.name);
                setExpandedId(null);
              }}
              className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                activeSub === sub.name
                  ? 'brand-primary-bg text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#101c30] dark:text-slate-300'
              }`}
            >
              {sub.name} ({sub.count})
            </button>
          ))}
        </div>
      ) : null}

      {/* Status, View Switcher & Currency Toggle */}
      <div className="flex flex-col items-start gap-2 text-xs text-slate-500 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between dark:text-slate-400">
        <span className="tabular-nums font-medium">
          {loading
            ? t('جاري تحميل الكروبات...', 'Loading groups...')
            : t(
                `${filteredEnriched.length} كروب — اضغط على أي صف لعرض كل التفاصيل`,
                `${filteredEnriched.length} groups — tap any row for full details`
              )}
        </span>

        <div className="flex flex-wrap items-center gap-2">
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

      {/* Subtle Admin cleanup notice when accidentally imported non-group rows exist */}
      {isAdmin && noiseGroups.length > 0 && onBulkDeleteGroups ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <span>
            {t(
              `تم إخفاء ${noiseGroups.length} صف غير كروب (عمولات طيران / تأمين صحي / أرشيف) حتى تبقى القائمة نظيفة.`,
              `Hid ${noiseGroups.length} non-group rows (commissions, insurance, archive) to keep the list clean.`
            )}
          </span>
          <button
            type="button"
            onClick={() =>
              onBulkDeleteGroups(
                noiseGroups.map((n) => n.group.id),
                t(
                  `الصفوف غير الكروبات (${noiseGroups.length} صف: عمولات/تأمين/أرشيف)`,
                  `non-group rows (${noiseGroups.length})`
                )
              )
            }
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-amber-700 px-3 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-amber-800"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{t('حذفها نهائياً', 'Delete permanently')}</span>
          </button>
        </div>
      ) : null}

      {/* Content */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-14 animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
          ))}
        </div>
      ) : filteredEnriched.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center dark:border-slate-700 dark:bg-[#101c30]">
          <div
            className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl text-white"
            style={{ backgroundColor: branding.primaryColor }}
          >
            <Compass className="h-6 w-6" />
          </div>
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            {sourceFilter === 'nokhba' && sourceCounts.nokhba === 0
              ? t('ملف «اكسل رحلة النخبة» جاهز للاستيراد الآن.', 'Al-Nokhba Excel source is ready to import.')
              : searchQuery.trim()
              ? t('لا توجد كروبات مطابقة لبحثك.', 'No tour groups match your search.')
              : t('لا توجد كروبات سياحية مضافة هنا حالياً.', 'No tour groups added here yet.')}
          </p>
          {isAdmin && !searchQuery.trim() ? (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {onOpenImport ? (
                <button
                  type="button"
                  onClick={() => onOpenImport(sourceFilter === 'nokhba' ? 'nokhba' : 'safari')}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold transition hover:opacity-90"
                  style={{ backgroundColor: branding.accentColor, color: accentTextColor }}
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  <span>
                    {sourceFilter === 'nokhba'
                      ? t('استيراد ملف «اكسل رحلة النخبة» الآن', 'Import Al-Nokhba Excel Now')
                      : t('استيراد ملف الإكسل', 'Import Excel File')}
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
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-[#101c30]">
          <table className="w-full min-w-[740px] border-collapse text-start text-xs sm:text-sm">
            <thead>
              <tr className="text-white" style={{ backgroundColor: branding.primaryColor }}>
                <th className="w-11 px-3 py-3 text-center text-[11px] font-bold">#</th>
                <th className="min-w-[240px] px-3.5 py-3 text-start text-xs font-extrabold">
                  {t('اسم الكروب / الفندق', 'Group / Hotel')}
                </th>
                <th className="w-28 px-3 py-3 text-start text-xs font-extrabold">
                  {t('المدة', 'Duration')}
                </th>
                {effectiveRole === 'admin' || effectiveRole === 'company' ? (
                  <>
                    <th className="w-32 px-3 py-3 text-start text-xs font-extrabold">
                      {t('تسديد', 'Settlement')}
                    </th>
                    <th className="w-32 px-3 py-3 text-start text-xs font-extrabold">
                      {t('مبيع', 'Selling')}
                    </th>
                    <th className="w-28 px-3 py-3 text-start text-xs font-extrabold">
                      {t('سعر السنكل', 'Single')}
                    </th>
                  </>
                ) : effectiveRole === 'traveler' ? (
                  <>
                    <th className="w-32 px-3 py-3 text-start text-xs font-extrabold">
                      {t('السعر', 'Price')}
                    </th>
                    <th className="w-28 px-3 py-3 text-start text-xs font-extrabold">
                      {t('سعر السنكل', 'Single')}
                    </th>
                  </>
                ) : (
                  <th className="w-28 px-3 py-3 text-start text-xs font-extrabold">
                    {t('السعر', 'Price')}
                  </th>
                )}
                <th className="w-24 px-3 py-3 text-center text-xs font-extrabold">
                  {t('التفاصيل', 'Details')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
              {filteredEnriched.map(({ group, meta }, index) => {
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
                      <td className="min-w-[240px] px-3.5 py-3">
                        <div className="font-extrabold leading-snug text-[#082653] dark:text-white">
                          {meta.displayTitle}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <span>
                            {meta.country} · {meta.subCategory}
                          </span>
                          {sourceFilter === 'ALL' ? (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              {t(getGroupSourceMeta(meta.source).shortAr, getGroupSourceMeta(meta.source).shortEn)}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="max-w-[120px] px-3 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <div className="line-clamp-2">{group.days || '—'}</div>
                      </td>
                      {effectiveRole === 'admin' || effectiveRole === 'company' ? (
                        <>
                          <td dir="ltr" className="tabular-nums px-3 py-3 align-middle">
                            {renderPriceCell(
                              group.settlement,
                              'font-extrabold text-[#082653] dark:text-white'
                            )}
                          </td>
                          <td dir="ltr" className="tabular-nums px-3 py-3 align-middle">
                            {renderPriceCell(
                              group.selling,
                              'font-extrabold text-blue-700 dark:text-sky-300'
                            )}
                          </td>
                          <td dir="ltr" className="tabular-nums px-3 py-3 align-middle">
                            {renderPriceCell(
                              group.single,
                              'font-bold text-amber-800 dark:text-amber-300'
                            )}
                          </td>
                        </>
                      ) : effectiveRole === 'traveler' ? (
                        <>
                          <td dir="ltr" className="tabular-nums px-3 py-3 align-middle">
                            {renderPriceCell(
                              group.traveler,
                              'font-extrabold text-emerald-700 dark:text-emerald-300',
                              t('عند الطلب', 'On request')
                            )}
                          </td>
                          <td dir="ltr" className="tabular-nums px-3 py-3 align-middle">
                            {renderPriceCell(
                              group.travelerSingle,
                              'font-bold text-[#082653] dark:text-white'
                            )}
                          </td>
                        </>
                      ) : (
                        <td className="whitespace-nowrap px-3 py-3">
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
                          {renderExpandedDetails(group, meta)}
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
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredEnriched.map(({ group, meta }) => {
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
                      {meta.displayTitle}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <span>
                        {meta.country} · {meta.subCategory}
                      </span>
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
                        <div dir="ltr" className="tabular-nums text-sm">
                          {renderPriceCell(
                            group.selling,
                            'font-extrabold text-blue-700 dark:text-sky-300'
                          )}
                        </div>
                      </div>
                    ) : effectiveRole === 'traveler' ? (
                      <div className="text-end">
                        <div className="text-[10px] font-semibold text-slate-400">{t('السعر', 'Price')}</div>
                        <div dir="ltr" className="tabular-nums text-sm">
                          {renderPriceCell(
                            group.traveler,
                            'font-extrabold text-emerald-700 dark:text-emerald-300',
                            t('عند الطلب', 'On request')
                          )}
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
                    {renderExpandedDetails(group, meta)}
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
