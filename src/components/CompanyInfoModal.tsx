import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Building2,
  ExternalLink,
  MapPin,
  MessageCircle,
  Phone,
  PhoneCall,
  Settings,
  X,
} from 'lucide-react';
import {
  DEFAULT_LOGO_PATH,
  formatIqdNumber,
  formatTelHref,
  formatWhatsAppHref,
  getContrastingTextColor,
  isSafeHttpUrl,
  normalizeArabicDigits,
  type BrandingSettings,
  type CompanySettings,
} from '../lib/constants';
import { useLanguage } from '../lib/i18n';

interface CompanyInfoModalProps {
  open: boolean;
  branding: BrandingSettings;
  companyInfo: CompanySettings;
  isAdmin: boolean;
  onClose: () => void;
  onEditInSettings: () => void;
}

export function CompanyInfoModal({
  open,
  branding,
  companyInfo,
  isAdmin,
  onClose,
  onEditInSettings,
}: CompanyInfoModalProps) {
  const { lang, t } = useLanguage();
  const [selectedPhoneIdx, setSelectedPhoneIdx] = useState<number | null>(null);
  const [usdInput, setUsdInput] = useState('100');

  useEffect(() => {
    if (!open) return;
    setSelectedPhoneIdx(companyInfo.phones.length === 1 ? 0 : null);
  }, [open, companyInfo.phones.length]);

  if (!open) return null;

  const hasValidLocation = isSafeHttpUrl(companyInfo.locationUrl);
  const activeLogoSrc = branding.logoDataUrl || DEFAULT_LOGO_PATH;
  const accentTextColor = getContrastingTextColor(branding.accentColor);
  const hasRate = companyInfo.exchangeRate > 0;
  const iqdUnit = lang === 'en' ? 'IQD' : 'د.ع';

  const parsedUsd = Number.parseFloat(normalizeArabicDigits(usdInput).replace(/,/g, ''));
  const convertedIqd =
    hasRate && Number.isFinite(parsedUsd) && parsedUsd >= 0
      ? formatIqdNumber(parsedUsd * companyInfo.exchangeRate)
      : '—';

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-[2px] sm:py-10"
      role="dialog"
      aria-modal="true"
      aria-labelledby="company-info-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="my-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6 dark:border-slate-700 dark:bg-[#101c30]">
        {/* Header */}
        <div className="mb-5 flex items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={activeLogoSrc}
              alt={`${branding.brandTitle} logo`}
              referrerPolicy="no-referrer"
              className="h-12 w-12 shrink-0 rounded-xl bg-[#082653] object-contain p-1"
            />
            <div className="min-w-0">
              <h2
                id="company-info-modal-title"
                className="font-display text-lg font-extrabold text-[#082653] dark:text-white"
              >
                {t('معلومات الشركة', 'Company Info')}
              </h2>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {lang === 'en'
                  ? 'Safir Baghdad Travel & Tourism'
                  : branding.brandSubtitle || 'شركة سفير بغداد للسفر والسياحة'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('إغلاق', 'Close')}
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5">
          {/* Location Section */}
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
              <MapPin className="h-4 w-4 text-[var(--brand-primary)] dark:text-sky-400" />
              <span>{t('موقع الشركة', 'Office Location')}</span>
            </div>
            {hasValidLocation ? (
              <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700 dark:bg-slate-900/50">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {companyInfo.locationLabel ||
                      t('موقع شركة سفير بغداد على الخريطة', 'Safir Baghdad location on Google Maps')}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400" dir="ltr">
                    {companyInfo.locationUrl}
                  </div>
                </div>
                <a
                  href={companyInfo.locationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="brand-primary-bg inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition hover:opacity-90"
                >
                  <span>{t('فتح الموقع', 'Open Map')}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-3 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/30 dark:text-slate-400">
                {t('لم يتم إضافة رابط موقع الشركة بعد.', 'No company location link added yet.')}
              </div>
            )}
          </div>

          {/* Phones Section (Tap number -> Call or WhatsApp) */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                <Phone className="h-4 w-4 text-[var(--brand-primary)] dark:text-sky-400" />
                <span>{t('أرقام الشركة والتواصل', 'Contact Numbers')}</span>
              </div>
              {companyInfo.phones.length > 0 ? (
                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                  {t('اضغط الرقم للاختيار: اتصال أو واتساب', 'Tap a number to Call or WhatsApp')}
                </span>
              ) : null}
            </div>

            {companyInfo.phones.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/30 dark:text-slate-400">
                {t('لم تتم إضافة أرقام التواصل بعد.', 'No contact numbers added yet.')}
              </div>
            ) : (
              <div className="space-y-2.5">
                {companyInfo.phones.map((item, idx) => {
                  const selected = selectedPhoneIdx === idx;
                  return (
                    <div
                      key={`${idx}-${item.number}`}
                      className={`overflow-hidden rounded-xl border transition ${
                        selected
                          ? 'border-[var(--brand-primary)] bg-slate-50/90 dark:border-sky-400 dark:bg-slate-800/70'
                          : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-slate-600'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedPhoneIdx(selected ? null : idx)}
                        className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-start"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                            {item.label || t(`رقم التواصل ${idx + 1}`, `Phone ${idx + 1}`)}
                          </div>
                          <div
                            dir="ltr"
                            className="tabular-nums mt-0.5 text-base font-extrabold tracking-wide text-[#082653] dark:text-white"
                          >
                            {item.number}
                          </div>
                        </div>
                        <span
                          className="shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold"
                          style={{
                            backgroundColor: selected ? branding.primaryColor : branding.accentColor,
                            color: selected ? '#ffffff' : accentTextColor,
                          }}
                        >
                          {selected ? t('اختر الطريقة', 'Choose') : t('تواصل', 'Contact')}
                        </span>
                      </button>

                      {selected ? (
                        <div className="grid grid-cols-2 gap-2 border-t border-slate-200/80 bg-white/80 p-3 dark:border-slate-700 dark:bg-slate-900/60">
                          <a
                            href={formatTelHref(item.number)}
                            className="brand-primary-bg inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold text-white transition hover:opacity-90"
                          >
                            <PhoneCall className="h-4 w-4" />
                            <span>{t('اتصال هاتفي', 'Phone Call')}</span>
                          </a>
                          <a
                            href={formatWhatsAppHref(item.number)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-700"
                          >
                            <MessageCircle className="h-4 w-4" />
                            <span>{t('واتساب مباشر', 'WhatsApp')}</span>
                          </a>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Live Daily USD -> IQD Rate & Mini Calculator */}
          {hasRate ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-900/50">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                  <ArrowLeftRight className="h-4 w-4 text-[var(--brand-primary)] dark:text-sky-400" />
                  <span>{t('سعر صرف الدولار اليوم', "Today's USD Exchange Rate")}</span>
                </div>
                <span className="tabular-nums text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  $100 = {formatIqdNumber(companyInfo.exchangeRate * 100)} {iqdUnit}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    type="text"
                    inputMode="decimal"
                    dir="ltr"
                    value={usdInput}
                    onChange={(e) => setUsdInput(e.target.value)}
                    aria-label={t('المبلغ بالدولار', 'Amount in USD')}
                    className="tabular-nums w-full rounded-lg border border-slate-200 bg-white px-3 py-2 pl-9 text-sm font-bold text-slate-900 outline-none focus:border-[#5479ac] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs font-bold text-slate-400">
                    $
                  </span>
                </div>
                <span className="text-xs font-bold text-slate-400">=</span>
                <div className="tabular-nums flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-center text-sm font-extrabold text-[#082653] dark:border-slate-700 dark:bg-slate-800 dark:text-emerald-300">
                  {convertedIqd === '—' ? '—' : `${convertedIqd} ${iqdUnit}`}
                </div>
              </div>

              {companyInfo.rateUpdatedDate ? (
                <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                  {t('آخر تحديث لسعر الصرف:', 'Last updated:')}{' '}
                  <span className="tabular-nums">{companyInfo.rateUpdatedDate}</span>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
          {isAdmin ? (
            <button
              type="button"
              onClick={onEditInSettings}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>{t('تعديل الأرقام والموقع وسعر الدولار', 'Edit Phones, Location & Rate')}</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-500">
              <Building2 className="h-3.5 w-3.5" />
              <span>{t('سفير بغداد للسفر والسياحة', 'Safir Baghdad Travel & Tourism')}</span>
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {t('إغلاق', 'Close')}
          </button>
        </div>
      </div>
    </div>
  );
}
