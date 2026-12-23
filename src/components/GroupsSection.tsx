import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Building2,
  CalendarDays,
  Check,
  Compass,
  Copy,
  Edit3,
  ExternalLink,
  Hotel,
  Lock,
  LogIn,
  MapPin,
  Plus,
  Search,
  Sparkles,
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
  onEditGroup: (group: GroupRecord) => void;
  onDeleteGroup: (group: GroupRecord) => void;
  onSignIn: () => void;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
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
  onEditGroup,
  onDeleteGroup,
  onSignIn,
  onNotify,
}: GroupsSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const accentTextColor = getContrastingTextColor(branding.accentColor);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter((g) =>
      [g.title, g.destination, g.days, g.hotelName, g.extraTours, g.notes]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [groups, searchQuery]);

  const fmt = (raw: string, fallback = '—') =>
    formatPriceForDisplay(raw, currencyMode, companyInfo.exchangeRate, fallback);

  const handleCopy = async (
    group: GroupRecord,
    audience: 'admin' | 'company' | 'traveler' | 'public',
    suffix: string
  ) => {
    const text = formatGroupTextForAudience(group, audience, {
      currency: currencyMode,
      exchangeRate: companyInfo.exchangeRate,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(`${group.id}_${suffix}`);
      onNotify(
        audience === 'company'
          ? 'تم نسخ تفاصيل الكروب (تسديد ومبيع وسعر السنكل).'
          : audience === 'traveler'
          ? 'تم نسخ تفاصيل الكروب للمسافر.'
          : 'تم نسخ تفاصيل الكروب بنجاح.'
      );
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      onNotify('تعذّر النسخ التلقائي.', 'error');
    }
  };

  return (
    <section className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث عن كروب أو وجهة أو اسم فندق... مثال: اسطنبول، طرابزون، أربيل"
            aria-label="البحث عن كروب سياحي"
            className="w-full rounded-xl border border-slate-200 bg-white py-3 pr-10 pl-4 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#5479ac] focus:ring-2 focus:ring-[#082653]/10 dark:border-slate-700 dark:bg-[#101c30] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400 dark:focus:ring-sky-400/15"
          />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isAdmin ? (
            <button
              type="button"
              onClick={onAddGroup}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 py-3 text-sm font-bold transition hover:opacity-90 sm:flex-initial"
              style={{ backgroundColor: branding.accentColor, color: accentTextColor }}
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>إضافة كروب</span>
            </button>
          ) : !hasUser ? (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 py-3 text-sm font-bold transition hover:opacity-90 sm:flex-initial"
              style={{ backgroundColor: branding.accentColor, color: accentTextColor }}
            >
              <LogIn className="h-4 w-4 shrink-0" />
              <span>سجّل لعرض الأسعار</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Status & Currency Toggle */}
      <div className="flex flex-col items-start gap-2 text-xs text-slate-500 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-2">
          <span className="tabular-nums font-medium">
            {loading ? 'جاري تحميل الكروبات...' : `${filteredGroups.length} كروب معروض`}
          </span>
          {searchQuery.trim() && !loading ? (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="cursor-pointer font-semibold text-slate-700 underline-offset-4 hover:underline dark:text-slate-200"
              >
                مسح البحث
              </button>
            </>
          ) : null}
        </div>

        {companyInfo.exchangeRate > 0 ? (
          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-[#101c30]">
            <ArrowLeftRight className="mr-1.5 h-3.5 w-3.5 text-slate-400" />
            <button
              type="button"
              onClick={() => onChangeCurrency('USD')}
              className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                currencyMode === 'USD'
                  ? 'brand-primary-bg text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              دولار ($)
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
              عراقي (د.ع)
            </button>
            <span className="tabular-nums hidden px-2 text-[11px] text-slate-400 sm:inline dark:text-slate-500">
              100$ = {formatIqdNumber(companyInfo.exchangeRate * 100)}
            </span>
          </div>
        ) : null}
      </div>

      {/* Groups Cards */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2].map((n) => (
            <div key={n} className="h-56 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800/70" />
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
              ? 'لا توجد كروبات مطابقة لبحثك.'
              : 'لا توجد كروبات سياحية مضافة حالياً.'}
          </p>
          {isAdmin && !searchQuery.trim() ? (
            <button
              type="button"
              onClick={onAddGroup}
              className="brand-primary-bg mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold text-white transition hover:opacity-90"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة أول كروب سياحي</span>
            </button>
          ) : null}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredGroups.map((group) => {
            const hotelSearchUrl = group.hotelName
              ? buildGoogleSearchHotelUrl(group.hotelName, group.destination)
              : '';
            const hasMapUrl = isSafeHttpUrl(group.hotelLocationUrl);
            const extraTourLines = group.extraTours
              ? group.extraTours
                  .split('\n')
                  .map((l) => l.trim())
                  .filter(Boolean)
              : [];

            return (
              <article
                key={group.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-[#101c30]"
              >
                <div className="space-y-4">
                  {/* Title & Days */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-display text-lg font-extrabold leading-snug text-[#082653] dark:text-white">
                        {group.title}
                      </h3>
                      {group.destination ? (
                        <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                          {group.destination}
                        </p>
                      ) : null}
                    </div>
                    {group.days ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-[#082653] dark:bg-slate-800 dark:text-sky-300">
                        <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                        <span>{group.days}</span>
                      </span>
                    ) : null}
                  </div>

                  {/* Role-gated Pricing */}
                  {effectiveRole === 'admin' ? (
                    <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/50">
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            تسديد
                          </div>
                          <div className="tabular-nums mt-0.5 text-sm font-extrabold text-[#082653] sm:text-base dark:text-white">
                            {fmt(group.settlement).primary}
                          </div>
                          {fmt(group.settlement).secondary ? (
                            <div className="tabular-nums text-[10px] text-slate-500 dark:text-slate-400">
                              {fmt(group.settlement).secondary}
                            </div>
                          ) : null}
                        </div>

                        <div>
                          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            مبيع
                          </div>
                          <div className="tabular-nums mt-0.5 text-sm font-extrabold text-blue-800 sm:text-base dark:text-sky-300">
                            {fmt(group.selling).primary}
                          </div>
                          {fmt(group.selling).secondary ? (
                            <div className="tabular-nums text-[10px] text-slate-500 dark:text-slate-400">
                              {fmt(group.selling).secondary}
                            </div>
                          ) : null}
                        </div>

                        <div>
                          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            سعر السنكل
                          </div>
                          <div className="tabular-nums mt-0.5 text-sm font-extrabold text-amber-800 sm:text-base dark:text-amber-300">
                            {fmt(group.single).primary}
                          </div>
                          {fmt(group.single).secondary ? (
                            <div className="tabular-nums text-[10px] text-slate-500 dark:text-slate-400">
                              {fmt(group.single).secondary}
                            </div>
                          ) : null}
                        </div>
                      </div>

                      {group.traveler || group.travelerSingle || group.adminCost ? (
                        <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-200/70 pt-2 text-[11px] text-slate-600 dark:border-slate-700/70 dark:text-slate-300">
                          {group.traveler ? (
                            <span className="tabular-nums">
                              سعر المسافر:{' '}
                              <strong className="text-emerald-700 dark:text-emerald-400">
                                {fmt(group.traveler).primary}
                              </strong>
                            </span>
                          ) : null}
                          {group.travelerSingle ? (
                            <span className="tabular-nums">
                              سنكل المسافر: <strong>{fmt(group.travelerSingle).primary}</strong>
                            </span>
                          ) : null}
                          {group.adminCost ? (
                            <span className="tabular-nums">
                              تكلفة خاصة: <strong>{fmt(group.adminCost).primary}</strong>
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  ) : effectiveRole === 'company' ? (
                    // Deliberately labeled تسديد / مبيع / سعر السنكل without mentioning "للشركات"
                    <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/50">
                      <div>
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          تسديد
                        </div>
                        <div className="tabular-nums mt-0.5 text-sm font-extrabold text-[#082653] sm:text-base dark:text-white">
                          {fmt(group.settlement).primary}
                        </div>
                        {fmt(group.settlement).secondary ? (
                          <div className="tabular-nums text-[10px] text-slate-500 dark:text-slate-400">
                            {fmt(group.settlement).secondary}
                          </div>
                        ) : null}
                      </div>
                      <div>
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          مبيع
                        </div>
                        <div className="tabular-nums mt-0.5 text-sm font-extrabold text-blue-800 sm:text-base dark:text-sky-300">
                          {fmt(group.selling).primary}
                        </div>
                        {fmt(group.selling).secondary ? (
                          <div className="tabular-nums text-[10px] text-slate-500 dark:text-slate-400">
                            {fmt(group.selling).secondary}
                          </div>
                        ) : null}
                      </div>
                      <div>
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          سعر السنكل
                        </div>
                        <div className="tabular-nums mt-0.5 text-sm font-extrabold text-amber-800 sm:text-base dark:text-amber-300">
                          {fmt(group.single).primary}
                        </div>
                        {fmt(group.single).secondary ? (
                          <div className="tabular-nums text-[10px] text-slate-500 dark:text-slate-400">
                            {fmt(group.single).secondary}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ) : effectiveRole === 'traveler' ? (
                    <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/50">
                      <div>
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          السعر
                        </div>
                        <div className="tabular-nums mt-0.5 text-lg font-extrabold text-emerald-700 dark:text-emerald-300">
                          {fmt(group.traveler, 'يُحدد عند الطلب').primary}
                        </div>
                        {fmt(group.traveler).secondary ? (
                          <div className="tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                            {fmt(group.traveler).secondary}
                          </div>
                        ) : null}
                      </div>
                      {group.travelerSingle ? (
                        <div>
                          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            سعر السنكل
                          </div>
                          <div className="tabular-nums mt-0.5 text-lg font-extrabold text-[#082653] dark:text-white">
                            {fmt(group.travelerSingle).primary}
                          </div>
                          {fmt(group.travelerSingle).secondary ? (
                            <div className="tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                              {fmt(group.travelerSingle).secondary}
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1.5">
                        <Lock className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {effectiveRole === 'blocked'
                            ? 'تم إيقاف عرض الأسعار لهذا الحساب.'
                            : 'الأسعار تظهر بعد تسجيل الدخول.'}
                        </span>
                      </span>
                      {!hasUser ? (
                        <button
                          type="button"
                          onClick={onSignIn}
                          className="brand-primary-bg cursor-pointer rounded-lg px-3 py-1 text-[11px] font-semibold text-white"
                        >
                          دخول
                        </button>
                      ) : null}
                    </div>
                  )}

                  {/* Hotel (clickable Google Search) & Location (Google Maps) */}
                  {group.hotelName || hasMapUrl ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {group.hotelName ? (
                        <a
                          href={hotelSearchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="اضغط للبحث عن الفندق في Google"
                          className="inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs font-bold text-[#082653] transition hover:bg-blue-100 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300 dark:hover:bg-sky-950/70"
                        >
                          <Hotel className="h-4 w-4 shrink-0" />
                          <span className="truncate">{group.hotelName}</span>
                          <Search className="h-3.5 w-3.5 shrink-0 opacity-70" />
                        </a>
                      ) : null}

                      {hasMapUrl ? (
                        <a
                          href={group.hotelLocationUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          <MapPin className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <span>موقع الفندق</span>
                          <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
                        </a>
                      ) : null}
                    </div>
                  ) : null}

                  {/* Extra Tours */}
                  {extraTourLines.length > 0 ? (
                    <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                      <div className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-[#082653] dark:text-sky-300">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>جولات إضافية</span>
                      </div>
                      <ul className="space-y-1 text-xs leading-6 text-slate-700 sm:text-sm dark:text-slate-200">
                        {extraTourLines.map((line, i) => (
                          <li key={`${i}-${line.slice(0, 12)}`} className="flex items-start gap-2">
                            <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {/* Notes */}
                  {group.notes ? (
                    <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                      <p className="whitespace-pre-line text-xs leading-6 text-slate-600 sm:text-sm dark:text-slate-300">
                        {group.notes}
                      </p>
                    </div>
                  ) : null}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  {effectiveRole === 'admin' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleCopy(group, 'company', 'co')}
                        className="brand-primary-bg inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white transition hover:opacity-90 sm:flex-initial"
                      >
                        {copiedKey === `${group.id}_co` ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Building2 className="h-3.5 w-3.5" />
                        )}
                        <span>نسخ (تسديد ومبيع)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopy(group, 'traveler', 'tr')}
                        className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition hover:opacity-90 sm:flex-initial"
                        style={{ backgroundColor: branding.accentColor, color: accentTextColor }}
                      >
                        {copiedKey === `${group.id}_tr` ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <UserCheck className="h-3.5 w-3.5" />
                        )}
                        <span>نسخ للمسافر</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopy(group, 'admin', 'adm')}
                        className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        title="نسخ كل البيانات مع التكلفة الخاصة"
                      >
                        {copiedKey === `${group.id}_adm` ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onEditGroup(group)}
                        className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>تعديل</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteGroup(group)}
                        className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 dark:border-red-900/60 dark:bg-slate-800 dark:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>حذف</span>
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
                      className="brand-primary-bg inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 sm:w-auto"
                    >
                      {copiedKey === `${group.id}_self` ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                      <span>{copiedKey === `${group.id}_self` ? 'تم النسخ' : 'نسخ تفاصيل الكروب'}</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
