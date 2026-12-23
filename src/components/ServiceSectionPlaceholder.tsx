import { ExternalLink, Hotel, MapPin, Phone, Plane, type LucideIcon } from 'lucide-react';
import {
  getContrastingTextColor,
  isSafeHttpUrl,
  type BrandingSettings,
  type CompanySettings,
  type ServiceCategory,
} from '../lib/constants';
import { useLanguage, type Language } from '../lib/i18n';

interface CategoryMeta {
  title: string;
  subtitle: string;
  description: string;
  Icon: LucideIcon;
  highlights: string[];
}

function getCategoryContent(
  category: Exclude<ServiceCategory, 'visa' | 'commissions' | 'groups'>,
  lang: Language
): CategoryMeta {
  const en = lang === 'en';
  if (category === 'flights') {
    return {
      title: en ? 'Flights' : 'قسم الطيران',
      subtitle: en ? 'Flight Bookings & Ticket Checking' : 'حجوزات التذاكر وتجييك الرحلات',
      description: en
        ? 'This section is prepared to connect live flight booking and ticket checking systems soon. Until then, contact us directly to book or inquire about any flight.'
        : 'تم تجهيز هذه الخانة لربط أنظمة حجوزات الطيران وتجييك التذاكر والأسعار المباشرة قريباً. إلى حين التفعيل، يمكنك التواصل معنا مباشرة لحجز أو الاستفسار عن أي رحلة.',
      Icon: Plane,
      highlights: en
        ? [
            'Domestic & international flight tickets',
            'Flight checking & date changes',
            'Special fares for partners & travelers',
          ]
        : [
            'حجز تذاكر الطيران الداخلي والدولي',
            'تجييك الرحلات وتغيير المواعيد',
            'توفير أسعار خاصة للشركات والمسافرين',
          ],
    };
  }
  return {
    title: en ? 'Hotels' : 'قسم الفنادق',
    subtitle: en ? 'Worldwide Hotel & Accommodation Bookings' : 'حجوزات الإقامة والفنادق حول العالم',
    description: en
      ? 'This section is prepared to showcase hotel offers and connect live booking systems soon. For room availability and current rates, reach out to our team directly.'
      : 'تم تجهيز هذه الخانة لعرض عروض الفنادق وربط أنظمة الحجز الفندقي قريباً. للاستفسار عن توفر الغرف والأسعار الحالية، تواصل مع فريقنا مباشرة.',
    Icon: Hotel,
    highlights: en
      ? [
          '3 to 5 star hotel reservations',
          'Family & solo stay options',
          'Competitive rates & fast confirmation',
        ]
      : [
          'حجوزات فنادق من 3 إلى 5 نجوم',
          'خيارات إقامة عائلية وفردية',
          'أسعار تنافسية وتأكيد سريع للحجوزات',
        ],
  };
}

interface ServiceSectionPlaceholderProps {
  category: Exclude<ServiceCategory, 'visa' | 'commissions' | 'groups'>;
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
  const { lang, t } = useLanguage();
  const meta = getCategoryContent(category, lang);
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
          <span>{t('قريباً — جاري تجهيز وربط الأنظمة', 'Coming soon — integrating booking systems')}</span>
        </div>

        <p className="mt-5 text-sm leading-8 text-slate-600 dark:text-slate-300">
          {meta.description}
        </p>

        <div className="mt-6 grid grid-cols-1 gap-3 text-start sm:grid-cols-3">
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
            <span>{t('التواصل مع الشركة (اتصال / واتساب)', 'Contact Company (Call / WhatsApp)')}</span>
          </button>

          {hasLocation ? (
            <a
              href={companyInfo.locationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <MapPin className="h-4 w-4" />
              <span>{t('موقع الشركة', 'Company Location')}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          ) : null}
        </div>
      </div>
    </section>
  );
}
