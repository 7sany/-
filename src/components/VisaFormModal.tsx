import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  EMPTY_VISA_FIELDS,
  FIELD_LIMITS,
  sanitizeVisaFields,
  type VisaFields,
  type VisaRecord,
} from '../lib/constants';
import { useLanguage } from '../lib/i18n';

interface VisaFormModalProps {
  open: boolean;
  editingVisa: VisaRecord | null;
  saving: boolean;
  onClose: () => void;
  onSave: (fields: VisaFields) => Promise<void>;
}

export function VisaFormModal({
  open,
  editingVisa,
  saving,
  onClose,
  onSave,
}: VisaFormModalProps) {
  const { t } = useLanguage();
  const [form, setForm] = useState<VisaFields>(EMPTY_VISA_FIELDS);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingVisa) {
      setForm({
        name: editingVisa.name || '',
        country: editingVisa.country || '',
        settlement: editingVisa.settlement || '',
        traveler: editingVisa.traveler || '',
        companies: editingVisa.companies || '',
        processing: editingVisa.processing || '',
        validity: editingVisa.validity || '',
        stay: editingVisa.stay || '',
        approval: editingVisa.approval || '',
        requirements: editingVisa.requirements || '',
        notes: editingVisa.notes || '',
      });
    } else {
      setForm(EMPTY_VISA_FIELDS);
    }
  }, [open, editingVisa]);

  if (!open) return null;

  const updateField = (key: keyof VisaFields, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeVisaFields(form);
    if (!cleaned.name) {
      setError(t('يرجى إدخال اسم الفيزا أو الدولة.', 'Please enter the visa or country name.'));
      return;
    }
    setError('');
    await onSave(cleaned);
  };

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#5479ac] focus:ring-2 focus:ring-[#082653]/10 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400 dark:focus:ring-sky-400/15';

  const labelClass = 'mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300';

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-[2px] sm:py-10"
      role="dialog"
      aria-modal="true"
      aria-labelledby="visa-form-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="my-auto w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-[#101c30]">
        <div className="mb-5 flex items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2 id="visa-form-title" className="font-display text-lg font-bold text-[#082653] dark:text-white">
              {editingVisa ? t('تعديل بيانات الفيزا', 'Edit Visa Record') : t('إضافة فيزا جديدة', 'Add New Visa')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {t('تظهر التغييرات فوراً لكل من يملك رابط التطبيق.', 'Changes appear immediately for everyone with the app link.')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label={t('إغلاق', 'Close')}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
              {error}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="visa-name" className={labelClass}>
                {t('اسم الفيزا / الدولة *', 'Visa / Country Name *')}
              </label>
              <input
                id="visa-name"
                required
                maxLength={FIELD_LIMITS.name}
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder={t('مثال: فيزا دبي', 'e.g. Dubai Visa')}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="visa-country" className={labelClass}>
                {t('الدولة أو المدينة', 'Country or City')}
              </label>
              <input
                id="visa-country"
                maxLength={FIELD_LIMITS.country}
                value={form.country}
                onChange={(e) => updateField('country', e.target.value)}
                placeholder={t('الإمارات - دبي', 'UAE - Dubai')}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="visa-settlement" className={labelClass}>
                {t('سعر التسديد', 'Settlement Price')}
              </label>
              <input
                id="visa-settlement"
                maxLength={FIELD_LIMITS.settlement}
                value={form.settlement}
                onChange={(e) => updateField('settlement', e.target.value)}
                placeholder={t('مثال: 100$', 'e.g. 100$')}
                className={`${inputClass} tabular-nums`}
              />
            </div>

            <div>
              <label htmlFor="visa-traveler" className={labelClass}>
                {t('سعر المسافر', 'Traveler Price')}
              </label>
              <input
                id="visa-traveler"
                maxLength={FIELD_LIMITS.traveler}
                value={form.traveler}
                onChange={(e) => updateField('traveler', e.target.value)}
                placeholder={t('مثال: 150$', 'e.g. 150$')}
                className={`${inputClass} tabular-nums`}
              />
            </div>

            <div>
              <label htmlFor="visa-companies" className={labelClass}>
                {t('سعر الشركات', 'Company Price')}
              </label>
              <input
                id="visa-companies"
                maxLength={FIELD_LIMITS.companies}
                value={form.companies}
                onChange={(e) => updateField('companies', e.target.value)}
                placeholder={t('مثال: 125$', 'e.g. 125$')}
                className={`${inputClass} tabular-nums`}
              />
            </div>

            <div>
              <label htmlFor="visa-processing" className={labelClass}>
                {t('مدة الإصدار', 'Processing Time')}
              </label>
              <input
                id="visa-processing"
                maxLength={FIELD_LIMITS.processing}
                value={form.processing}
                onChange={(e) => updateField('processing', e.target.value)}
                placeholder={t('مثال: 3 إلى 5 أيام عمل', 'e.g. 3–5 business days')}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="visa-validity" className={labelClass}>
                {t('صلاحية الفيزا', 'Validity')}
              </label>
              <input
                id="visa-validity"
                maxLength={FIELD_LIMITS.validity}
                value={form.validity}
                onChange={(e) => updateField('validity', e.target.value)}
                placeholder={t('مثال: 60 يوماً', 'e.g. 60 days')}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="visa-stay" className={labelClass}>
                {t('مدة الإقامة', 'Duration of Stay')}
              </label>
              <input
                id="visa-stay"
                maxLength={FIELD_LIMITS.stay}
                value={form.stay}
                onChange={(e) => updateField('stay', e.target.value)}
                placeholder={t('مثال: 30 يوماً', 'e.g. 30 days')}
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="visa-approval" className={labelClass}>
                {t('نسبة الموافقة / الإصدار', 'Approval Rate')}
              </label>
              <input
                id="visa-approval"
                maxLength={FIELD_LIMITS.approval}
                value={form.approval}
                onChange={(e) => updateField('approval', e.target.value)}
                placeholder={t('تُكتب فقط إذا كانت موثقة', 'Enter only if verified')}
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="visa-requirements" className={labelClass}>
                {t('متطلبات الإصدار', 'Requirements')}
              </label>
              <textarea
                id="visa-requirements"
                rows={4}
                maxLength={FIELD_LIMITS.requirements}
                value={form.requirements}
                onChange={(e) => updateField('requirements', e.target.value)}
                placeholder={t('اكتب المتطلبات، كل متطلب بسطر', 'One requirement per line')}
                className={`${inputClass} resize-y leading-7`}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="visa-notes" className={labelClass}>
                {t('ملاحظات إضافية', 'Additional Notes')}
              </label>
              <textarea
                id="visa-notes"
                rows={2}
                maxLength={FIELD_LIMITS.notes}
                value={form.notes}
                onChange={(e) => updateField('notes', e.target.value)}
                placeholder={t('أي ملاحظات أو شروط خاصة', 'Any special notes or conditions')}
                className={`${inputClass} resize-y leading-7`}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="cursor-pointer rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {t('إلغاء', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="brand-primary-bg cursor-pointer rounded-xl px-6 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
            >
              {saving
                ? t('جاري الحفظ...', 'Saving...')
                : editingVisa
                ? t('حفظ التعديلات', 'Save Changes')
                : t('حفظ الفيزا', 'Save Visa')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
