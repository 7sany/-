import { useMemo, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  Edit3,
  Percent,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  COMMISSION_CATEGORIES,
  FIELD_LIMITS,
  getContrastingTextColor,
  type BrandingSettings,
  type CommissionCategory,
  type CommissionDraftInput,
  type CommissionRule,
} from '../lib/constants';

interface CommissionsSectionProps {
  commissions: CommissionRule[];
  loading: boolean;
  isAdmin: boolean;
  saving: boolean;
  branding: BrandingSettings;
  companyPersonalNote: string;
  onSave: (draft: CommissionDraftInput, editingId?: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
}

export function CommissionsSection({
  commissions,
  loading,
  isAdmin,
  saving,
  branding,
  companyPersonalNote,
  onSave,
  onDelete,
  onNotify,
}: CommissionsSectionProps) {
  const [filterCat, setFilterCat] = useState<'all' | CommissionCategory>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<CommissionCategory>('طيران');
  const [details, setDetails] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const accentTextColor = getContrastingTextColor(branding.accentColor);

  const filtered = useMemo(() => {
    if (filterCat === 'all') return commissions;
    return commissions.filter((c) => c.category === filterCat);
  }, [commissions, filterCat]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setAmount('');
    setCategory('طيران');
    setDetails('');
  };

  const startEdit = (item: CommissionRule) => {
    setEditingId(item.id);
    setTitle(item.title);
    setAmount(item.amount);
    setCategory(item.category);
    setDetails(item.details);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async () => {
    const cleanTitle = title.trim().slice(0, FIELD_LIMITS.commissionTitle);
    const cleanAmount = amount.trim().slice(0, FIELD_LIMITS.commissionAmount);
    if (!cleanTitle) {
      onNotify('يرجى كتابة اسم الشركة أو شركة الطيران أو الخدمة.', 'error');
      return;
    }
    if (!cleanAmount) {
      onNotify('يرجى كتابة نسبة أو قيمة العمولة (مثلاً: 5% أو 15$).', 'error');
      return;
    }

    await onSave(
      {
        title: cleanTitle,
        amount: cleanAmount,
        category,
        details: details.trim().slice(0, FIELD_LIMITS.commissionDetails),
      },
      editingId ?? undefined
    );
    resetForm();
  };

  const handleCopy = async (item: CommissionRule) => {
    const lines = [
      `${item.title} (${item.category})`,
      `العمولة: ${item.amount}`,
    ];
    if (item.details) lines.push(`تفاصيل: ${item.details}`);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedId(item.id);
      onNotify('تم نسخ تفاصيل العمولة.');
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onNotify('تعذّر النسخ التلقائي.', 'error');
    }
  };

  return (
    <section className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-[#101c30]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white"
              style={{ backgroundColor: branding.primaryColor }}
            >
              <Percent className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#082653] sm:text-xl dark:text-white">
                قسم العمولات الخاص بالشركات
              </h2>
              <p className="text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                {isAdmin
                  ? 'يظهر هذا القسم للإدارة والشركات المعتمدة فقط — مخفي تماماً عن المسافرين والزوار.'
                  : 'جدول العمولات والنسب المعتمدة للشركات السياحية الشريكة.'}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#082653] dark:bg-sky-950/50 dark:text-sky-300">
            <Building2 className="h-3.5 w-3.5" />
            <span>للشركات فقط</span>
          </span>
        </div>

        {/* Company-specific private note from Admin if present */}
        {!isAdmin && companyPersonalNote ? (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-xs leading-6 text-emerald-900 sm:text-sm dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-200">
            <strong className="ml-1.5">ملاحظة / عمولة خاصة بحسابكم:</strong>
            <span>{companyPersonalNote}</span>
          </div>
        ) : null}
      </div>

      {/* Admin-Only Add / Edit Commission Form */}
      {isAdmin ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-[#101c30]">
          <div className="mb-4 flex items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <h3 className="font-display text-base font-bold text-[#082653] dark:text-white">
              {editingId ? 'تعديل العمولة' : 'إضافة عمولة جديدة (للإدارة فقط)'}
            </h3>
            {editingId ? (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
                إلغاء
              </button>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                اسم الطيران أو الشركة أو الخدمة
              </label>
              <input
                maxLength={FIELD_LIMITS.commissionTitle}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: الخطوط الجوية العراقية / فلاي بغداد"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#5479ac] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                نسبة أو قيمة العمولة (%)
              </label>
              <input
                maxLength={FIELD_LIMITS.commissionAmount}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="مثال: 5% أو 15$"
                className="tabular-nums w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-900 outline-none focus:border-[#5479ac] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                القسم
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CommissionCategory)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-[#5479ac] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {COMMISSION_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-12">
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                ملاحظات أو شروط (اختياري)
              </label>
              <textarea
                rows={2}
                maxLength={FIELD_LIMITS.commissionDetails}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="مثال: تُحسب من السعر الأساسي للتذكرة (بدون الضرائب)..."
                className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#5479ac] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={handleSubmit}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition hover:opacity-90 disabled:opacity-60 sm:w-auto"
              style={{ backgroundColor: branding.accentColor, color: accentTextColor }}
            >
              <Plus className="h-4 w-4" />
              <span>
                {saving
                  ? 'جاري الحفظ...'
                  : editingId
                  ? 'حفظ تعديلات العمولة'
                  : 'إضافة العمولة'}
              </span>
            </button>
          </div>
        </div>
      ) : null}

      {/* Filter Bar */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {(['all', ...COMMISSION_CATEGORIES] as const).map((cat) => {
          const active = filterCat === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCat(cat)}
              className={`shrink-0 cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                active
                  ? 'brand-primary-bg border-transparent text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#101c30] dark:text-slate-200'
              }`}
            >
              {cat === 'all' ? `الكل (${commissions.length})` : cat}
            </button>
          );
        })}
      </div>

      {/* Commissions List */}
      {loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[1, 2].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800/70" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-12 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-[#101c30] dark:text-slate-400">
          {isAdmin
            ? 'لا توجد عمولات مضافة في هذا القسم بعد. استخدم النموذج أعلاه لإضافة أول عمولة.'
            : 'لا توجد عمولات مضافة في هذا القسم حالياً.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-[#101c30]"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                      {item.category}
                    </span>
                    <h3 className="font-display mt-0.5 text-base font-extrabold text-[#082653] dark:text-white">
                      {item.title}
                    </h3>
                  </div>
                  <div
                    className="tabular-nums shrink-0 rounded-xl px-3.5 py-2 text-sm font-extrabold sm:text-base"
                    style={{
                      backgroundColor: branding.accentColor,
                      color: accentTextColor,
                    }}
                  >
                    {item.amount}
                  </div>
                </div>

                {item.details ? (
                  <p className="mt-3 whitespace-pre-line text-xs leading-6 text-slate-600 sm:text-sm dark:text-slate-300">
                    {item.details}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => handleCopy(item)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  {copiedId === item.id ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedId === item.id ? 'تم النسخ' : 'نسخ'}</span>
                </button>

                {isAdmin ? (
                  <>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => startEdit(item)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>تعديل</span>
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => onDelete(item.id)}
                      className="mr-auto inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>حذف</span>
                    </button>
                  </>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
