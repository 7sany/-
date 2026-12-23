import { useEffect, useState, type FormEvent } from 'react';
import { ExternalLink, MapPin, Search, X } from 'lucide-react';
import {
  EMPTY_GROUP_FIELDS,
  FIELD_LIMITS,
  buildGoogleSearchHotelUrl,
  sanitizeGroupFields,
  type GroupFields,
  type GroupRecord,
} from '../lib/constants';

interface GroupFormModalProps {
  open: boolean;
  editingGroup: GroupRecord | null;
  saving: boolean;
  onClose: () => void;
  onSave: (fields: GroupFields) => Promise<void>;
}

export function GroupFormModal({
  open,
  editingGroup,
  saving,
  onClose,
  onSave,
}: GroupFormModalProps) {
  const [form, setForm] = useState<GroupFields>(EMPTY_GROUP_FIELDS);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingGroup) {
      setForm({
        title: editingGroup.title || '',
        destination: editingGroup.destination || '',
        days: editingGroup.days || '',
        hotelName: editingGroup.hotelName || '',
        hotelLocationUrl: editingGroup.hotelLocationUrl || '',
        extraTours: editingGroup.extraTours || '',
        notes: editingGroup.notes || '',
        adminCost: editingGroup.adminCost || '',
        settlement: editingGroup.settlement || '',
        selling: editingGroup.selling || '',
        single: editingGroup.single || '',
        traveler: editingGroup.traveler || '',
        travelerSingle: editingGroup.travelerSingle || '',
      });
    } else {
      setForm(EMPTY_GROUP_FIELDS);
    }
  }, [open, editingGroup]);

  if (!open) return null;

  const updateField = (key: keyof GroupFields, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeGroupFields(form);
    if (!cleaned.title) {
      setError('يرجى إدخال اسم الكروب أو الرحلة.');
      return;
    }
    if (form.hotelLocationUrl.trim() && !cleaned.hotelLocationUrl) {
      setError('رابط موقع الفندق غير صالح. يرجى لصق رابط يبدأ بـ https://');
      return;
    }
    setError('');
    await onSave(cleaned);
  };

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#5479ac] focus:ring-2 focus:ring-[#082653]/10 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400 dark:focus:ring-sky-400/15';

  const labelClass = 'mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300';
  const hotelPreviewUrl = form.hotelName.trim()
    ? buildGoogleSearchHotelUrl(form.hotelName, form.destination)
    : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/60 p-2.5 backdrop-blur-[2px] sm:p-4 sm:py-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="group-form-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="my-auto w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:p-6 dark:border-slate-700 dark:bg-[#101c30]">
        <div className="mb-5 flex items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2
              id="group-form-title"
              className="font-display text-lg font-bold text-[#082653] dark:text-white"
            >
              {editingGroup ? 'تعديل بيانات الكروب' : 'إضافة كروب سياحي جديد'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              يتم فصل الأسعار تلقائياً بحيث تظهر بالشكل المناسب لكل حساب.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="إغلاق"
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
              <label htmlFor="group-title" className={labelClass}>
                اسم الكروب / الرحلة *
              </label>
              <input
                id="group-title"
                required
                maxLength={FIELD_LIMITS.groupTitle}
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
                placeholder="مثال: كروب اسطنبول السياحي"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="group-destination" className={labelClass}>
                الوجهة / المدينة
              </label>
              <input
                id="group-destination"
                maxLength={FIELD_LIMITS.groupDestination}
                value={form.destination}
                onChange={(e) => updateField('destination', e.target.value)}
                placeholder="مثال: تركيا - اسطنبول"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="group-days" className={labelClass}>
                عدد الأيام
              </label>
              <input
                id="group-days"
                maxLength={FIELD_LIMITS.groupDays}
                value={form.days}
                onChange={(e) => updateField('days', e.target.value)}
                placeholder="مثال: 7 أيام / 6 ليالي"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="group-hotel" className={labelClass}>
                اسم الفندق (رابط بحث تلقائي في Google)
              </label>
              <input
                id="group-hotel"
                maxLength={FIELD_LIMITS.groupHotelName}
                value={form.hotelName}
                onChange={(e) => updateField('hotelName', e.target.value)}
                placeholder="مثال: Hilton Istanbul Bomonti"
                className={inputClass}
              />
              {hotelPreviewUrl ? (
                <a
                  href={hotelPreviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline dark:text-sky-400"
                >
                  <Search className="h-3 w-3" />
                  <span>تجربة البحث عن الفندق في Google</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : null}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="group-hotel-location" className={labelClass}>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>موقع الفندق (رابط Google Maps — اختياري)</span>
                </span>
              </label>
              <input
                id="group-hotel-location"
                dir="ltr"
                maxLength={FIELD_LIMITS.groupHotelLocationUrl}
                value={form.hotelLocationUrl}
                onChange={(e) => updateField('hotelLocationUrl', e.target.value)}
                placeholder="https://maps.google.com/..."
                className={inputClass}
              />
            </div>
          </div>

          {/* Pricing Block — Separated cleanly for Companies (تسديد / مبيع / سنكل) and Travelers */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4 dark:border-slate-700 dark:bg-slate-900/50">
            <h3 className="mb-1 text-xs font-bold text-[#082653] dark:text-sky-300">
              الأسعار الخاصة بحسابات الشركات (تظهر لهم باسم: تسديد / مبيع / سعر السنكل)
            </h3>
            <p className="mb-3 text-[11px] text-slate-500 dark:text-slate-400">
              بدون كتابة كلمة «للشركات» أمامهم — يرون فقط تسديد ومبيع وسعر السنكل.
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="group-settlement" className={labelClass}>
                  تسديد
                </label>
                <input
                  id="group-settlement"
                  maxLength={FIELD_LIMITS.groupPrice}
                  value={form.settlement}
                  onChange={(e) => updateField('settlement', e.target.value)}
                  placeholder="مثال: 650$"
                  className={`${inputClass} tabular-nums`}
                />
              </div>

              <div>
                <label htmlFor="group-selling" className={labelClass}>
                  مبيع
                </label>
                <input
                  id="group-selling"
                  maxLength={FIELD_LIMITS.groupPrice}
                  value={form.selling}
                  onChange={(e) => updateField('selling', e.target.value)}
                  placeholder="مثال: 750$"
                  className={`${inputClass} tabular-nums`}
                />
              </div>

              <div>
                <label htmlFor="group-single" className={labelClass}>
                  سعر السنكل
                </label>
                <input
                  id="group-single"
                  maxLength={FIELD_LIMITS.groupPrice}
                  value={form.single}
                  onChange={(e) => updateField('single', e.target.value)}
                  placeholder="مثال: 900$"
                  className={`${inputClass} tabular-nums`}
                />
              </div>
            </div>

            <div className="mt-4 border-t border-slate-200/80 pt-3.5 dark:border-slate-700">
              <h4 className="mb-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                الأسعار الظاهرة للمسافرين + التكلفة الخاصة للإدارة
              </h4>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="group-traveler" className={labelClass}>
                    سعر المسافر
                  </label>
                  <input
                    id="group-traveler"
                    maxLength={FIELD_LIMITS.groupPrice}
                    value={form.traveler}
                    onChange={(e) => updateField('traveler', e.target.value)}
                    placeholder="مثال: 750$"
                    className={`${inputClass} tabular-nums`}
                  />
                </div>

                <div>
                  <label htmlFor="group-traveler-single" className={labelClass}>
                    سنكل المسافر
                  </label>
                  <input
                    id="group-traveler-single"
                    maxLength={FIELD_LIMITS.groupPrice}
                    value={form.travelerSingle}
                    onChange={(e) => updateField('travelerSingle', e.target.value)}
                    placeholder="مثال: 950$"
                    className={`${inputClass} tabular-nums`}
                  />
                </div>

                <div>
                  <label htmlFor="group-admin-cost" className={labelClass}>
                    تكلفة خاصة (إدارة فقط)
                  </label>
                  <input
                    id="group-admin-cost"
                    maxLength={FIELD_LIMITS.groupPrice}
                    value={form.adminCost}
                    onChange={(e) => updateField('adminCost', e.target.value)}
                    placeholder="اختياري — مخفي تماماً"
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="group-extra-tours" className={labelClass}>
              جولات إضافية (اختياري)
            </label>
            <textarea
              id="group-extra-tours"
              rows={3}
              maxLength={FIELD_LIMITS.groupExtraTours}
              value={form.extraTours}
              onChange={(e) => updateField('extraTours', e.target.value)}
              placeholder="اكتب كل جولة إضافية بسطر (مثلاً: جولة البوسفور مع عشاء — 45$)"
              className={`${inputClass} resize-y leading-7`}
            />
          </div>

          <div>
            <label htmlFor="group-notes" className={labelClass}>
              تفاصيل / ملاحظات إضافية
            </label>
            <textarea
              id="group-notes"
              rows={2}
              maxLength={FIELD_LIMITS.groupNotes}
              value={form.notes}
              onChange={(e) => updateField('notes', e.target.value)}
              placeholder="ما يشمله البرنامج، مواعيد الرحلة، أو شروط الحجز..."
              className={`${inputClass} resize-y leading-7`}
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="flex-1 cursor-pointer rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:flex-initial dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="brand-primary-bg flex-1 cursor-pointer rounded-xl px-6 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60 sm:flex-initial"
            >
              {saving ? 'جاري الحفظ...' : editingGroup ? 'حفظ التعديلات' : 'حفظ الكروب'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
