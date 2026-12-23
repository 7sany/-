import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ImagePlus,
  MessageCircle,
  PhoneCall,
} from 'lucide-react';
import { isSafeBannerLink, type BannerAd } from '../lib/constants';
import { useLanguage } from '../lib/i18n';

const AUTO_ADVANCE_MS = 5000;

interface BannerCarouselProps {
  banners: BannerAd[];
  isAdmin: boolean;
  onManageBanners: () => void;
}

export function BannerCarousel({ banners, isAdmin, onManageBanners }: BannerCarouselProps) {
  const { t } = useLanguage();
  const activeBanners = banners.filter((b) => b.active && b.imageDataUrl);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const count = activeBanners.length;
  const safeIndex = count > 0 ? index % count : 0;

  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      setIndex((prev) => (prev + 1) % count);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  if (count === 0) {
    if (!isAdmin) return null;
    return (
      <button
        type="button"
        onClick={onManageBanners}
        className="mb-5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white/70 px-4 py-3.5 text-xs font-semibold text-slate-600 transition hover:border-[var(--brand-primary)] hover:bg-white hover:text-[#082653] dark:border-slate-700 dark:bg-[#101c30]/60 dark:text-slate-300 dark:hover:border-sky-400 dark:hover:text-white"
      >
        <ImagePlus className="h-4 w-4 shrink-0" />
        <span>
          {t(
            'إضافة إعلانات وصور متحركة للواجهة الرئيسية (تتغير كل 5 ثواني)',
            'Add rotating promotional banners to the home screen (every 5s)'
          )}
        </span>
      </button>
    );
  }

  const current = activeBanners[safeIndex];
  const hasLink = isSafeBannerLink(current.linkUrl);
  const isTel = /^tel:/i.test(current.linkUrl);
  const isWhatsApp = /^https?:\/\/wa\.me\//i.test(current.linkUrl);

  const goPrev = () => setIndex((prev) => (prev - 1 + count) % count);
  const goNext = () => setIndex((prev) => (prev + 1) % count);

  const slideVisual = (
    <div className="relative flex aspect-[16/9] max-h-[340px] w-full items-center justify-center overflow-hidden bg-[#082653] sm:aspect-[21/7]">
      {/* Soft blurred fill so promo flyers with text never get awkwardly cropped */}
      <img
        src={current.imageDataUrl}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-xl"
      />
      <img
        key={current.id}
        src={current.imageDataUrl}
        alt={current.title || t('إعلان شركة سفير بغداد', 'Safir Baghdad announcement')}
        className="relative z-10 h-full w-full object-contain transition-opacity duration-500"
      />

      {/* Optional subtle caption or link cue */}
      {current.title || hasLink ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-wrap items-end justify-between gap-2 bg-gradient-to-t from-slate-950/75 via-slate-950/25 to-transparent px-3 pt-8 pb-7 sm:px-5 sm:pt-10 sm:pb-8">
          {current.title ? (
            <div className="font-display max-w-[68%] truncate text-xs font-bold text-white drop-shadow sm:max-w-[75%] sm:text-base">
              {current.title}
            </div>
          ) : (
            <span />
          )}
          {hasLink ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white/90 px-2.5 py-1 text-[11px] font-bold text-[#082653] shadow-sm">
              {isTel ? (
                <>
                  <PhoneCall className="h-3.5 w-3.5" />
                  <span>{t('اضغط للاتصال', 'Tap to call')}</span>
                </>
              ) : isWhatsApp ? (
                <>
                  <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{t('اضغط للواتساب', 'Chat on WhatsApp')}</span>
                </>
              ) : (
                <>
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>{t('فتح الرابط', 'Open link')}</span>
                </>
              )}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  return (
    <section
      aria-label={t('إعلانات وعروض الشركة', 'Company offers and banners')}
      className="group relative mb-6 overflow-hidden rounded-2xl border border-slate-200/80 bg-[#082653] shadow-sm dark:border-slate-700"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {hasLink ? (
        <a
          href={current.linkUrl}
          target={isTel ? undefined : '_blank'}
          rel={isTel ? undefined : 'noopener noreferrer'}
          aria-label={current.title || t('فتح رابط الإعلان', 'Open banner link')}
          className="block cursor-pointer"
        >
          {slideVisual}
        </a>
      ) : (
        slideVisual
      )}

      {/* Prev / Next arrows */}
      {count > 1 ? (
        <>
          <button
            type="button"
            onClick={goNext}
            aria-label={t('الإعلان التالي', 'Next banner')}
            className="absolute top-1/2 left-2 z-30 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-slate-950/45 text-white backdrop-blur-xs transition hover:bg-slate-950/70 sm:left-3 sm:h-9 sm:w-9"
          >
            <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
          <button
            type="button"
            onClick={goPrev}
            aria-label={t('الإعلان السابق', 'Previous banner')}
            className="absolute top-1/2 right-2 z-30 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-slate-950/45 text-white backdrop-blur-xs transition hover:bg-slate-950/70 sm:right-3 sm:h-9 sm:w-9"
          >
            <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>

          {/* Dots */}
          <div className="absolute inset-x-0 bottom-2.5 z-30 flex items-center justify-center gap-1.5">
            {activeBanners.map((b, i) => {
              const isActive = i === safeIndex;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-label={t(`عرض الإعلان ${i + 1}`, `Show banner ${i + 1}`)}
                  className={`h-2 cursor-pointer rounded-full transition-all ${
                    isActive ? 'w-6 bg-white shadow-xs' : 'w-2 bg-white/50 hover:bg-white/80'
                  }`}
                />
              );
            })}
          </div>
        </>
      ) : null}

      {/* Admin quick manage button */}
      {isAdmin ? (
        <button
          type="button"
          onClick={onManageBanners}
          className="absolute top-2.5 end-2.5 z-30 cursor-pointer rounded-lg bg-slate-950/55 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs transition hover:bg-slate-950/80 sm:top-3 sm:end-3"
        >
          {t('تعديل الإعلانات', 'Manage Banners')}
        </button>
      ) : null}
    </section>
  );
}
