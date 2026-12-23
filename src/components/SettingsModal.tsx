import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowLeftRight,
  Ban,
  Building2,
  Check,
  Copy,
  Download,
  ImagePlus,
  Lock,
  MapPin,
  Monitor,
  Moon,
  Palette,
  Phone,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import {
  COLOR_PALETTES,
  DEFAULT_BRANDING,
  DEFAULT_LOGO_PATH,
  FIELD_LIMITS,
  LEGACY_EXPORT_COMMAND,
  compressLogoImage,
  darkenHex,
  formatIqdNumber,
  getContrastingTextColor,
  normalizeArabicDigits,
  normalizeMapUrl,
  type BannerAd,
  type BannerDraftInput,
  type BrandingSettings,
  type ClientProfile,
  type ClientRole,
  type CompanyPhone,
  type CompanySettings,
  type ThemeMode,
} from '../lib/constants';
import { getClientRoleLabel, getPaletteLabel, useLanguage } from '../lib/i18n';
import { BannerManager } from './BannerManager';

export type SettingsTab = 'appearance' | 'branding' | 'company' | 'banners' | 'clients' | 'data';

interface SettingsModalProps {
  open: boolean;
  initialTab: SettingsTab;
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  branding: BrandingSettings;
  companyInfo: CompanySettings;
  banners: BannerAd[];
  isAdmin: boolean;
  savingBranding: boolean;
  savingCompanyInfo: boolean;
  savingBanner: boolean;
  importingData: boolean;
  visaCount: number;
  legacyPriceCount: number;
  migratingLegacy: boolean;
  clients: ClientProfile[];
  loadingClients: boolean;
  updatingClientUid: string | null;
  onClose: () => void;
  onSaveBranding: (next: BrandingSettings) => Promise<void>;
  onSaveCompanyInfo: (next: CompanySettings) => Promise<void>;
  onSaveBanner: (draft: BannerDraftInput, editingId?: string) => Promise<void>;
  onToggleBannerActive: (banner: BannerAd) => Promise<void>;
  onMoveBanner: (bannerId: string, direction: 'up' | 'down') => Promise<void>;
  onDeleteBanner: (bannerId: string) => Promise<void>;
  onExportJson: () => void;
  onImportJson: (file: File) => Promise<void>;
  onMigrateLegacyPrices: () => Promise<void>;
  onCopyRoleLink: (audience: 'company' | 'traveler') => Promise<void>;
  onUpdateClient: (uid: string, role: ClientRole, commissionNote: string) => Promise<void>;
  onDeleteClient: (uid: string) => Promise<void>;
  onAdminSignIn: () => Promise<void>;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
}

export function SettingsModal({
  open,
  initialTab,
  themeMode,
  onChangeTheme,
  branding,
  companyInfo,
  banners,
  isAdmin,
  savingBranding,
  savingCompanyInfo,
  savingBanner,
  importingData,
  visaCount,
  legacyPriceCount,
  migratingLegacy,
  clients,
  loadingClients,
  updatingClientUid,
  onClose,
  onSaveBranding,
  onSaveCompanyInfo,
  onSaveBanner,
  onToggleBannerActive,
  onMoveBanner,
  onDeleteBanner,
  onExportJson,
  onImportJson,
  onMigrateLegacyPrices,
  onCopyRoleLink,
  onUpdateClient,
  onDeleteClient,
  onAdminSignIn,
  onNotify,
}: SettingsModalProps) {
  const { lang, isEn, t } = useLanguage();
  const iqdUnit = isEn ? 'IQD' : 'د.ع';
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [draft, setDraft] = useState<BrandingSettings>(branding);
  const [companyDraft, setCompanyDraft] = useState<CompanySettings>(companyInfo);
  const [rateUnit, setRateUnit] = useState<'100' | '1'>('100');
  const [rateInput, setRateInput] = useState('');
  const [compressingLogo, setCompressingLogo] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [clientFilter, setClientFilter] = useState<'all' | ClientRole>('all');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const logoInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      const restricted =
        !isAdmin &&
        (initialTab === 'clients' || initialTab === 'company' || initialTab === 'banners');
      setTab(restricted ? 'appearance' : initialTab);
      setDraft(branding);
      setCompanyDraft(companyInfo);
      setRateUnit('100');
      setRateInput(
        companyInfo.exchangeRate > 0 ? String(Math.round(companyInfo.exchangeRate * 100)) : ''
      );
      setCopiedCmd(false);
    }
  }, [open, initialTab, branding, companyInfo, isAdmin]);

  useEffect(() => {
    if (!open) return;
    setNoteDrafts((prev) => {
      const next = { ...prev };
      for (const c of clients) {
        if (next[c.uid] === undefined) {
          next[c.uid] = c.commissionNote || '';
        }
      }
      return next;
    });
  }, [open, clients]);

  if (!open) return null;

  const handleLogoFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify(
        t('يرجى اختيار ملف صورة صالح (PNG أو JPG أو WebP).', 'Please choose a valid image file (PNG, JPG, or WebP).'),
        'error'
      );
      return;
    }
    setCompressingLogo(true);
    try {
      const dataUrl = await compressLogoImage(file);
      setDraft((prev) => ({ ...prev, logoDataUrl: dataUrl }));
      onNotify(
        t(
          'تم تجهيز الشعار الجديد. اضغط «حفظ ومزامنة للجميع» لتطبيقه.',
          'New logo is ready. Press "Save & Sync for Everyone" to apply it.'
        )
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('تعذّر معالجة الصورة.', 'Failed to process image.'), 'error');
    } finally {
      setCompressingLogo(false);
    }
  };

  const handleJsonFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await onImportJson(file);
  };

  const handleCopyLegacyCmd = async () => {
    try {
      await navigator.clipboard.writeText(LEGACY_EXPORT_COMMAND);
      setCopiedCmd(true);
      onNotify(t('تم نسخ أمر الاستخراج.', 'Export command copied.'));
      setTimeout(() => setCopiedCmd(false), 2500);
    } catch {
      onNotify(
        t('تعذّر النسخ التلقائي. انسخ الأمر يدوياً من المربع.', 'Auto-copy failed. Please copy the command manually from the box.'),
        'error'
      );
    }
  };

  const pendingCount = clients.filter((c) => c.role === 'pending').length;
  const filteredClients =
    clientFilter === 'all' ? clients : clients.filter((c) => c.role === clientFilter);

  const previewDeep = darkenHex(draft.primaryColor, 0.65);
  const previewLogo = draft.logoDataUrl || DEFAULT_LOGO_PATH;
  const accentTextColor = getContrastingTextColor(draft.accentColor);

  const tabBtnClass = (active: boolean) =>
    `cursor-pointer rounded-lg px-2.5 py-2 text-center text-xs font-semibold leading-tight transition sm:flex-1 sm:whitespace-nowrap sm:text-sm ${
      active
        ? 'bg-white text-slate-900 shadow-sm dark:bg-[#101c30] dark:text-white'
        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
    }`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/60 p-2.5 backdrop-blur-[2px] sm:p-4 sm:py-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (
          e.target === e.currentTarget &&
          !savingBranding &&
          !savingCompanyInfo &&
          !importingData &&
          !migratingLegacy
        ) {
          onClose();
        }
      }}
    >
      <div className="my-auto w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:p-6 dark:border-slate-700 dark:bg-[#101c30]">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 id="settings-modal-title" className="font-display text-lg font-bold text-[#082653] dark:text-white">
            {t('الإعدادات والبيانات', 'Settings & Data')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('إغلاق', 'Close')}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 sm:mb-6 sm:flex sm:flex-wrap dark:bg-slate-800/80">
          <button type="button" onClick={() => setTab('appearance')} className={tabBtnClass(tab === 'appearance')}>
            {t('المظهر', 'Appearance')}
          </button>
          <button type="button" onClick={() => setTab('branding')} className={tabBtnClass(tab === 'branding')}>
            {t('الهوية واللوغو', 'Branding')}
          </button>
          {isAdmin ? (
            <button type="button" onClick={() => setTab('company')} className={tabBtnClass(tab === 'company')}>
              {t('الشركة والدولار', 'Company & USD')}
            </button>
          ) : null}
          {isAdmin ? (
            <button type="button" onClick={() => setTab('banners')} className={tabBtnClass(tab === 'banners')}>
              {t('الإعلانات والصور', 'Banners')}
            </button>
          ) : null}
          {isAdmin ? (
            <button type="button" onClick={() => setTab('clients')} className={tabBtnClass(tab === 'clients')}>
              {pendingCount > 0
                ? t(`العملاء (${pendingCount})`, `Clients (${pendingCount})`)
                : t('العملاء والشركات', 'Clients')}
            </button>
          ) : null}
          <button type="button" onClick={() => setTab('data')} className={tabBtnClass(tab === 'data')}>
            {isAdmin ? t('المشاركة والبيانات', 'Share & Data') : t('النسخ الاحتياطي', 'Backup')}
          </button>
        </div>

        {/* Appearance Tab */}
        {tab === 'appearance' ? (
          <div className="space-y-4">
            <p className="text-sm leading-7 text-slate-600 dark:text-slate-300">
              {t(
                'اختر وضع العرض المناسب لك على هذا الجهاز. هذا الاختيار خاص بمتصفحك ولا يغيّر المظهر عند الآخرين.',
                'Choose your preferred display theme on this device. This applies only to your browser and does not affect other users.'
              )}
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                { id: 'light' as ThemeMode, label: t('وضع نهاري', 'Light Mode'), desc: t('خلفية فاتحة واضحة', 'Bright and clear background'), Icon: Sun },
                { id: 'dark' as ThemeMode, label: t('وضع ليلي', 'Dark Mode'), desc: t('مريح للعين بالإضاءة الخافتة', 'Comfortable in low light'), Icon: Moon },
                { id: 'system' as ThemeMode, label: t('حسب النظام', 'System'), desc: t('يتبع إعدادات جهازك تلقائياً', 'Follows your device theme'), Icon: Monitor },
              ].map(({ id, label, desc, Icon }) => {
                const active = themeMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeTheme(id)}
                    className={`flex cursor-pointer flex-col items-start gap-2.5 rounded-xl border p-4 text-start transition ${
                      active
                        ? 'border-[var(--brand-primary)] bg-slate-50 ring-1 ring-[var(--brand-primary)]/20 dark:border-sky-400 dark:bg-slate-800/80 dark:ring-sky-400/20'
                        : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <Icon className="h-5 w-5 text-slate-700 dark:text-slate-200" />
                      {active ? <Check className="h-4 w-4 text-[var(--brand-primary)] dark:text-sky-400" /> : null}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">{label}</div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Branding Tab */}
        {tab === 'branding' ? (
          <div className="space-y-5">
            <div
              className="flex items-center justify-between gap-4 rounded-xl p-4 text-white"
              style={{ background: `linear-gradient(130deg, ${previewDeep}, ${draft.primaryColor})` }}
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <img
                  src={previewLogo}
                  alt={t('معاينة الشعار', 'Logo preview')}
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 shrink-0 rounded-xl bg-black/20 object-contain p-1"
                />
                <div className="min-w-0">
                  <div className="font-display truncate text-base font-bold">{draft.brandTitle || 'Safir Visa AI'}</div>
                  <div className="truncate text-xs text-white/80">{draft.brandSubtitle}</div>
                </div>
              </div>
              <span
                className="shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold"
                style={{ backgroundColor: draft.accentColor, color: accentTextColor }}
              >
                {t('إضافة فيزا', 'Add Visa')}
              </span>
            </div>

            {!isAdmin ? (
              <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                <div className="flex items-center gap-2.5">
                  <Lock className="h-4 w-4 shrink-0" />
                  <span>
                    {t(
                      'تغيير اللوغو والألوان للجميع متاح فقط بعد تسجيل دخول الإدارة.',
                      'Changing the logo and colors for everyone is only available after Admin sign-in.'
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onAdminSignIn}
                  className="shrink-0 cursor-pointer rounded-lg bg-amber-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-amber-800 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400"
                >
                  {t('دخول الإدارة', 'Admin Sign In')}
                </button>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {t('اسم التطبيق / العلامة', 'App / Brand Name')}
                </label>
                <input
                  disabled={!isAdmin}
                  maxLength={FIELD_LIMITS.brandTitle}
                  value={draft.brandTitle}
                  onChange={(e) => setDraft((prev) => ({ ...prev, brandTitle: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#5479ac] disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {t('الوصف الفرعي', 'Subtitle')}
                </label>
                <input
                  disabled={!isAdmin}
                  maxLength={FIELD_LIMITS.brandSubtitle}
                  value={draft.brandSubtitle}
                  onChange={(e) => setDraft((prev) => ({ ...prev, brandSubtitle: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#5479ac] disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {t('شعار الشركة (اللوغو)', 'Company Logo')}
                </span>
                <span className="text-xs text-slate-400">
                  {t('يتم ضغطه تلقائياً ليبقى مجانياً وسريعاً', 'Auto-compressed to stay fast and free')}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoFile}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={!isAdmin || compressingLogo}
                  onClick={() => logoInputRef.current?.click()}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <ImagePlus className="h-4 w-4" />
                  {compressingLogo
                    ? t('جاري تجهيز الشعار...', 'Preparing logo...')
                    : t('رفع شعار جديد', 'Upload New Logo')}
                </button>
                <button
                  type="button"
                  disabled={!isAdmin || !draft.logoDataUrl}
                  onClick={() => setDraft((prev) => ({ ...prev, logoDataUrl: '' }))}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t('الشعار الافتراضي', 'Default Logo')}
                </button>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <Palette className="h-4 w-4" />
                <span>{t('ألوان الهوية البصرية', 'Brand Color Palette')}</span>
              </div>
              <div className="mb-4 flex flex-wrap gap-2">
                {COLOR_PALETTES.map((p) => {
                  const selected =
                    draft.primaryColor.toLowerCase() === p.primaryColor.toLowerCase() &&
                    draft.accentColor.toLowerCase() === p.accentColor.toLowerCase();
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={!isAdmin}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          primaryColor: p.primaryColor,
                          accentColor: p.accentColor,
                        }))
                      }
                      className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${
                        selected
                          ? 'border-slate-900 bg-slate-50 text-slate-900 dark:border-sky-400 dark:bg-slate-800 dark:text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      <span className="flex items-center gap-1">
                        <span className="inline-block h-3.5 w-3.5 rounded-sm" style={{ backgroundColor: p.primaryColor }} />
                        <span className="inline-block h-3.5 w-3.5 rounded-sm" style={{ backgroundColor: p.accentColor }} />
                      </span>
                      <span>{getPaletteLabel(p.id, p.name, lang)}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200">
                  <span>{t('اللون الأساسي', 'Primary Color')}</span>
                  <span className="flex items-center gap-2">
                    <span className="tabular-nums text-slate-500 dark:text-slate-400" dir="ltr">
                      {draft.primaryColor}
                    </span>
                    <input
                      type="color"
                      disabled={!isAdmin}
                      value={draft.primaryColor}
                      onChange={(e) => setDraft((prev) => ({ ...prev, primaryColor: e.target.value }))}
                      className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0 disabled:opacity-50"
                    />
                  </span>
                </label>

                <label className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200">
                  <span>{t('اللون المساعد (الأزرار)', 'Accent Color (Buttons)')}</span>
                  <span className="flex items-center gap-2">
                    <span className="tabular-nums text-slate-500 dark:text-slate-400" dir="ltr">
                      {draft.accentColor}
                    </span>
                    <input
                      type="color"
                      disabled={!isAdmin}
                      value={draft.accentColor}
                      onChange={(e) => setDraft((prev) => ({ ...prev, accentColor: e.target.value }))}
                      className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0 disabled:opacity-50"
                    />
                  </span>
                </label>
              </div>
            </div>

            {isAdmin ? (
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  disabled={savingBranding}
                  onClick={() => setDraft(DEFAULT_BRANDING)}
                  className="cursor-pointer text-xs font-semibold text-slate-500 underline-offset-4 hover:text-slate-800 hover:underline dark:text-slate-400 dark:hover:text-slate-200"
                >
                  {t('استعادة ألوان وهوية سفير بغداد الافتراضية', 'Restore default Safir Baghdad colors & branding')}
                </button>
                <button
                  type="button"
                  disabled={savingBranding || compressingLogo}
                  onClick={() => onSaveBranding(draft)}
                  className="brand-primary-bg cursor-pointer rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                >
                  {savingBranding ? t('جاري المزامنة...', 'Syncing...') : t('حفظ ومزامنة للجميع', 'Save & Sync for Everyone')}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Company Info & Daily USD Exchange Rate Tab (Admin Only) */}
        {tab === 'company' && isAdmin ? (() => {
          const parsedRateRaw = Number.parseFloat(
            normalizeArabicDigits(rateInput).replace(/,/g, '').trim()
          );
          const computedRatePerUsd =
            Number.isFinite(parsedRateRaw) && parsedRateRaw > 0
              ? rateUnit === '100'
                ? parsedRateRaw / 100
                : parsedRateRaw
              : 0;

          const handleToggleRateUnit = (nextUnit: '100' | '1') => {
            if (nextUnit === rateUnit) return;
            if (computedRatePerUsd > 0) {
              setRateInput(
                nextUnit === '100'
                  ? String(Math.round(computedRatePerUsd * 100))
                  : String(Number(computedRatePerUsd.toFixed(2)))
              );
            }
            setRateUnit(nextUnit);
          };

          const handleAddPhone = () => {
            if (companyDraft.phones.length >= FIELD_LIMITS.maxPhones) {
              onNotify(
                t(
                  `يمكن إضافة حتى ${FIELD_LIMITS.maxPhones} أرقام كحد أقصى.`,
                  `You can add up to ${FIELD_LIMITS.maxPhones} phone numbers maximum.`
                ),
                'error'
              );
              return;
            }
            setCompanyDraft((prev) => ({
              ...prev,
              phones: [...prev.phones, { label: '', number: '' }],
            }));
          };

          const handleUpdatePhone = (idx: number, field: keyof CompanyPhone, value: string) => {
            setCompanyDraft((prev) => ({
              ...prev,
              phones: prev.phones.map((item, i) => (i === idx ? { ...item, [field]: value } : item)),
            }));
          };

          const handleRemovePhone = (idx: number) => {
            setCompanyDraft((prev) => ({
              ...prev,
              phones: prev.phones.filter((_, i) => i !== idx),
            }));
          };

          const handleSaveCompany = async () => {
            const cleanedPhones = companyDraft.phones
              .map((p) => ({
                label: p.label.trim().slice(0, FIELD_LIMITS.phoneLabel),
                number: normalizeArabicDigits(p.number).trim().slice(0, FIELD_LIMITS.phoneNumber),
              }))
              .filter((p) => p.number.length >= 3);

            const normalizedUrl = normalizeMapUrl(companyDraft.locationUrl);
            if (normalizedUrl && !/^https?:\/\/[^\s]+$/i.test(normalizedUrl)) {
              onNotify(
                t(
                  'رابط موقع الشركة غير صالح. يرجى لصق رابط Google Maps يبدأ بـ https://',
                  'Invalid company location URL. Please paste a Google Maps link starting with https://'
                ),
                'error'
              );
              return;
            }

            if (computedRatePerUsd > FIELD_LIMITS.maxExchangeRate) {
              onNotify(
                t(
                  'قيمة سعر الدولار مرتفعة جداً. يرجى التحقق من الرقم المدخل.',
                  'USD exchange rate is too high. Please check the entered number.'
                ),
                'error'
              );
              return;
            }

            const rateChanged = Math.abs(computedRatePerUsd - companyInfo.exchangeRate) > 0.001;
            const todayStamp = new Date().toLocaleDateString('en-CA');

            await onSaveCompanyInfo({
              locationUrl: normalizedUrl,
              locationLabel: companyDraft.locationLabel.trim().slice(0, FIELD_LIMITS.locationLabel),
              phones: cleanedPhones.slice(0, FIELD_LIMITS.maxPhones),
              exchangeRate: computedRatePerUsd > 0 ? Number(computedRatePerUsd.toFixed(4)) : 0,
              rateUpdatedDate:
                computedRatePerUsd > 0
                  ? rateChanged || !companyInfo.rateUpdatedDate
                    ? todayStamp
                    : companyInfo.rateUpdatedDate
                  : '',
            });
          };

          return (
            <div className="space-y-5">
              {/* Daily Exchange Rate */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-900/50">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#082653] dark:text-white">
                    <ArrowLeftRight className="h-4 w-4 text-[var(--brand-primary)] dark:text-sky-400" />
                    <span>{t('سعر صرف الدولار اليومي (USD ⇄ IQD)', 'Daily USD Exchange Rate (USD ⇄ IQD)')}</span>
                  </div>
                  <div className="flex rounded-lg bg-slate-200/70 p-0.5 text-[11px] font-bold dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => handleToggleRateUnit('100')}
                      className={`cursor-pointer rounded-md px-2.5 py-1 transition ${
                        rateUnit === '100'
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101c30] dark:text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {t('لكل 100 دولار', 'Per $100')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleRateUnit('1')}
                      className={`cursor-pointer rounded-md px-2.5 py-1 transition ${
                        rateUnit === '1'
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101c30] dark:text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {t('لكل 1 دولار', 'Per $1')}
                    </button>
                  </div>
                </div>

                <p className="mb-3 text-xs leading-6 text-slate-500 dark:text-slate-400">
                  {t(
                    'حدّث سعر الدولار يومياً حتى يكدر المسافر أو الشركة يحوّلون جميع الأسعار من الدولار إلى الدينار العراقي تلقائياً.',
                    'Update the USD rate daily so travelers and partners can convert all prices from USD to IQD automatically.'
                  )}
                </p>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={rateInput}
                      onChange={(e) => setRateInput(e.target.value)}
                      placeholder={
                        rateUnit === '100'
                          ? t('مثال: 150000', 'e.g., 150000')
                          : t('مثال: 1500', 'e.g., 1500')
                      }
                      className="tabular-nums w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 ps-3.5 pe-14 text-sm font-bold text-slate-900 outline-none focus:border-[#5479ac] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                    <span className="pointer-events-none absolute top-1/2 end-3 -translate-y-1/2 text-xs font-semibold text-slate-400">
                      {iqdUnit}
                    </span>
                  </div>
                  {rateInput ? (
                    <button
                      type="button"
                      onClick={() => setRateInput('')}
                      className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      {t('إيقاف التحويل', 'Disable Conversion')}
                    </button>
                  ) : null}
                </div>

                {computedRatePerUsd > 0 ? (
                  <div className="tabular-nums mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <span>1$ = {formatIqdNumber(computedRatePerUsd)} {iqdUnit}</span>
                    <span aria-hidden="true">·</span>
                    <span>100$ = {formatIqdNumber(computedRatePerUsd * 100)} {iqdUnit}</span>
                    {companyInfo.rateUpdatedDate ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-normal text-slate-500 dark:text-slate-400">
                          {t(`آخر تحديث: ${companyInfo.rateUpdatedDate}`, `Updated: ${companyInfo.rateUpdatedDate}`)}
                        </span>
                      </>
                    ) : null}
                  </div>
                ) : (
                  <div className="mt-2 text-xs text-slate-400 dark:text-slate-500">
                    {t(
                      'اتركه فارغاً إذا ما تريد تفعيل التحويل للدينار العراقي حالياً.',
                      'Leave empty if you do not want to enable IQD conversion right now.'
                    )}
                  </div>
                )}
              </div>

              {/* Company Location */}
              <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="mb-3 flex items-center gap-2 text-sm font-bold text-[#082653] dark:text-white">
                  <MapPin className="h-4 w-4 text-[var(--brand-primary)] dark:text-sky-400" />
                  <span>{t('موقع الشركة (رابط مباشر)', 'Company Location (Direct Link)')}</span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {t('وصف العنوان (اختياري)', 'Address Label (optional)')}
                    </label>
                    <input
                      maxLength={FIELD_LIMITS.locationLabel}
                      value={companyDraft.locationLabel}
                      onChange={(e) =>
                        setCompanyDraft((prev) => ({ ...prev, locationLabel: e.target.value }))
                      }
                      placeholder={t('مثال: بغداد - الكرادة - شارع ...', 'e.g., Baghdad - Karrada - St...')}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#5479ac] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {t('رابط Google Maps', 'Google Maps Link')}
                    </label>
                    <input
                      dir="ltr"
                      maxLength={FIELD_LIMITS.locationUrl}
                      value={companyDraft.locationUrl}
                      onChange={(e) =>
                        setCompanyDraft((prev) => ({ ...prev, locationUrl: e.target.value }))
                      }
                      placeholder="https://maps.google.com/..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#5479ac] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>

              {/* Company Phone Numbers */}
              <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#082653] dark:text-white">
                    <Phone className="h-4 w-4 text-[var(--brand-primary)] dark:text-sky-400" />
                    <span>{t('أرقام الشركة (اتصال + واتساب)', 'Company Numbers (Call + WhatsApp)')}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddPhone}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t('إضافة رقم', 'Add Number')}
                  </button>
                </div>
                <p className="mb-3 text-xs leading-6 text-slate-500 dark:text-slate-400">
                  {isEn ? (
                    <>
                      When a customer taps any number in "Company Info", they can choose between a <strong>phone call</strong> or <strong>direct WhatsApp</strong> (Iraqi numbers like <span dir="ltr">0770...</span> convert automatically to <span dir="ltr">+964</span>).
                    </>
                  ) : (
                    <>
                      من يضغط الزبون على أي رقم بزر «معلومات الشركة» راح يخيره بين <strong>اتصال هاتفي</strong> أو <strong>واتساب مباشر</strong> (الأرقام العراقية مثل <span dir="ltr">0770...</span> تتحول تلقائياً لـ <span dir="ltr">+964</span>).
                    </>
                  )}
                </p>

                {companyDraft.phones.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 px-4 py-5 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    {t(
                      'لا توجد أرقام مضافة بعد. اضغط «إضافة رقم» لإضافة أول رقم للشركة.',
                      'No phone numbers added yet. Press "Add Number" to add the first one.'
                    )}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {companyDraft.phones.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3 sm:flex-row sm:items-center dark:border-slate-700 dark:bg-slate-900/40"
                      >
                        <input
                          maxLength={FIELD_LIMITS.phoneLabel}
                          value={item.label}
                          onChange={(e) => handleUpdatePhone(idx, 'label', e.target.value)}
                          placeholder={t('اسم القسم (مثلاً: قسم الفيزا)', 'Department (e.g., Visa Desk)')}
                          className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#5479ac] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                        <input
                          dir="ltr"
                          type="tel"
                          maxLength={FIELD_LIMITS.phoneNumber}
                          value={item.number}
                          onChange={(e) => handleUpdatePhone(idx, 'number', e.target.value)}
                          placeholder="07701234567"
                          className="tabular-nums flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#5479ac] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemovePhone(idx)}
                          aria-label={t('حذف الرقم', 'Remove number')}
                          className="inline-flex cursor-pointer items-center justify-center rounded-lg px-2.5 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  disabled={savingCompanyInfo}
                  onClick={handleSaveCompany}
                  className="brand-primary-bg cursor-pointer rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                >
                  {savingCompanyInfo
                    ? t('جاري الحفظ والمزامنة...', 'Saving & syncing...')
                    : t('حفظ ومزامنة للجميع', 'Save & Sync for Everyone')}
                </button>
              </div>
            </div>
          );
        })() : null}

        {/* Banners & Ads Tab (Admin Only) */}
        {tab === 'banners' && isAdmin ? (
          <BannerManager
            banners={banners}
            saving={savingBanner}
            onSaveBanner={onSaveBanner}
            onToggleBannerActive={onToggleBannerActive}
            onMoveBanner={onMoveBanner}
            onDeleteBanner={onDeleteBanner}
            onNotify={onNotify}
          />
        ) : null}

        {/* Clients & Approvals Tab (Admin Only) */}
        {tab === 'clients' && isAdmin ? (
          <div className="space-y-4">
            <p className="text-xs leading-6 text-slate-600 dark:text-slate-300">
              {isEn ? (
                <>
                  Anyone who signs in enters automatically as a <strong>Traveler</strong> with no approval wait. Only you can upgrade an account to <strong>Company</strong> (unlocking partner pricing and <strong>Commissions</strong>) or <strong>Blocked</strong>.
                </>
              ) : (
                <>
                  أي شخص يسجّل دخول يدخل تلقائياً كـ <strong>مسافر</strong> بدون انتظار موافقة. إنت وحدك تكدر تحوّل أي حساب إلى <strong>شركة</strong> (حتى يظهر له سعر الشركات وقسم <strong>العمولات</strong>) أو <strong>محظور</strong>.
                </>
              )}
            </p>

            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
              {[
                { id: 'all' as const, label: t(`الكل (${clients.length})`, `All (${clients.length})`) },
                { id: 'pending' as const, label: t(`بانتظار الموافقة (${pendingCount})`, `Pending (${pendingCount})`) },
                {
                  id: 'company' as const,
                  label: t(
                    `الشركات (${clients.filter((c) => c.role === 'company').length})`,
                    `Companies (${clients.filter((c) => c.role === 'company').length})`
                  ),
                },
                {
                  id: 'traveler' as const,
                  label: t(
                    `المسافرين (${clients.filter((c) => c.role === 'traveler').length})`,
                    `Travelers (${clients.filter((c) => c.role === 'traveler').length})`
                  ),
                },
                {
                  id: 'blocked' as const,
                  label: t(
                    `المحظورين (${clients.filter((c) => c.role === 'blocked').length})`,
                    `Blocked (${clients.filter((c) => c.role === 'blocked').length})`
                  ),
                },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setClientFilter(f.id)}
                  className={`cursor-pointer whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    clientFilter === f.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101c30] dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {loadingClients ? (
              <div className="space-y-3">
                {[1, 2].map((n) => (
                  <div key={n} className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70" />
                ))}
              </div>
            ) : filteredClients.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                {t(
                  'لا توجد حسابات مسجلة في هذا القسم بعد. شارك رابط الشركات أو المسافرين من تبويب «المشاركة والبيانات».',
                  'No registered accounts in this section yet. Share the company or traveler link from the "Share & Data" tab.'
                )}
              </div>
            ) : (
              <div className="max-h-[420px] space-y-3 overflow-y-auto pe-1">
                {filteredClients.map((client) => {
                  const busy = updatingClientUid === client.uid;
                  const noteVal = noteDrafts[client.uid] ?? client.commissionNote ?? '';

                  return (
                    <div
                      key={client.uid}
                      className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900/50"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#082653] dark:text-white">
                            {client.companyName}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                            <span dir="ltr">{client.email}</span>
                            {client.phone ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span dir="ltr" className="tabular-nums">{client.phone}</span>
                              </>
                            ) : null}
                          </div>
                        </div>
                        <span
                          className={`text-xs font-bold ${
                            client.role === 'company'
                              ? 'text-blue-700 dark:text-sky-400'
                              : client.role === 'traveler'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : client.role === 'blocked'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {getClientRoleLabel(client.role, lang)}
                        </span>
                      </div>

                      {/* Commission note (admin only) */}
                      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                        <input
                          maxLength={FIELD_LIMITS.commissionNote}
                          value={noteVal}
                          disabled={busy}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({ ...prev, [client.uid]: e.target.value }))
                          }
                          placeholder={t(
                            'ملاحظة خاصة للإدارة / العمولة (مثلاً: عمولة 10$ أو خصم خاص)',
                            'Private admin / commission note (e.g., $10 commission or special discount)'
                          )}
                          className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 outline-none focus:border-[#5479ac] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        />
                        {noteVal !== (client.commissionNote || '') ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onUpdateClient(client.uid, client.role, noteVal.trim())}
                            className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                          >
                            {t('حفظ الملاحظة', 'Save Note')}
                          </button>
                        ) : null}
                      </div>

                      {/* Action buttons */}
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                        <button
                          type="button"
                          disabled={busy || client.role === 'company'}
                          onClick={() => onUpdateClient(client.uid, 'company', noteVal.trim())}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#082653] px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:cursor-default disabled:opacity-45"
                        >
                          <Building2 className="h-3.5 w-3.5" />
                          {t('اعتماد كشركة', 'Set as Company')}
                        </button>
                        <button
                          type="button"
                          disabled={busy || client.role === 'traveler'}
                          onClick={() => onUpdateClient(client.uid, 'traveler', noteVal.trim())}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-default disabled:opacity-45"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          {t('اعتماد كمسافر', 'Set as Traveler')}
                        </button>
                        <button
                          type="button"
                          disabled={busy || client.role === 'blocked'}
                          onClick={() => onUpdateClient(client.uid, 'blocked', noteVal.trim())}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-default disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <Ban className="h-3.5 w-3.5" />
                          {t('حظر', 'Block')}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onDeleteClient(client.uid)}
                          className="ms-auto inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-45 dark:text-red-400 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {t('حذف', 'Delete')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}

        {/* Data & Sharing Tab */}
        {tab === 'data' ? (
          <div className="space-y-5">
            {isAdmin ? (
              <>
                {/* Admin-only two audience copy buttons */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700/80 dark:bg-slate-800/40">
                  <div className="mb-1 text-sm font-bold text-slate-900 dark:text-white">
                    {t('نسخ رسالة الدعوة ورابط التطبيق (للإدارة فقط)', 'Copy Invite Message & App Link (Admin only)')}
                  </div>
                  <p className="mb-3.5 text-xs leading-6 text-slate-500 dark:text-slate-400">
                    {t(
                      'أي شخص يسجّل دخول بحساب Google يدخل فوراً كمسافر، ويظهر هنا في تبويب «العملاء والشركات» حتى تحوّله إلى شركة وقت ما تريد.',
                      'Anyone who signs in with Google enters immediately as a Traveler and appears under the "Clients" tab so you can upgrade them to Company anytime.'
                    )}
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => onCopyRoleLink('company')}
                      className="brand-primary-bg inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition hover:opacity-90"
                    >
                      <Building2 className="h-4 w-4" />
                      <span>{t('نسخ للشركات', 'Copy for Companies')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onCopyRoleLink('traveler')}
                      className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition hover:opacity-90"
                      style={{ backgroundColor: branding.accentColor, color: accentTextColor }}
                    >
                      <UserCheck className="h-4 w-4" />
                      <span>{t('نسخ للمسافرين', 'Copy for Travelers')}</span>
                    </button>
                  </div>
                </div>

                {/* Legacy inline prices migration alert if needed */}
                {legacyPriceCount > 0 ? (
                  <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900/60 dark:bg-amber-950/35">
                    <div className="flex items-start gap-2.5 text-xs leading-6 text-amber-900 dark:text-amber-200">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        {isEn ? (
                          <>
                            <strong className="tabular-nums">{legacyPriceCount}</strong> legacy record(s) need pricing separation into the protected vault so settlement prices stay hidden.
                          </>
                        ) : (
                          <>
                            يوجد <strong className="tabular-nums">{legacyPriceCount}</strong> سجل قديم يحتاج فصل الأسعار إلى قواعد الحماية الجديدة حتى لا يظهر سعر التسديد للعامة.
                          </>
                        )}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={migratingLegacy}
                      onClick={onMigrateLegacyPrices}
                      className="shrink-0 cursor-pointer rounded-xl bg-amber-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-amber-800 disabled:opacity-60 dark:bg-amber-500 dark:text-slate-950"
                    >
                      {migratingLegacy
                        ? t('جاري الترقية...', 'Upgrading...')
                        : t('فصل وحماية الأسعار الآن', 'Separate & Protect Prices Now')}
                    </button>
                  </div>
                ) : null}
              </>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={onExportJson}
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-start transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:bg-slate-800"
              >
                <Download className="h-5 w-5 shrink-0 text-slate-700 dark:text-slate-200" />
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {t('تصدير البيانات (JSON)', 'Export Data (JSON)')}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {t(
                      `تحميل نسخة من السجلات الظاهرة لك (${visaCount})`,
                      `Download a copy of visible records (${visaCount})`
                    )}
                  </div>
                </div>
              </button>

              {isAdmin ? (
                <div>
                  <input
                    ref={jsonInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleJsonFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={importingData}
                    onClick={() => jsonInputRef.current?.click()}
                    className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-start transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-55 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:bg-slate-800"
                  >
                    <Upload className="h-5 w-5 shrink-0 text-slate-700 dark:text-slate-200" />
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {importingData
                          ? t('جاري الاستيراد للسحابة...', 'Importing to cloud...')
                          : t('استيراد ملف JSON للسحابة', 'Import JSON to Cloud')}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {t('توزيع الأسعار تلقائياً حسب الصلاحية', 'Auto-separate prices by role')}
                      </div>
                    </div>
                  </button>
                </div>
              ) : null}
            </div>

            {isAdmin ? (
              <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="mb-2 text-sm font-bold text-slate-900 dark:text-white">
                  {t('نقل بياناتك من ملف Safir_Visa_AI.html القديم', 'Import Data from Legacy Safir_Visa_AI.html')}
                </div>
                <ol className="mb-3 list-inside list-decimal space-y-1.5 text-xs leading-6 text-slate-600 dark:text-slate-300">
                  {isEn ? (
                    <>
                      <li>Open the old HTML file in your browser (Chrome or Edge).</li>
                      <li>Press <span className="font-mono font-semibold" dir="ltr">F12</span> and open the <span className="font-mono font-semibold" dir="ltr">Console</span> tab.</li>
                      <li>If pasting is blocked, type <span className="font-mono font-semibold" dir="ltr">allow pasting</span> and press Enter.</li>
                      <li>Copy and paste the command below, then press Enter — <span className="font-mono" dir="ltr">safir-visa-old-data.json</span> will download.</li>
                      <li>Come back here, click "Import JSON to Cloud", and select that file.</li>
                    </>
                  ) : (
                    <>
                      <li>افتح ملف الـ HTML القديم في المتصفح (Chrome أو Edge).</li>
                      <li>اضغط <span className="font-mono font-semibold" dir="ltr">F12</span> ثم افتح تبويب <span className="font-mono font-semibold" dir="ltr">Console</span>.</li>
                      <li>إذا منعك من اللصق، اكتب <span className="font-mono font-semibold" dir="ltr">allow pasting</span> واضغط Enter.</li>
                      <li>انسخ الأمر التالي والصقه هناك ثم اضغط Enter — راح ينزل ملف <span className="font-mono" dir="ltr">safir-visa-old-data.json</span>.</li>
                      <li>ارجع هنا واضغط «استيراد ملف JSON للسحابة» واختر الملف.</li>
                    </>
                  )}
                </ol>
                <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900">
                  <code
                    dir="ltr"
                    className="block max-h-20 overflow-x-auto break-all font-mono text-[11px] leading-5 text-slate-700 dark:text-slate-300"
                  >
                    {LEGACY_EXPORT_COMMAND}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyLegacyCmd}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 self-end rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    {copiedCmd ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedCmd ? t('تم النسخ', 'Copied') : t('نسخ الأمر', 'Copy Command')}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
