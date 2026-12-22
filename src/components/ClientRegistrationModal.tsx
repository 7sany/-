import { useEffect, useState, type FormEvent } from 'react';
import { Building2, UserCheck, X } from 'lucide-react';
import {
  FIELD_LIMITS,
  type ClientAccountType,
  type ClientProfile,
} from '../lib/constants';

interface ClientRegistrationModalProps {
  open: boolean;
  defaultDisplayName: string;
  email: string;
  initialAccountType: ClientAccountType;
  existingProfile: ClientProfile | null;
  saving: boolean;
  onClose?: () => void;
  onSubmit: (data: {
    companyName: string;
    phone: string;
    accountType: ClientAccountType;
  }) => Promise<void>;
}

export function ClientRegistrationModal({
  open,
  defaultDisplayName,
  email,
  initialAccountType,
  existingProfile,
  saving,
  onClose,
  onSubmit,
}: ClientRegistrationModalProps) {
  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [accountType, setAccountType] = useState<ClientAccountType>(initialAccountType);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (existingProfile) {
      setCompanyName(existingProfile.companyName);
      setPhone(existingProfile.phone);
      setAccountType(existingProfile.accountType);
    } else {
      setCompanyName(defaultDisplayName);
      setPhone('');
      setAccountType(initialAccountType);
    }
  }, [open, existingProfile, defaultDisplayName, initialAccountType]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedName = companyName.trim().slice(0, FIELD_LIMITS.companyName);
    if (!cleanedName) {
      setError('يرجى كتابة اسم الشركة أو اسمك الكامل.');
      return;
    }
    setError('');
    await onSubmit({
      companyName: cleanedName,
      phone: phone.trim().slice(0, FIELD_LIMITS.phone),
      accountType,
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
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-[#101c30]">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 id="client-reg-title" className="font-display text-lg font-bold text-[#082653] dark:text-white">
              {existingProfile ? 'تحديث بيانات حسابك' : 'إكمال تسجيل حسابك'}
            </h2>
            <p className="mt-1 text-xs leading-6 text-slate-500 dark:text-slate-400">
              تظهر الأسعار الخاصة بك بعد موافقة إدارة سفير بغداد على حسابك.
            </p>
          </div>
          {onClose && existingProfile ? (
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              aria-label="إغلاق"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
              {error}
            </div>
          ) : null}

          <div className="rounded-xl bg-slate-50 px-3.5 py-2 text-xs text-slate-600 dark:bg-slate-900 dark:text-slate-300">
            الحساب: <span className="font-semibold" dir="ltr">{email}</span>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              نوع الحساب المطلوب
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setAccountType('company')}
                className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition ${
                  accountType === 'company'
                    ? 'border-[var(--brand-primary)] bg-slate-50 text-[#082653] dark:border-sky-400 dark:bg-slate-800 dark:text-white'
                    : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                <Building2 className="h-5 w-5" />
                <span>شركة سياحية</span>
              </button>
              <button
                type="button"
                onClick={() => setAccountType('traveler')}
                className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition ${
                  accountType === 'traveler'
                    ? 'border-[var(--brand-primary)] bg-slate-50 text-[#082653] dark:border-sky-400 dark:bg-slate-800 dark:text-white'
                    : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                <UserCheck className="h-5 w-5" />
                <span>مسافر</span>
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="client-company-name" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {accountType === 'company' ? 'اسم الشركة *' : 'الاسم الكامل *'}
            </label>
            <input
              id="client-company-name"
              required
              maxLength={FIELD_LIMITS.companyName}
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder={accountType === 'company' ? 'مثال: شركة النخيل للسفر والسياحة' : 'مثال: علي محمد'}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="client-phone" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              رقم الهاتف / واتساب (للتأكيد)
            </label>
            <input
              id="client-phone"
              maxLength={FIELD_LIMITS.phone}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="مثال: 0770xxxxxxx"
              dir="ltr"
              className={`${inputClass} text-right tabular-nums`}
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="brand-primary-bg w-full cursor-pointer rounded-xl py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
          >
            {saving ? 'جاري الإرسال...' : existingProfile ? 'حفظ التعديلات' : 'إرسال طلب الموافقة'}
          </button>
        </form>
      </div>
    </div>
  );
}
