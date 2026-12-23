import { Compass, ExternalLink, Hotel, MapPin, Phone, Plane, type LucideIcon } from 'lucide-react';
import {
  getContrastingTextColor,
  isSafeHttpUrl,
  type BrandingSettings,
  type CompanySettings,
  type ServiceCategory,
} from '../lib/constants';

interface CategoryMeta {
  title: string;
  subtitle: string;
  description: string;
  Icon: LucideIcon;
  highlights: string[];
}

const CATEGORY_CONTENT: Record<Exclude<ServiceCategory, 'visa' | 'commissions'>, CategoryMeta> = {
  flights: {
    title: 'قسم الطيران',
    subtitle: 'حجوزات التذاكر وتجييك الرحلات',
    description:
      'تم تجهيز هذه الخانة لربط أنظمة حجوزات الطيران وتجييك التذاكر والأسعار المباشرة قريباً. إلى حين التفعيل، يمكنك التواصل معنا مباشرة لحجز أو الاستفسار عن أي رحلة.',
    Icon: Plane,
    highlights: [
      'حجز تذاكر الطيران الداخلي والدولي',
      'تجييك الرحلات وتغيير المواعيد',
      'توفير أسعار خاصة للشركات والمسافرين',
    ],
  },
  hotels: {
    title: 'قسم الفنادق',
    subtitle: 'حجوزات الإقامة والفنادق حول العالم',
    description:
      'تم تجهيز هذه الخانة لعرض عروض الفنادق وربط أنظمة الحجز الفندقي قريباً. للاستفسار عن توفر الغرف والأسعار الحالية، تواصل مع فريقنا مباشرة.',
    Icon: Hotel,
    highlights: [
      'حجوزات فنادق من 3 إلى 5 نجوم',
      'خيارات إقامة عائلية وفردية',
      'أسعار تنافسية وتأكيد سريع للحجوزات',
    ],
  },
  groups: {
    title: 'قسم الكروبات السياحية',
    subtitle: 'البرامج والرحلات الجماعية المنظمة',
    description:
      'تم تجهيز هذه الخانة لعرض جداول الكروبات السياحية والرحلات الموسمية والمقاعد المتاحة قريباً. تواصل معنا الآن لمعرفة أقرب مواعيد الانطلاق والتفاصيل.',
    Icon: Compass,
    highlights: [
      'رحلات جماعية منظمة لأهم الوجهات السياحية',
      'برامج شاملة التذاكر والفنادق والجولات',
      'حجوزات مباشرة للمسافرين والشركات',
    ],
  },
};

interface ServiceSectionPlaceholderProps {
  category: Exclude<ServiceCategory, 'visa' | 'commissions'>;
  branding: BrandingSettings;
  companyInfo: CompanySettings;
  onOpenCompanyInfo: () => void;
}

export function ServiceSectionPlaceholder({
  category,
  branding,
  companyInfo,
  onOpenCompanyInfo,
}: ServiceSectionPlaceholderProps) {
  const meta = CATEGORY_CONTENT[category];
  const { Icon } = meta;
  const accentTextColor = getContrastingTextColor(branding.accentColor);
  const hasLocation = isSafeHttpUrl(companyInfo.locationUrl);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10 dark:border-slate-800 dark:bg-[#101c30]">
      <div className="mx-auto max-w-2xl text-center">
        <div
          className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl text-white shadow-sm"
          style={{ backgroundColor: branding.primaryColor }}
        >
          <Icon className="h-8 w-8" />
        </div>

        <h2 className="font-display text-2xl font-extrabold text-[#082653] dark:text-white">
          {meta.title}
        </h2>
        <p className="mt-1 text-sm font-semibold text-slate-500 dark:text-slate-400">
          {meta.subtitle}
        </p>

        <div className="mt-4 inline-flex items-center gap-2 rounded-lg bg-amber-50 px-3.5 py-1.5 text-xs font-bold text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
          <span>قريباً — جاري تجهيز وربط الأنظمة</span>
        </div>

        <p className="mt-5 text-sm leading-8 text-slate-600 dark:text-slate-300">
          {meta.description}
        </p>

        <div className="mt-6 grid grid-cols-1 gap-3 text-right sm:grid-cols-3">
          {meta.highlights.map((item) => (
            <div
              key={item}
              className="rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-3 text-xs font-semibold leading-6 text-slate-700 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-200"
            >
              {item}
            </div>
          ))}
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onOpenCompanyInfo}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition hover:opacity-90"
            style={{ backgroundColor: branding.accentColor, color: accentTextColor }}
          >
            <Phone className="h-4 w-4" />
            <span>التواصل مع الشركة (اتصال / واتساب)</span>
          </button>

          {hasLocation ? (
            <a
              href={companyInfo.locationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <MapPin className="h-4 w-4" />
              <span>موقع الشركة</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          ) : null}
        </div>
      </div>
    </section>
  );
}
