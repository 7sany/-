import { useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  ImagePlus,
  Link2,
  MessageCircle,
  PhoneCall,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  FIELD_LIMITS,
  buildBannerLinkUrl,
  compressBannerImage,
  detectBannerLinkInput,
  isSafeBannerLink,
  type BannerAd,
  type BannerDraftInput,
  type BannerLinkKind,
} from '../lib/constants';
import { useLanguage } from '../lib/i18n';

interface BannerManagerProps {
  banners: BannerAd[];
  saving: boolean;
  onSaveBanner: (draft: BannerDraftInput, editingId?: string) => Promise<void>;
  onToggleBannerActive: (banner: BannerAd) => Promise<void>;
  onMoveBanner: (bannerId: string, direction: 'up' | 'down') => Promise<void>;
  onDeleteBanner: (bannerId: string) => Promise<void>;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
}

export function BannerManager({
  banners,
  saving,
  onSaveBanner,
  onToggleBannerActive,
  onMoveBanner,
  onDeleteBanner,
  onNotify,
}: BannerManagerProps) {
  const { isEn, t } = useLanguage();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [linkKind, setLinkKind] = useState<BannerLinkKind>('whatsapp');
  const [linkInput, setLinkInput] = useState('');
  const [active, setActive] = useState(true);
  const [compressing, setCompressing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setImageDataUrl('');
    setLinkKind('whatsapp');
    setLinkInput('');
    setActive(true);
  };

  const startEdit = (banner: BannerAd) => {
    const detected = detectBannerLinkInput(banner.linkUrl);
    setEditingId(banner.id);
    setTitle(banner.title);
    setImageDataUrl(banner.imageDataUrl);
    setLinkKind(detected.kind);
    setLinkInput(detected.value);
    setActive(banner.active);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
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
    setCompressing(true);
    try {
      const compressed = await compressBannerImage(file);
      setImageDataUrl(compressed);
      onNotify(t('تم تجهيز صورة الإعلان وضغطها بنجاح.', 'Banner image compressed and ready.'));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('تعذّر معالجة الصورة.', 'Failed to process image.'), 'error');
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmit = async () => {
    if (!editingId && banners.length >= FIELD_LIMITS.maxBanners) {
      onNotify(
        t(
          `يمكن إضافة حتى ${FIELD_LIMITS.maxBanners} إعلانات كحد أقصى.`,
          `You can add up to ${FIELD_LIMITS.maxBanners} banners maximum.`
        ),
        'error'
      );
      return;
    }
    if (!imageDataUrl) {
      onNotify(t('يرجى اختيار صورة للإعلان أولاً.', 'Please select a banner image first.'), 'error');
      return;
    }

    const builtLink = linkInput.trim() ? buildBannerLinkUrl(linkKind, linkInput) : '';
    if (linkInput.trim() && !isSafeBannerLink(builtLink)) {
      onNotify(
        linkKind === 'url'
          ? t(
              'الرابط غير صالح. يرجى إدخال رابط يبدأ بـ https:// أو رقم هاتف صحيح.',
              'Invalid link. Please enter a URL starting with https:// or a valid phone number.'
            )
          : t('رقم الهاتف غير صالح. مثال: 07701234567', 'Invalid phone number. Example: 07701234567'),
        'error'
      );
      return;
    }

    await onSaveBanner(
      {
        title: title.trim().slice(0, FIELD_LIMITS.bannerTitle),
        imageDataUrl,
        linkUrl: builtLink,
        active,
      },
      editingId ?? undefined
    );
    resetForm();
  };

  const describeLink = (url: string) => {
    if (!url) return t('بدون رابط', 'No link');
    if (/^tel:/i.test(url)) return `${t('اتصال:', 'Call:')} ${url.replace(/^tel:/i, '')}`;
    if (/^https?:\/\/wa\.me\//i.test(url))
      return `${t('واتساب:', 'WhatsApp:')} ${url.replace(/^https?:\/\/wa\.me\//i, '')}`;
    return url;
  };

  return (
    <div className="space-y-5">
      <p className="text-xs leading-6 text-slate-600 dark:text-slate-300">
        {isEn ? (
          <>
            Add promotional images for the home screen — they rotate automatically every <strong>5 seconds</strong>, and tapping any banner opens its attached phone number or link.
          </>
        ) : (
          <>
            أضف صور الإعلانات والعروض للواجهة الرئيسية — تتبدل تلقائياً كل <strong>5 ثواني</strong>، ومن يضغط على أي صورة يتحوّل مباشرة للرقم أو الرابط المرفق وياها.
          </>
        )}
      </p>

      {/* Add / Edit Form */}
      <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-900/50">
        <div className="flex items-center justify-between gap-2">
          <div className="text-sm font-bold text-[#082653] dark:text-white">
            {editingId
              ? t('تعديل الإعلان المحدد', 'Edit Selected Banner')
              : t('إضافة إعلان جديد', 'Add New Banner')}
          </div>
          {editingId ? (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
              {t('إلغاء التعديل', 'Cancel Edit')}
            </button>
          ) : (
            <span className="tabular-nums text-[11px] font-semibold text-slate-400">
              {banners.length} / {FIELD_LIMITS.maxBanners}
            </span>
          )}
        </div>

        {/* Image Picker + Preview */}
        <div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />
          {imageDataUrl ? (
            <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-[#082653] dark:border-slate-700">
              <img
                src={imageDataUrl}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-xl"
              />
              <img
                src={imageDataUrl}
                alt={t('معاينة الإعلان', 'Banner preview')}
                className="relative z-10 mx-auto max-h-44 w-full object-contain"
              />
              <div className="absolute top-2 end-2 z-20 flex gap-1.5">
                <button
                  type="button"
                  disabled={compressing}
                  onClick={() => fileRef.current?.click()}
                  className="cursor-pointer rounded-lg bg-slate-950/70 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-950"
                >
                  {t('تغيير الصورة', 'Change Image')}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={compressing}
              onClick={() => fileRef.current?.click()}
              className="flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-7 text-center transition hover:border-[var(--brand-primary)] dark:border-slate-600 dark:bg-slate-800/60 dark:hover:border-sky-400"
            >
              <ImagePlus className="h-7 w-7 text-slate-400" />
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                {compressing
                  ? t('جاري تجهيز وضغط الصورة...', 'Preparing and compressing image...')
                  : t('اضغط لرفع صورة الإعلان', 'Tap to upload banner image')}
              </span>
              <span className="text-[11px] text-slate-400">
                {t(
                  'يتم ضغط الصورة تلقائياً لتبقى سريعة ومجانية (JPG / PNG / WebP)',
                  'Images are compressed automatically to stay fast and free (JPG / PNG / WebP)'
                )}
              </span>
            </button>
          )}
        </div>

        {/* Optional Title */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
            {t('عنوان أو وصف مختصر (اختياري)', 'Short Title or Caption (optional)')}
          </label>
          <input
            maxLength={FIELD_LIMITS.bannerTitle}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('مثال: عرض خاص على رحلات دبي هذا الأسبوع', 'e.g., Special offer on Dubai flights this week')}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#5479ac] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        {/* Click Destination: WhatsApp / Tel / Direct Link */}
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {t('عند الضغط على الصورة — حوّل الزبون إلى (اختياري)', 'On image tap — redirect to (optional)')}
            </label>
            <div className="flex rounded-lg bg-slate-200/70 p-0.5 text-[11px] font-bold dark:bg-slate-800">
              {(
                [
                  { id: 'whatsapp' as const, label: t('واتساب', 'WhatsApp'), Icon: MessageCircle },
                  { id: 'tel' as const, label: t('اتصال', 'Call'), Icon: PhoneCall },
                  { id: 'url' as const, label: t('رابط', 'Link'), Icon: Link2 },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setLinkKind(id)}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 transition ${
                    linkKind === id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101c30] dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <input
            dir="ltr"
            maxLength={FIELD_LIMITS.bannerLinkUrl}
            value={linkInput}
            onChange={(e) => setLinkInput(e.target.value)}
            placeholder={
              linkKind === 'url'
                ? t('https://instagram.com/... أو أي رابط مباشر', 'https://instagram.com/... or any direct link')
                : '07701234567'
            }
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#5479ac] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {linkKind === 'whatsapp'
              ? t(
                  'اكتب رقم الموبايل (مثلاً 07701234567) وراح يتحول تلقائياً لرابط واتساب مباشر.',
                  'Enter a mobile number (e.g., 07701234567) to auto-convert into a direct WhatsApp link.'
                )
              : linkKind === 'tel'
              ? t(
                  'اكتب رقم الموبايل حتى يفتح اتصال هاتفي مباشر عند الضغط على الصورة.',
                  'Enter a phone number to launch a direct call when the banner is tapped.'
                )
              : t(
                  'الصق أي رابط مباشر (موقع، إنستغرام، فيسبوك، خريطة، أو رابط واتساب جاهز).',
                  'Paste any direct link (website, Instagram, Facebook, map, or ready WhatsApp link).'
                )}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="h-4 w-4 accent-[#082653]"
            />
            <span>{t('ظاهر بالواجهة الرئيسية', 'Visible on home screen')}</span>
          </label>

          <button
            type="button"
            disabled={saving || compressing}
            onClick={handleSubmit}
            className="brand-primary-bg inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            <span>
              {saving
                ? t('جاري الحفظ...', 'Saving...')
                : editingId
                ? t('حفظ تعديلات الإعلان', 'Save Banner Changes')
                : t('إضافة الإعلان للواجهة', 'Add Banner')}
            </span>
          </button>
        </div>
      </div>

      {/* Existing Banners List */}
      <div className="space-y-2.5">
        <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
          {t(`الإعلانات الحالية (${banners.length})`, `Current Banners (${banners.length})`)}
        </div>
        {banners.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
            {t(
              'لا توجد صور إعلانية مضافة بعد. ارفع أول صورة من الأعلى لتظهر في الواجهة الرئيسية.',
              'No banner images added yet. Upload your first image above to show it on the home screen.'
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            {banners.map((banner, idx) => (
              <div
                key={banner.id}
                className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center dark:border-slate-700 dark:bg-slate-900/50"
              >
                <div className="h-20 w-full shrink-0 overflow-hidden rounded-lg bg-[#082653] sm:h-16 sm:w-32">
                  <img
                    src={banner.imageDataUrl}
                    alt={banner.title || t('صورة إعلان', 'Banner image')}
                    className="h-full w-full object-contain"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-bold text-[#082653] dark:text-white">
                      {banner.title || t(`إعلان رقم ${idx + 1}`, `Banner #${idx + 1}`)}
                    </span>
                    <span
                      className={`text-[11px] font-bold ${
                        banner.active
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-400'
                      }`}
                    >
                      {banner.active ? t('ظاهر', 'Visible') : t('مخفي', 'Hidden')}
                    </span>
                  </div>
                  <div
                    dir="ltr"
                    className={`mt-0.5 flex items-center gap-1 truncate text-[11px] text-slate-500 dark:text-slate-400 ${
                      isEn ? 'justify-start' : 'justify-end sm:justify-start'
                    }`}
                  >
                    {banner.linkUrl ? <ExternalLink className="h-3 w-3 shrink-0" /> : null}
                    <span className="truncate">{describeLink(banner.linkUrl)}</span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1">
                  <button
                    type="button"
                    disabled={saving || idx === 0}
                    onClick={() => onMoveBanner(banner.id, 'up')}
                    title={t('تحريك للأعلى', 'Move up')}
                    aria-label={t('تحريك للأعلى', 'Move up')}
                    className="cursor-pointer rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-50 disabled:opacity-35 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={saving || idx === banners.length - 1}
                    onClick={() => onMoveBanner(banner.id, 'down')}
                    title={t('تحريك للأسفل', 'Move down')}
                    aria-label={t('تحريك للأسفل', 'Move down')}
                    className="cursor-pointer rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-50 disabled:opacity-35 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => onToggleBannerActive(banner)}
                    title={banner.active ? t('إخفاء', 'Hide') : t('إظهار', 'Show')}
                    aria-label={banner.active ? t('إخفاء', 'Hide') : t('إظهار', 'Show')}
                    className="cursor-pointer rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    {banner.active ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => startEdit(banner)}
                    title={t('تعديل', 'Edit')}
                    aria-label={t('تعديل', 'Edit')}
                    className="cursor-pointer rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => onDeleteBanner(banner.id)}
                    title={t('حذف', 'Delete')}
                    aria-label={t('حذف', 'Delete')}
                    className="cursor-pointer rounded-lg border border-red-200 p-1.5 text-red-600 transition hover:bg-red-50 disabled:opacity-45 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
