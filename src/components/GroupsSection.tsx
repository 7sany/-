import { Fragment, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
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
  Lock,
  LogIn,
  MapPin,
  Plane,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  buildGoogleSearchHotelUrl,
  detectPriceCurrency,
  formatGroupTextForAudience,
  formatIqdFromUsd,
  formatIqdNumber,
  formatUsdFromAmount,
  getContrastingTextColor,
  isSafeHttpUrl,
  parseUsdAmount,
  type BrandingSettings,
  type CompanySettings,
  type CurrencyMode,
  type EffectiveRole,
  type GroupRecord,
} from '../lib/constants';
import {
  GROUP_SOURCES,
  classifyGroupCategory,
  extractGroupSheetMeta,
  getGroupSourceMeta,
  type ClassifiedGroup,
  type GroupSheetMeta,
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

interface EnrichedGroup {
  group: GroupRecord;
  meta: ClassifiedGroup;
  sheet: GroupSheetMeta;
}

type ConversionView = 'exact' | 'USD' | 'IQD';

export function GroupsSection({
  groups,
  loading,
  effectiveRole,
  isAdmin,
  hasUser,
  branding,
  companyInfo,
  currencyMode,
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
  // Always default to EXACT original Excel price so zero rounding/conversion mistakes can happen
  const [conversionView, setConversionView] = useState<ConversionView>('exact');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const accentTextColor = getContrastingTextColor(branding.accentColor);

  // Classify + extract exact Excel flight/date/duration metadata once
  const allEnriched: EnrichedGroup[] = useMemo(
    () =>
      groups.map((group) => ({
        group,
        meta: classifyGroupCategory(group),
        sheet: extractGroupSheetMeta(group),
      })),
    [groups]
  );

  // Isolate non-group noise (commissions / insurance / concert seat maps / archive)
  const noiseGroups = useMemo(() => allEnriched.filter((e) => e.meta.isArchive), [allEnriched]);
  const enrichedGroups = useMemo(() => allEnriched.filter((e) => !e.meta.isArchive), [allEnriched]);

  const sourceCounts = useMemo(() => {
    const counts: Record<GroupSourceId, number> = { safari: 0, nokhba: 0 };
    for (const item of enrichedGroups) counts[item.meta.source] += 1;
    return counts;
  }, [enrichedGroups]);

  const sourceScoped = useMemo(() => {
    if (sourceFilter === 'ALL') return enrichedGroups;
    return enrichedGroups.filter((e) => e.meta.source === sourceFilter);
  }, [enrichedGroups, sourceFilter]);

  // Country -> Sub-program (Governorate / City / Season) hierarchy
  const countryTree = useMemo(() => {
    const map = new Map<string, { name: string; count: number; subs: Map<string, number> }>();
    for (const { meta } of sourceScoped) {
      let node = map.get(meta.country);
      if (!node) {
        node = { name: meta.country, count: 0, subs: new Map<string, number>() };
        map.set(meta.country, node);
      }
      node.count += 1;
      node.subs.set(meta.subCategory, (node.subs.get(meta.subCategory) ?? 0) + 1);
    }
    return Array.from(map.values())
      .map((node) => ({
        name: node.name,
        count: node.count,
        subs: Array.from(node.subs.entries())
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ar')),
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ar'));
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
    return list.filter(({ group: g, meta, sheet }) =>
      [
        g.title,
        meta.displayTitle,
        meta.country,
        meta.subCategory,
        g.destination,
        g.days,
        g.hotelName,
        sheet.airline,
        sheet.dates.join(' '),
        g.notes,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [activeCountry, activeSub, searchQuery, sourceScoped]);

  // Show the table directly when a country is picked OR user typed a search query
  const showExcelTable = activeCountry !== 'ALL' || searchQuery.trim().length > 0;

  // Check if all currently visible rows share the same flight (for crisp summary bar)
  const sharedFlight = useMemo(() => {
    if (filteredEnriched.length === 0) return null;
    const first = filteredEnriched[0].sheet;
    if (!first.airline && !first.departTime && first.dates.length === 0) return null;
    const sameAir = filteredEnriched.every((e) => e.sheet.airline === first.airline);
    const sameDep = filteredEnriched.every((e) => e.sheet.departTime === first.departTime);
    const sameRet = filteredEnriched.every((e) => e.sheet.returnTime === first.returnTime);
    if (!sameAir && !sameDep) return null;
    return {
      airline: sameAir ? first.airline : '',
      departTime: sameDep ? first.departTime : '',
      returnTime: sameRet ? first.returnTime : '',
      dates: first.dates,
    };
  }, [filteredEnriched]);

  /**
   * 100% faithful price renderer:
   * - ALWAYS prints the exact original stored Excel price verbatim on top (never silently rounded or rewritten!).
   * - ONLY displays an approximate converted line (≈ ...) underneath when the admin/user explicitly selects + تحويل $ / + تحويل د.ع.
   */
  const renderExactExcelPrice = (raw: string, colorClass: string, fallback = '—') => {
    const exact = raw.trim();
    if (!exact) return <span className="text-slate-400">{fallback}</span>;

    let approxLine: string | null = null;
    let unknownCurrencyNote = false;
    const explicitUsd = /\$|دولار|\busd\b/i.test(exact);
    const explicitIqd = /د\.?\s*ع|دينار|عراقي|\biqd\b/i.test(exact);
    const detected = detectPriceCurrency(exact);
    const numeric = parseUsdAmount(exact);

    if (!explicitUsd && !explicitIqd && numeric !== null && numeric > 0 && numeric < 50000) {
      unknownCurrencyNote = true;
    }

    if (
      conversionView !== 'exact' &&
      companyInfo.exchangeRate > 0 &&
      numeric !== null &&
      detected &&
      !unknownCurrencyNote
    ) {
      if (conversionView === 'IQD' && detected === 'USD') {
        approxLine = `≈ ${formatIqdFromUsd(numeric, companyInfo.exchangeRate, lang)}`;
      } else if (conversionView === 'USD' && detected === 'IQD') {
        approxLine = `≈ ${formatUsdFromAmount(numeric / companyInfo.exchangeRate)}`;
      }
    }

    return (
      <div className="max-w-[140px] leading-tight">
        <div className={`${colorClass} break-words`}>{exact}</div>
        {approxLine ? (
          <div className="mt-0.5 text-[10px] font-semibold text-slate-400 dark:text-slate-500">
            {approxLine}
          </div>
        ) : unknownCurrencyNote ? (
          <div className="mt-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
            {t('راجع العملة', 'Check currency')}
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
      currency: conversionView === 'exact' ? currencyMode : conversionView,
      exchangeRate: conversionView === 'exact' ? 0 : companyInfo.exchangeRate,
      lang,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(`${group.id}_${suffix}`);
      onNotify(
        audience === 'company'
          ? t('تم نسخ تفاصيل الكروب (تسديد ومبيع وسعر السنكل).', 'Copied group details (Settlement, Selling, Single Price).')
          : audience === 'traveler'
          ? t('تم نسخ تفاصيل الكروب للمسافر.', 'Copied traveler group details.')
          : t('تم نسخ تفاصيل الكروب بنجاح.', 'Group details copied.')
      );
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      onNotify(t('تعذّر النسخ التلقائي.', 'Could not copy automatically.'), 'error');
    }
  };

  const renderExpandedDetails = (group: GroupRecord, meta: ClassifiedGroup, sheet: GroupSheetMeta) => {
    const hotelSearchUrl = group.hotelName
      ? buildGoogleSearchHotelUrl(group.hotelName, meta.country)
      : '';
    const hasMapUrl = isSafeHttpUrl(group.hotelLocationUrl);
    const srcMeta = getGroupSourceMeta(meta.source);

    return (
      <div className="space-y-3.5">
        {/* Source + Flight + Dates Full Card */}
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <span className="rounded-lg bg-slate-200/80 px-2.5 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {t(srcMeta.labelAr, srcMeta.labelEn)}
          </span>
          <span className="rounded-lg bg-sky-100 px-2.5 py-1 text-[#082653] dark:bg-sky-950/60 dark:text-sky-300">
            {meta.country} · {meta.subCategory}
          </span>
          {sheet.airline ? (
            <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-slate-700 border border-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
              <Plane className="h-3 w-3 text-sky-600" />
              {sheet.airline}
            </span>
          ) : null}
          {sheet.departTime ? (
            <span dir="ltr" className="tabular-nums rounded-lg bg-white px-2.5 py-1 text-slate-700 border border-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
              {t('ذهاب', 'Dep')}: {sheet.departTime}
            </span>
          ) : null}
          {sheet.returnTime ? (
            <span dir="ltr" className="tabular-nums rounded-lg bg-white px-2.5 py-1 text-slate-700 border border-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
              {t('عودة', 'Ret')}: {sheet.returnTime}
            </span>
          ) : null}
        </div>

        {/* All Available Travel Dates */}
        {sheet.dates.length > 0 ? (
          <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-3.5 py-2.5 dark:border-sky-900/50 dark:bg-sky-950/30">
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-extrabold text-[#082653] dark:text-sky-300">
              <CalendarDays className="h-3.5 w-3.5" />
              <span>{t('كل التواريخ المتوفرة للكروب:', 'All available departure dates:')}</span>
            </div>
            <div className="flex flex-wrap gap-1.5" dir="ltr">
              {sheet.dates.map((d, i) => (
                <span
                  key={i}
                  className="tabular-nums rounded-md border border-sky-200 bg-white px-2 py-0.5 text-[11px] font-bold text-[#082653] dark:border-sky-800 dark:bg-slate-900 dark:text-sky-200"
                >
                  {d}
                </span>
              ))}
            </div>
          </div>
        ) : null}

        {/* Extra Admin Private Price Strip */}
        {effectiveRole === 'admin' && (group.traveler || group.travelerSingle || group.adminCost) ? (
          <div className="flex flex-wrap gap-x-5 gap-y-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300">
            {group.traveler ? (
              <span className="tabular-nums">
                {t('سعر المسافر (الأصلي):', 'Traveler (Exact):')}{' '}
                <strong className="text-emerald-700 dark:text-emerald-400">{group.traveler}</strong>
              </span>
            ) : null}
            {group.travelerSingle ? (
              <span className="tabular-nums">
                {t('سنكل المسافر:', 'Traveler Single:')}{' '}
                <strong>{group.travelerSingle}</strong>
              </span>
            ) : null}
            {group.adminCost ? (
              <span className="tabular-nums">
                {t('التكلفة الخاصة:', 'Private Cost:')}{' '}
                <strong className="text-rose-700 dark:text-rose-400">{group.adminCost}</strong>
              </span>
            ) : null}
          </div>
        ) : null}

        {/* Exact Excel Sub-Table for Multi-Duration Options */}
        {sheet.durationRows.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border border-slate-300 bg-white dark:border-slate-700 dark:bg-[#101c30]">
            <table className="w-full min-w-[380px] border-collapse text-start text-xs">
              <thead className="bg-slate-100 text-[11px] font-extrabold text-[#082653] dark:bg-slate-800 dark:text-sky-300">
                <tr>
                  <th className="border border-slate-200 px-3 py-2 text-start dark:border-slate-700">
                    {t('الأيام والليالي', 'Days & Nights')}
                  </th>
                  <th className="border border-slate-200 px-3 py-2 text-start dark:border-slate-700">
                    {t('المبيع / السعر (الأصلي)', 'Price (Exact)')}
                  </th>
                  <th className="border border-slate-200 px-3 py-2 text-start dark:border-slate-700">
                    {t('فرق السنكل (الأصلي)', 'Single Supp. (Exact)')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {sheet.durationRows.map((row, idx) => (
                  <tr key={idx} className={idx % 2 === 1 ? 'bg-slate-50/70 dark:bg-slate-900/30' : ''}>
                    <td className="border border-slate-200 px-3 py-2 font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200">
                      {row.duration}
                    </td>
                    <td dir="ltr" className="tabular-nums border border-slate-200 px-3 py-2 dark:border-slate-700">
                      {renderExactExcelPrice(row.price, 'font-extrabold text-emerald-700 dark:text-emerald-400')}
                    </td>
                    <td dir="ltr" className="tabular-nums border border-slate-200 px-3 py-2 dark:border-slate-700">
                      {row.single
                        ? renderExactExcelPrice(row.single, 'font-bold text-amber-800 dark:text-amber-300')
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {/* Child / Infant / Extra Lines */}
        {sheet.otherLines.length > 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-900/40">
            <div className="mb-1 inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#082653] dark:text-sky-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{t('تفاصيل الأطفال والإضافات', 'Child & Extra Details')}</span>
            </div>
            <ul className="space-y-1 text-xs leading-6 text-slate-700 dark:text-slate-200">
              {sheet.otherLines.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {/* Hotel Notes */}
        {group.notes ? (
          <div className="whitespace-pre-line rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs leading-6 text-slate-600 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-300">
            {group.notes}
          </div>
        ) : null}

        {/* Links & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3 dark:border-slate-700">
          <div className="flex flex-wrap items-center gap-2">
            {group.hotelName && !/^[-–—._\s]+$/.test(group.hotelName) ? (
              <a
                href={hotelSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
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
                <span>{t('موقع الفندق', 'Location')}</span>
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
                  {copiedKey === `${group.id}_co` ? <Check className="h-3.5 w-3.5" /> : <Building2 className="h-3.5 w-3.5" />}
                  <span>{t('نسخ (تسديد ومبيع)', 'Copy B2B')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(group, 'traveler', 'tr')}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold transition hover:opacity-90"
                  style={{ backgroundColor: branding.accentColor, color: accentTextColor }}
                >
                  {copiedKey === `${group.id}_tr` ? <Check className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
                  <span>{t('نسخ للمسافر', 'Copy Traveler')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(group, 'admin', 'adm')}
                  className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  title={t('نسخ الكل مع التكلفة الخاصة', 'Copy all')}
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
                    effectiveRole === 'company' ? 'company' : effectiveRole === 'traveler' ? 'traveler' : 'public',
                    'self'
                  )
                }
                className="brand-primary-bg inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90"
              >
                {copiedKey === `${group.id}_self` ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === `${group.id}_self` ? t('تم النسخ', 'Copied') : t('نسخ التفاصيل', 'Copy')}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <section className="space-y-3.5">
      {/* Row 1: Named Excel Sources + Actions */}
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

        <div className="flex shrink-0 items-center gap-2">
          {isAdmin ? (
            <>
              {onOpenImport ? (
                <button
                  type="button"
                  onClick={() => onOpenImport(sourceFilter === 'nokhba' ? 'nokhba' : 'safari')}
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

      {/* Subtle Admin cleanup notice for non-group noise */}
      {isAdmin && noiseGroups.length > 0 && onBulkDeleteGroups ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <span>
            {t(
              `تم إخفاء ${noiseGroups.length} صف غير كروب (عمولات / تأمين / تذاكر حفلات / أرشيف) حتى تبقى القائمة نظيفة.`,
              `Hid ${noiseGroups.length} non-group rows (commissions, insurance, concert tickets, archive).`
            )}
          </span>
          <button
            type="button"
            onClick={() =>
              onBulkDeleteGroups(
                noiseGroups.map((n) => n.group.id),
                t(
                  `الصفوف غير الكروبات (${noiseGroups.length} صف: عمولات/تأمين/تذاكر/أرشيف)`,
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

      {/* Row 2: Search + Back to Countries + Exact/Convert Price Toggle */}
      <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs lg:flex-row lg:items-center dark:border-slate-800 dark:bg-[#101c30]">
        {activeCountry !== 'ALL' ? (
          <button
            type="button"
            onClick={() => {
              setSelectedCountry('ALL');
              setSelectedSub('ALL');
              setExpandedId(null);
            }}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-slate-100 px-3.5 py-2.5 text-xs font-extrabold text-[#082653] transition hover:bg-slate-200 dark:bg-slate-800 dark:text-sky-300"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>{t('كل الدول', 'All Countries')}</span>
          </button>
        ) : null}

        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              activeCountry !== 'ALL'
                ? t(`ابحث داخل فنادق ${activeCountry}...`, `Search hotels in ${activeCountry}...`)
                : t('ابحث مباشرة باسم فندق أو دولة أو طيران...', 'Search hotel, country, or airline...')
            }
            className="w-full rounded-xl bg-slate-50 py-2.5 ps-9 pe-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:bg-white focus:ring-2 focus:ring-[#082653]/15 dark:bg-slate-900/60 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
          />
        </div>

        {/* Exact Excel Price Safety Toggle */}
        <div className="inline-flex shrink-0 flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-900/60">
          <ArrowLeftRight className="ms-1 h-3.5 w-3.5 text-slate-400" />
          <button
            type="button"
            onClick={() => setConversionView('exact')}
            className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold transition ${
              conversionView === 'exact'
                ? 'bg-emerald-700 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            {t('السعر الأصلي (الإكسل)', 'Exact Excel Price')}
          </button>
          {companyInfo.exchangeRate > 0 ? (
            <>
              <button
                type="button"
                onClick={() => setConversionView('USD')}
                className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                  conversionView === 'USD'
                    ? 'brand-primary-bg text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {t('+ تحويل $', '+ Est. USD')}
              </button>
              <button
                type="button"
                onClick={() => setConversionView('IQD')}
                className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                  conversionView === 'IQD'
                    ? 'brand-primary-bg text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {t('+ تحويل د.ع', '+ Est. IQD')}
              </button>
            </>
          ) : null}
        </div>

        {(searchQuery.trim() || activeCountry !== 'ALL') ? (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCountry('ALL');
              setSelectedSub('ALL');
              setExpandedId(null);
            }}
            className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
          >
            <X className="h-3.5 w-3.5" />
            <span>{t('مسح', 'Clear')}</span>
          </button>
        ) : null}
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800/70" />
          ))}
        </div>
      ) : sourceScoped.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center dark:border-slate-700 dark:bg-[#101c30]">
          <div
            className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl text-white"
            style={{ backgroundColor: branding.primaryColor }}
          >
            <Compass className="h-6 w-6" />
          </div>
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            {sourceFilter === 'nokhba'
              ? t('ملف «اكسل رحلة النخبة» فارغ حالياً وجاهز للاستيراد.', 'Al-Nokhba Excel is empty and ready to import.')
              : t('لا توجد كروبات مضافة حالياً.', 'No tour groups added yet.')}
          </p>
          {isAdmin && onOpenImport ? (
            <button
              type="button"
              onClick={() => onOpenImport(sourceFilter === 'nokhba' ? 'nokhba' : 'safari')}
              className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold transition hover:opacity-90"
              style={{ backgroundColor: branding.accentColor, color: accentTextColor }}
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>{t('استيراد ملف الإكسل', 'Import Excel File')}</span>
            </button>
          ) : null}
        </div>
      ) : !showExcelTable ? (
        /* Step 1: Ultra-Clean Country Picker Grid (No 600-row clutter!) */
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1 text-xs font-bold text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Globe2 className="h-4 w-4 text-sky-700 dark:text-sky-400" />
              <span>{t('اختر الدولة حتى يفتح جدولها مثل الإكسل:', 'Choose a country to open its Excel sheet:')}</span>
            </span>
            <span className="tabular-nums">
              {t(`${countryTree.length} دول`, `${countryTree.length} countries`)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {countryTree.map((country) => (
              <button
                key={country.name}
                type="button"
                onClick={() => {
                  setSelectedCountry(country.name);
                  setSelectedSub('ALL');
                  setExpandedId(null);
                }}
                className="group flex cursor-pointer flex-col items-start justify-between rounded-2xl border border-slate-200 bg-white p-4 text-start shadow-xs transition hover:-translate-y-0.5 hover:border-[#082653]/50 hover:shadow-md dark:border-slate-800 dark:bg-[#101c30] dark:hover:border-sky-500/50"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="font-display text-base font-extrabold text-[#082653] dark:text-white">
                    {country.name}
                  </span>
                  <span className="tabular-nums rounded-lg bg-sky-50 px-2 py-0.5 text-xs font-extrabold text-[#082653] dark:bg-sky-950/60 dark:text-sky-300">
                    {country.count}
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1">
                  {country.subs.slice(0, 3).map((sub) => (
                    <span
                      key={sub.name}
                      className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    >
                      {sub.name}
                    </span>
                  ))}
                  {country.subs.length > 3 ? (
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800">
                      +{country.subs.length - 3}
                    </span>
                  ) : null}
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        /* Step 2: Governorate / Program Bar + EXACT Bordered Excel Sheet Table */
        <div className="space-y-3">
          {/* Sub-program / Governorate Selector */}
          {activeCountryNode && activeCountryNode.subs.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="me-1 text-xs font-extrabold text-[#082653] dark:text-white">
                {activeCountry}:
              </span>
              {activeCountryNode.subs.length > 1 ? (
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
              ) : null}
              {activeCountryNode.subs.map((sub) => (
                <button
                  key={sub.name}
                  type="button"
                  onClick={() => {
                    setSelectedSub(sub.name);
                    setExpandedId(null);
                  }}
                  className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    activeSub === sub.name || activeCountryNode.subs.length === 1
                      ? 'brand-primary-bg text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#101c30] dark:text-slate-300'
                  }`}
                >
                  {sub.name} ({sub.count})
                </button>
              ))}
            </div>
          ) : null}

          {/* Shared Flight & Dates Banner (like Excel merged header block) */}
          {sharedFlight && (sharedFlight.airline || sharedFlight.departTime || sharedFlight.dates.length > 0) ? (
            <div className="rounded-2xl border border-sky-200 bg-sky-50/75 px-4 py-3 dark:border-sky-900/60 dark:bg-sky-950/30">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-bold text-[#082653] dark:text-sky-200">
                {sharedFlight.airline ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Plane className="h-4 w-4 text-sky-700 dark:text-sky-400" />
                    <span>{t('الطيران:', 'Airline:')} {sharedFlight.airline}</span>
                  </span>
                ) : null}
                {sharedFlight.departTime ? (
                  <span dir="ltr" className="tabular-nums">
                    {t('وقت الذهاب:', 'Departure:')} {sharedFlight.departTime}
                  </span>
                ) : null}
                {sharedFlight.returnTime ? (
                  <span dir="ltr" className="tabular-nums">
                    {t('وقت العودة:', 'Return:')} {sharedFlight.returnTime}
                  </span>
                ) : null}
              </div>
              {sharedFlight.dates.length > 0 ? (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300">
                    {t('التواريخ المتوفرة:', 'Dates:')}
                  </span>
                  <div className="flex flex-wrap gap-1" dir="ltr">
                    {sharedFlight.dates.map((d, idx) => (
                      <span
                        key={idx}
                        className="tabular-nums rounded-md border border-sky-200 bg-white px-2 py-0.5 text-[11px] font-bold text-[#082653] dark:border-sky-800 dark:bg-slate-900 dark:text-sky-200"
                      >
                        {d}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Exact Bordered Excel Sheet Table */}
          {filteredEnriched.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center text-sm font-semibold text-slate-500 dark:border-slate-700 dark:bg-[#101c30]">
              {t('لا توجد فنادق مطابقة للبحث.', 'No matching hotels found.')}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-300 bg-white shadow-xs dark:border-slate-700 dark:bg-[#101c30]">
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3.5 py-2 text-[11px] font-bold text-slate-500 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-400">
                <span>
                  {t(
                    `الأسعار مطابقة تماماً لملف الإكسل (${filteredEnriched.length} فندق) — اضغط على أي صف لعرض كل المدد والتفاصيل`,
                    `Exact Excel prices (${filteredEnriched.length} hotels) — tap any row for all durations & details`
                  )}
                </span>
                {companyInfo.exchangeRate > 0 && conversionView !== 'exact' ? (
                  <span className="tabular-nums hidden sm:inline">
                    $100 = {formatIqdNumber(companyInfo.exchangeRate * 100)}
                  </span>
                ) : null}
              </div>

              <table className="w-full min-w-[980px] border-collapse text-start text-xs">
                <thead>
                  <tr className="text-white" style={{ backgroundColor: branding.primaryColor }}>
                    <th className="w-10 border border-white/15 px-2.5 py-2.5 text-center font-bold">#</th>
                    <th className="min-w-[220px] border border-white/15 px-3 py-2.5 text-start font-extrabold">
                      {t('اسم الفندق', 'Hotel Name')}
                    </th>
                    <th className="w-28 border border-white/15 px-2.5 py-2.5 text-start font-extrabold">
                      {t('الأيام والليالي', 'Days & Nights')}
                    </th>
                    {effectiveRole === 'admin' || effectiveRole === 'company' ? (
                      <>
                        <th className="w-28 border border-white/15 px-2.5 py-2.5 text-start font-extrabold">
                          {t('التسديد', 'Settlement')}
                        </th>
                        <th className="w-28 border border-white/15 px-2.5 py-2.5 text-start font-extrabold">
                          {t('المبيع', 'Selling')}
                        </th>
                        <th className="w-24 border border-white/15 px-2.5 py-2.5 text-start font-extrabold">
                          {t('السنكل', 'Single')}
                        </th>
                      </>
                    ) : effectiveRole === 'traveler' ? (
                      <>
                        <th className="w-28 border border-white/15 px-2.5 py-2.5 text-start font-extrabold">
                          {t('السعر', 'Price')}
                        </th>
                        <th className="w-24 border border-white/15 px-2.5 py-2.5 text-start font-extrabold">
                          {t('السنكل', 'Single')}
                        </th>
                      </>
                    ) : (
                      <th className="w-24 border border-white/15 px-2.5 py-2.5 text-start font-extrabold">
                        {t('السعر', 'Price')}
                      </th>
                    )}
                    <th className="w-32 border border-white/15 px-2.5 py-2.5 text-start font-extrabold">
                      {t('نوع الطيران', 'Airline')}
                    </th>
                    <th className="w-16 border border-white/15 px-2 py-2.5 text-center font-extrabold">
                      {t('الذهاب', 'Dep')}
                    </th>
                    <th className="w-16 border border-white/15 px-2 py-2.5 text-center font-extrabold">
                      {t('العودة', 'Ret')}
                    </th>
                    <th className="min-w-[140px] border border-white/15 px-2.5 py-2.5 text-start font-extrabold">
                      {t('التواريخ المتوفرة', 'Dates')}
                    </th>
                    <th className="w-16 border border-white/15 px-2 py-2.5 text-center font-extrabold">
                      {t('تفاصيل', 'More')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEnriched.map(({ group, meta, sheet }, index) => {
                    const isOpen = expandedId === group.id;
                    const colSpan =
                      effectiveRole === 'admin' || effectiveRole === 'company'
                        ? 11
                        : effectiveRole === 'traveler'
                        ? 10
                        : 9;
                    const datesPreview =
                      sheet.dates.length > 0
                        ? sheet.dates.slice(0, 2).join(' · ') +
                          (sheet.dates.length > 2 ? ` (+${sheet.dates.length - 2})` : '')
                        : '—';

                    return (
                      <Fragment key={group.id}>
                        <tr
                          onClick={() => setExpandedId((prev) => (prev === group.id ? null : group.id))}
                          className={`cursor-pointer transition ${
                            isOpen
                              ? 'bg-sky-50/80 dark:bg-sky-950/35'
                              : index % 2 === 1
                              ? 'bg-slate-50/60 hover:bg-sky-50/40 dark:bg-slate-900/25 dark:hover:bg-slate-800/50'
                              : 'bg-white hover:bg-sky-50/40 dark:bg-[#101c30] dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <td className="tabular-nums border border-slate-200 px-2.5 py-2.5 text-center font-bold text-slate-400 dark:border-slate-700/80">
                            {index + 1}
                          </td>
                          <td className="border border-slate-200 px-3 py-2.5 dark:border-slate-700/80">
                            <div className="font-extrabold leading-snug text-[#082653] dark:text-white">
                              {meta.displayTitle}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                              <span>{meta.subCategory}</span>
                              {sourceFilter === 'ALL' ? (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                  {t(getGroupSourceMeta(meta.source).shortAr, getGroupSourceMeta(meta.source).shortEn)}
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td className="border border-slate-200 px-2.5 py-2.5 font-semibold text-slate-700 dark:border-slate-700/80 dark:text-slate-200">
                            <div>{group.days || '—'}</div>
                            {sheet.durationRows.length > 1 ? (
                              <span className="mt-0.5 inline-block rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-[#082653] dark:bg-sky-950/70 dark:text-sky-300">
                                {t(`${sheet.durationRows.length} مدد`, `${sheet.durationRows.length} opts`)}
                              </span>
                            ) : null}
                          </td>
                          {effectiveRole === 'admin' || effectiveRole === 'company' ? (
                            <>
                              <td dir="ltr" className="tabular-nums border border-slate-200 px-2.5 py-2.5 dark:border-slate-700/80">
                                {renderExactExcelPrice(group.settlement, 'font-extrabold text-[#082653] dark:text-white')}
                              </td>
                              <td dir="ltr" className="tabular-nums border border-slate-200 px-2.5 py-2.5 dark:border-slate-700/80">
                                {renderExactExcelPrice(group.selling, 'font-extrabold text-blue-700 dark:text-sky-300')}
                              </td>
                              <td dir="ltr" className="tabular-nums border border-slate-200 px-2.5 py-2.5 dark:border-slate-700/80">
                                {renderExactExcelPrice(group.single, 'font-bold text-amber-800 dark:text-amber-300')}
                              </td>
                            </>
                          ) : effectiveRole === 'traveler' ? (
                            <>
                              <td dir="ltr" className="tabular-nums border border-slate-200 px-2.5 py-2.5 dark:border-slate-700/80">
                                {renderExactExcelPrice(
                                  group.traveler,
                                  'font-extrabold text-emerald-700 dark:text-emerald-300',
                                  t('عند الطلب', 'On request')
                                )}
                              </td>
                              <td dir="ltr" className="tabular-nums border border-slate-200 px-2.5 py-2.5 dark:border-slate-700/80">
                                {renderExactExcelPrice(group.travelerSingle, 'font-bold text-[#082653] dark:text-white')}
                              </td>
                            </>
                          ) : (
                            <td className="border border-slate-200 px-2.5 py-2.5 dark:border-slate-700/80">
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500">
                                <Lock className="h-3 w-3" />
                                {t('بعد الدخول', 'Sign in')}
                              </span>
                            </td>
                          )}
                          <td className="border border-slate-200 px-2.5 py-2.5 font-semibold text-slate-700 dark:border-slate-700/80 dark:text-slate-200">
                            {sheet.airline || '—'}
                          </td>
                          <td dir="ltr" className="tabular-nums border border-slate-200 px-2 py-2.5 text-center font-bold text-slate-700 dark:border-slate-700/80 dark:text-slate-200">
                            {sheet.departTime || '—'}
                          </td>
                          <td dir="ltr" className="tabular-nums border border-slate-200 px-2 py-2.5 text-center font-bold text-slate-700 dark:border-slate-700/80 dark:text-slate-200">
                            {sheet.returnTime || '—'}
                          </td>
                          <td dir="ltr" className="tabular-nums border border-slate-200 px-2.5 py-2.5 text-[11px] font-semibold text-slate-600 dark:border-slate-700/80 dark:text-slate-300">
                            {datesPreview}
                          </td>
                          <td className="border border-slate-200 px-2 py-2.5 text-center dark:border-slate-700/80">
                            <span
                              className={`inline-flex items-center justify-center rounded-lg px-2 py-1 text-[10px] font-extrabold transition ${
                                isOpen
                                  ? 'brand-primary-bg text-white'
                                  : 'bg-slate-100 text-[#082653] dark:bg-slate-800 dark:text-sky-300'
                              }`}
                            >
                              {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                            </span>
                          </td>
                        </tr>
                        {isOpen ? (
                          <tr className="bg-slate-50 dark:bg-slate-900/70">
                            <td colSpan={colSpan} className="border border-slate-200 p-4 dark:border-slate-700">
                              {renderExpandedDetails(group, meta, sheet)}
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
