import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { FIELD_LIMITS, type ClientProfile } from '../lib/constants';
import { useLanguage } from '../lib/i18n';

interface ClientRegistrationModalProps {
  open: boolean;
  defaultDisplayName: string;
  email: string;
  existingProfile: ClientProfile | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (data: { companyName: string; phone: string }) => Promise<void>;
}

export function ClientRegistrationModal({
  open,
  defaultDisplayName,
  email,
  existingProfile,
  saving,
  onClose,
  onSubmit,
}: ClientRegistrationModalProps) {
  const { t } = useLanguage();
  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setCompanyName(existingProfile?.companyName || defaultDisplayName || '');
    setPhone(existingProfile?.phone || '');
  }, [open, existingProfile, defaultDisplayName]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedName = companyName.trim().slice(0, FIELD_LIMITS.companyName);
    if (!cleanedName) {
      setError(t('يرجى كتابة اسمك أو اسم شركتك.', 'Please enter your name or company name.'));
      return;
    }
    setError('');
    await onSubmit({
      companyName: cleanedName,
      phone: phone.trim().slice(0, FIELD_LIMITS.phone),
    });
  };

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#5479ac] focus:ring-2 focus:ring-[#082653]/10 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="client-reg-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-[#101c30]">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 id="client-reg-title" className="font-display text-lg font-bold text-[#082653] dark:text-white">
              {t('معلومات حسابك (اختياري)', 'Account Info (Optional)')}
            </h2>
            <p className="mt-1 text-xs leading-6 text-slate-500 dark:text-slate-400">
              {t(
                'تم تسجيل دخولك بنجاح. اكتب اسمك أو اسم شركتك حتى الإدارة تتعرف عليك وتفعّل الأسعار الخاصة بحسابك.',
                'Signed in successfully. Enter your name or company so management can recognize your account and assign the right pricing.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label={t('إغلاق', 'Close')}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
              {error}
            </div>
          ) : null}

          <div className="rounded-xl bg-slate-50 px-3.5 py-2 text-xs text-slate-600 dark:bg-slate-900 dark:text-slate-300">
            {t('الحساب:', 'Account:')} <span className="font-semibold" dir="ltr">{email}</span>
          </div>

          <div>
            <label htmlFor="client-company-name" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {t('الاسم أو اسم الشركة *', 'Full Name or Company Name *')}
            </label>
            <input
              id="client-company-name"
              required
              maxLength={FIELD_LIMITS.companyName}
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder={t('مثال: شركة النخيل للسفر أو علي محمد', 'e.g. Al-Nakheel Travel or Ali Mohammed')}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="client-phone" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {t('رقم الهاتف / واتساب (اختياري)', 'Phone / WhatsApp (Optional)')}
            </label>
            <input
              id="client-phone"
              maxLength={FIELD_LIMITS.phone}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={t('مثال: 0770xxxxxxx', 'e.g. 0770xxxxxxx')}
              dir="ltr"
              className={`${inputClass} text-start tabular-nums`}
            />
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="flex-1 cursor-pointer rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {t('تخطي الآن', 'Skip for now')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="brand-primary-bg flex-1 cursor-pointer rounded-xl py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
            >
              {saving ? t('جاري الحفظ...', 'Saving...') : t('حفظ البيانات', 'Save Info')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
