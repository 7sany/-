import type { Timestamp } from 'firebase/firestore';

export const ADMIN_EMAIL = 'info@safirbaghdad.com';
export const DEFAULT_LOGO_PATH = '/src/assets/images/safir_baghdad_logo_1797958165405.jpg';

// Synced verbatim with firebase-blueprint.json
export const FIELD_LIMITS = {
  id: 128,
  name: 140,
  country: 120,
  settlement: 80,
  traveler: 80,
  companies: 80,
  processing: 140,
  validity: 140,
  stay: 140,
  approval: 140,
  requirements: 4000,
  notes: 2000,
  brandTitle: 80,
  brandSubtitle: 160,
  logoDataUrl: 250000,
  companyName: 140,
  displayName: 120,
  email: 160,
  phone: 40,
  commissionNote: 240,
  locationUrl: 500,
  locationLabel: 140,
  phoneLabel: 60,
  phoneNumber: 30,
  maxPhones: 10,
  maxExchangeRate: 100000,
  rateUpdatedDate: 40,
  bannerTitle: 100,
  bannerImageDataUrl: 450000,
  bannerLinkUrl: 500,
  maxBanners: 10,
  commissionTitle: 140,
  commissionAmount: 80,
  commissionDetails: 2000,
  groupTitle: 140,
  groupDestination: 120,
  groupDays: 80,
  groupHotelName: 140,
  groupHotelLocationUrl: 500,
  groupExtraTours: 2500,
  groupNotes: 2000,
  groupPrice: 80,
} as const;

export const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
export const VALID_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;
export const VALID_LOGO_DATA_URL_REGEX = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
export const SAFE_HTTP_URL_REGEX = /^https?:\/\/[^\s]+$/i;
export const SAFE_BANNER_LINK_REGEX = /^(https?:\/\/[^\s]+|tel:\+?[0-9]+)$/i;

export type BannerLinkKind = 'url' | 'whatsapp' | 'tel';
export type CommissionCategory = 'فيزا' | 'طيران' | 'فنادق' | 'كروبات' | 'عام';
export const COMMISSION_CATEGORIES: CommissionCategory[] = ['فيزا', 'طيران', 'فنادق', 'كروبات', 'عام'];

export interface CommissionRule {
  id: string;
  title: string;
  amount: string;
  category: CommissionCategory;
  details: string;
  updatedBy?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CommissionDraftInput {
  title: string;
  amount: string;
  category: CommissionCategory;
  details: string;
}

export interface GroupPublicFields {
  title: string;
  destination: string;
  days: string;
  hotelName: string;
  hotelLocationUrl: string;
  extraTours: string;
  notes: string;
}

export interface GroupFields extends GroupPublicFields {
  adminCost: string;
  settlement: string; // تسديد (company)
  selling: string; // مبيع (company)
  single: string; // سعر السنكل (company)
  traveler: string; // سعر المسافر
  travelerSingle: string; // سعر السنكل للمسافر
}

export interface GroupRecord extends GroupFields {
  id: string;
  updatedBy?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export const EMPTY_GROUP_FIELDS: GroupFields = {
  title: '',
  destination: '',
  days: '',
  hotelName: '',
  hotelLocationUrl: '',
  extraTours: '',
  notes: '',
  adminCost: '',
  settlement: '',
  selling: '',
  single: '',
  traveler: '',
  travelerSingle: '',
};

export type FlightTripType = 'oneway' | 'roundtrip';

export interface FlightPublicFields {
  tripType: FlightTripType;
  fromCode: string;
  toCode: string;
  airline: string;
  flightNumber: string;
  departDate: string;
  departTime: string;
  arrivalTime: string;
  returnDate: string;
  returnTime: string;
  stops: string;
  baggage: string;
  cabinClass: string;
  seatsLeft: string;
  notes: string;
}

export interface FlightFields extends FlightPublicFields {
  adminCost: string;
  companyPrice: string;
  travelerPrice: string;
}

export interface FlightRecord extends FlightFields {
  id: string;
  updatedBy?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export const EMPTY_FLIGHT_FIELDS: FlightFields = {
  tripType: 'oneway',
  fromCode: 'BGW',
  toCode: 'MHD',
  airline: '',
  flightNumber: '',
  departDate: '',
  departTime: '',
  arrivalTime: '',
  returnDate: '',
  returnTime: '',
  stops: 'مباشر',
  baggage: '30 كغم',
  cabinClass: 'اقتصادية',
  seatsLeft: '',
  notes: '',
  adminCost: '',
  companyPrice: '',
  travelerPrice: '',
};

export const AIRLINE_PRESETS = [
  'Iraqi Airways',
  'Mahan Air',
  'Zagros Airlines',
  'Iran Air',
  'Qeshm Air',
  'ATA Airlines',
  'Taban Air',
  'Varesh Airlines',
  'Caspian Airlines',
  'Kish Air',
  'Aseman Airlines',
  'Sepehran Airlines',
  'UR Airlines',
  'Fly Baghdad',
  'Turkish Airlines',
  'Pegasus',
  'flydubai',
  'Air Arabia',
  'Qatar Airways',
  'Royal Jordanian',
  'MEA',
];

export interface BannerAd {
  id: string;
  title: string;
  imageDataUrl: string;
  linkUrl: string;
  order: number;
  active: boolean;
  updatedBy?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface BannerDraftInput {
  title: string;
  imageDataUrl: string;
  linkUrl: string;
  active: boolean;
}

export type ClientAccountType = 'company' | 'traveler';
export type ClientRole = 'pending' | 'company' | 'traveler' | 'blocked';
export type EffectiveRole = 'admin' | 'company' | 'traveler' | 'pending' | 'blocked' | 'guest';
export type ServiceCategory = 'flights' | 'hotels' | 'visa' | 'groups' | 'commissions';
export type CurrencyMode = 'USD' | 'IQD';

export interface CompanyPhone {
  label: string;
  number: string;
}

export interface CompanySettings {
  locationUrl: string;
  locationLabel: string;
  phones: CompanyPhone[];
  exchangeRate: number; // IQD per 1 USD (0 = not configured)
  rateUpdatedDate: string;
}

export const DEFAULT_COMPANY_SETTINGS: CompanySettings = {
  locationUrl: '',
  locationLabel: '',
  phones: [],
  exchangeRate: 0,
  rateUpdatedDate: '',
};

export interface ClientProfile {
  uid: string;
  email: string;
  displayName: string;
  companyName: string;
  phone: string;
  accountType: ClientAccountType;
  role: ClientRole;
  commissionNote: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface VisaPublicFields {
  name: string;
  country: string;
  processing: string;
  validity: string;
  stay: string;
  approval: string;
  requirements: string;
  notes: string;
}

export interface VisaFields extends VisaPublicFields {
  settlement: string;
  traveler: string;
  companies: string;
}

export interface VisaRecord extends VisaPublicFields {
  id: string;
  settlement: string;
  traveler: string;
  companies: string;
  hasLegacyInlinePrices?: boolean;
  updatedBy?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface BrandingSettings {
  brandTitle: string;
  brandSubtitle: string;
  logoDataUrl: string;
  primaryColor: string;
  accentColor: string;
}

export type ThemeMode = 'light' | 'dark' | 'system';

export const OLD_DEFAULT_SUBTITLE = 'نظام إدارة معلومات الفيزا — شركة سفير بغداد للسفر والسياحة';
export const DEFAULT_SUBTITLE = 'شركة سفير بغداد للسفر والسياحة';

export const DEFAULT_BRANDING: BrandingSettings = {
  brandTitle: 'Safir Visa AI',
  brandSubtitle: DEFAULT_SUBTITLE,
  logoDataUrl: '',
  primaryColor: '#082653',
  accentColor: '#c9ad70',
};

export function normalizeBrandSubtitle(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed === OLD_DEFAULT_SUBTITLE) {
    return DEFAULT_SUBTITLE;
  }
  return raw;
}

export interface ColorPalette {
  id: string;
  name: string;
  primaryColor: string;
  accentColor: string;
}

export const COLOR_PALETTES: ColorPalette[] = [
  { id: 'safir', name: 'سفير بغداد (كحلي وذهبي)', primaryColor: '#082653', accentColor: '#c9ad70' },
  { id: 'emerald', name: 'زمردي ملكي وذهبي', primaryColor: '#0b3d33', accentColor: '#d4b46a' },
  { id: 'burgundy', name: 'عنابي دافئ ورملي', primaryColor: '#4c1424', accentColor: '#d4a373' },
  { id: 'ocean', name: 'أزرق محيطي وفضي', primaryColor: '#0c3b5e', accentColor: '#38bdf8' },
  { id: 'slate', name: 'فحمي كلاسيكي ونحاسي', primaryColor: '#1e293b', accentColor: '#d99b52' },
];

export const EMPTY_VISA_FIELDS: VisaFields = {
  name: '',
  country: '',
  settlement: '',
  traveler: '',
  companies: '',
  processing: '',
  validity: '',
  stay: '',
  approval: '',
  requirements: '',
  notes: '',
};

export const SAMPLE_VISA_SEED: VisaFields = {
  name: 'مثال — فيزا الإمارات',
  country: 'الإمارات - دبي',
  settlement: '100$',
  traveler: '150$',
  companies: '125$',
  processing: '3 إلى 5 أيام عمل',
  validity: '60 يوماً',
  stay: '30 يوماً',
  approval: 'غير محددة',
  requirements:
    'صورة واضحة عن جواز السفر ساري المفعول لمدة 6 أشهر على الأقل\nصورة شخصية بخلفية بيضاء\nتذكرة سفر أو حجز فندقي (عند الطلب)',
  notes: 'هذا سجل تجريبي. يمكنك تعديله أو حذفه وإدخال بياناتكم المعتمدة.',
};

export const LEGACY_EXPORT_COMMAND = `(()=>{const d=localStorage.getItem('safir_visa_ai_records_v1')||'[]';const b=new Blob([d],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='safir-visa-old-data.json';a.click();})();`;

function clampStr(val: unknown, max: number): string {
  return String(val ?? '').trim().slice(0, max);
}

export function sanitizeVisaFields(raw: Partial<Record<keyof VisaFields, unknown>>): VisaFields {
  return {
    name: clampStr(raw.name, FIELD_LIMITS.name),
    country: clampStr(raw.country, FIELD_LIMITS.country),
    settlement: clampStr(raw.settlement, FIELD_LIMITS.settlement),
    traveler: clampStr(raw.traveler, FIELD_LIMITS.traveler),
    companies: clampStr(raw.companies, FIELD_LIMITS.companies),
    processing: clampStr(raw.processing, FIELD_LIMITS.processing),
    validity: clampStr(raw.validity, FIELD_LIMITS.validity),
    stay: clampStr(raw.stay, FIELD_LIMITS.stay),
    approval: clampStr(raw.approval, FIELD_LIMITS.approval),
    requirements: clampStr(raw.requirements, FIELD_LIMITS.requirements),
    notes: clampStr(raw.notes, FIELD_LIMITS.notes),
  };
}

export function splitVisaPayload(fields: VisaFields) {
  return {
    publicData: {
      name: fields.name,
      country: fields.country,
      processing: fields.processing,
      validity: fields.validity,
      stay: fields.stay,
      approval: fields.approval,
      requirements: fields.requirements,
      notes: fields.notes,
    },
    adminPrice: {
      settlement: fields.settlement,
      traveler: fields.traveler,
      companies: fields.companies,
    },
    companyPrice: {
      companies: fields.companies,
    },
    travelerPrice: {
      traveler: fields.traveler,
    },
  };
}

export function sanitizeDocId(raw: unknown): string {
  const cleaned = String(raw ?? '')
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, FIELD_LIMITS.id);
  if (cleaned && VALID_ID_REGEX.test(cleaned)) {
    return cleaned;
  }
  return `v_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function formatVisaTextForAudience(
  v: VisaRecord,
  audience: 'admin' | 'company' | 'traveler' | 'public',
  options?: { currency?: CurrencyMode; exchangeRate?: number; lang?: 'ar' | 'en' }
): string {
  const currency = options?.currency ?? 'USD';
  const rate = options?.exchangeRate ?? 0;
  const en = options?.lang === 'en';
  const formatPriceLine = (raw: string, fallback = '—') => {
    if (!raw) return fallback;
    const res = formatPriceForDisplay(raw, currency, rate, fallback, en ? 'en' : 'ar');
    return res.secondary ? `${res.primary} (${res.secondary})` : res.primary;
  };

  const lines = [v.name, `${en ? 'Country' : 'الدولة'}: ${v.country || '—'}`];

  if (audience === 'admin') {
    lines.push(`${en ? 'Settlement' : 'سعر التسديد'}: ${formatPriceLine(v.settlement)}`);
    lines.push(`${en ? 'Company Price' : 'سعر الشركات'}: ${formatPriceLine(v.companies)}`);
    lines.push(`${en ? 'Traveler Price' : 'سعر المسافر'}: ${formatPriceLine(v.traveler)}`);
  } else if (audience === 'company') {
    lines.push(
      `${en ? 'Company Price' : 'سعر الشركات'}: ${formatPriceLine(v.companies, en ? 'Upon request' : 'يُحدد عند الطلب')}`
    );
  } else if (audience === 'traveler') {
    lines.push(
      `${en ? 'Price' : 'السعر'}: ${formatPriceLine(v.traveler, en ? 'Upon request' : 'يُحدد عند الطلب')}`
    );
  }

  lines.push(`${en ? 'Requirements' : 'المتطلبات'}:\n${v.requirements || '—'}`);
  lines.push(`${en ? 'Processing Time' : 'مدة الإصدار'}: ${v.processing || '—'}`);
  lines.push(`${en ? 'Validity' : 'صلاحية الفيزا'}: ${v.validity || '—'}`);
  lines.push(`${en ? 'Duration of Stay' : 'مدة الإقامة'}: ${v.stay || '—'}`);
  if (v.approval && v.approval !== 'غير متوفرة') {
    lines.push(`${en ? 'Approval Rate' : 'نسبة الموافقة / الإصدار'}: ${v.approval}`);
  }
  if (v.notes) {
    lines.push(`${en ? 'Notes' : 'ملاحظات'}: ${v.notes}`);
  }
  return lines.join('\n');
}

export function getRoleLabel(role: ClientRole): string {
  switch (role) {
    case 'company':
      return 'شركة معتمدة';
    case 'traveler':
      return 'مسافر معتمد';
    case 'blocked':
      return 'محظور';
    default:
      return 'بانتظار الموافقة';
  }
}

export function darkenHex(hex: string, factor = 0.65): string {
  if (!HEX_COLOR_REGEX.test(hex)) return '#051938';
  const r = Math.max(0, Math.round(parseInt(hex.slice(1, 3), 16) * factor));
  const g = Math.max(0, Math.round(parseInt(hex.slice(3, 5), 16) * factor));
  const b = Math.max(0, Math.round(parseInt(hex.slice(5, 7), 16) * factor));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function getContrastingTextColor(hex: string): string {
  if (!HEX_COLOR_REGEX.test(hex)) return '#0f172a';
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.58 ? '#10294e' : '#ffffff';
}

export async function compressLogoImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذّر قراءة ملف الصورة.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ملف الصورة غير صالح.'));
      img.onload = () => {
        const maxDim = 256;
        let width = img.naturalWidth || maxDim;
        let height = img.naturalHeight || maxDim;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('المتصفح لا يدعم ضغط الصورة.'));
          return;
        }
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let dataUrl = canvas.toDataURL('image/webp', 0.85);
        if (!dataUrl.startsWith('data:image/webp;base64,')) {
          dataUrl = canvas.toDataURL('image/png');
        }
        if (dataUrl.length > FIELD_LIMITS.logoDataUrl) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        }
        if (dataUrl.length > FIELD_LIMITS.logoDataUrl || !VALID_LOGO_DATA_URL_REGEX.test(dataUrl)) {
          reject(new Error('حجم الصورة كبير جداً حتى بعد الضغط. يرجى اختيار صورة أصغر.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function getStoredTheme(): ThemeMode {
  try {
    const val = localStorage.getItem('safir_theme_mode');
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // ignore storage errors
  }
  return 'system';
}

export function saveStoredTheme(mode: ThemeMode) {
  try {
    localStorage.setItem('safir_theme_mode', mode);
  } catch {
    // ignore storage errors
  }
}

export function applyThemeToDocument(mode: ThemeMode) {
  const prefersDark =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false;
  const isDark = mode === 'dark' || (mode === 'system' && prefersDark);
  document.documentElement.classList.toggle('dark', isDark);
}

// ---------- Company Info, Phone & WhatsApp Helpers ----------
export function isSafeHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  return trimmed.length > 0 && trimmed.length <= FIELD_LIMITS.locationUrl && SAFE_HTTP_URL_REGEX.test(trimmed);
}

export function normalizeMapUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed.slice(0, FIELD_LIMITS.locationUrl);
  return `https://${trimmed}`.slice(0, FIELD_LIMITS.locationUrl);
}

export function normalizeArabicDigits(input: string): string {
  return input
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function formatTelHref(rawPhone: string): string {
  const normalized = normalizeArabicDigits(rawPhone).trim();
  const hasPlus = normalized.startsWith('+');
  const digits = normalized.replace(/\D/g, '');
  if (!digits) return '#';
  return `tel:${hasPlus ? '+' : ''}${digits}`;
}

export function formatWhatsAppHref(rawPhone: string): string {
  const normalized = normalizeArabicDigits(rawPhone).trim();
  let digits = normalized.replace(/\D/g, '');
  if (!digits) return '#';
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('07') && digits.length === 11) {
    // Standard Iraqi mobile format: 07XXXXXXXXX -> 9647XXXXXXXXX
    digits = `964${digits.slice(1)}`;
  } else if (digits.startsWith('7') && digits.length === 10) {
    digits = `964${digits}`;
  }
  return `https://wa.me/${digits}`;
}

// ---------- USD / IQD Currency Conversion Helpers ----------
export function parseUsdAmount(raw: string): number | null {
  const normalized = normalizeArabicDigits(raw).trim();
  if (!normalized) return null;
  // Skip ranges like "100-150$" or "100 إلى 150"
  if (/\d\s*[-–—~]\s*\d/.test(normalized) || /إلى|الى|\bto\b/i.test(normalized)) {
    return null;
  }
  const matches = normalized.replace(/,/g, '').match(/\d+(?:\.\d+)?/g);
  if (!matches || matches.length !== 1) return null;
  const val = Number.parseFloat(matches[0]);
  if (!Number.isFinite(val) || val < 0 || val > 50000000) return null;
  return val;
}

export function detectPriceCurrency(raw: string): CurrencyMode | null {
  const normalized = normalizeArabicDigits(raw).trim();
  if (!normalized) return null;
  // Check explicit currency markers first
  if (/د\.?\s*ع|دينار|عراقي|\biqd\b/i.test(normalized)) return 'IQD';
  if (/\$|دولار|\busd\b/i.test(normalized)) return 'USD';
  // Heuristic for unmarked numbers: travel packages >= 25,000 are IQD, smaller are USD
  const numeric = parseUsdAmount(normalized);
  if (numeric !== null && numeric > 0) {
    return numeric >= 25000 ? 'IQD' : 'USD';
  }
  return null;
}

export function formatIqdNumber(amount: number): string {
  return Math.round(amount).toLocaleString('en-US');
}

export function formatIqdFromUsd(
  amountUsd: number,
  ratePerUsd: number,
  lang: 'ar' | 'en' = 'ar'
): string {
  if (!Number.isFinite(ratePerUsd) || ratePerUsd <= 0) return '';
  return `${formatIqdNumber(amountUsd * ratePerUsd)} ${lang === 'en' ? 'IQD' : 'د.ع'}`;
}

export function formatUsdFromAmount(amountUsd: number): string {
  const rounded = Math.round(amountUsd);
  return `${rounded.toLocaleString('en-US')}$`;
}

export function formatPriceForDisplay(
  raw: string,
  currency: CurrencyMode,
  exchangeRate: number,
  fallback = '—',
  lang: 'ar' | 'en' = 'ar'
): { primary: string; secondary: string | null; detectedCurrency?: CurrencyMode | null } {
  const trimmed = raw.trim();
  if (!trimmed) return { primary: fallback, secondary: null, detectedCurrency: null };

  const detected = detectPriceCurrency(trimmed);
  const amount = parseUsdAmount(trimmed);

  // If numeric and currency detected, normalize display cleanly
  if (amount !== null && detected) {
    const iqdLabel = `${formatIqdNumber(amount)} ${lang === 'en' ? 'IQD' : 'د.ع'}`;
    const usdLabel = formatUsdFromAmount(amount);

    if (detected === 'IQD') {
      if (exchangeRate > 0) {
        const convertedUsd = formatUsdFromAmount(amount / exchangeRate);
        if (currency === 'USD') {
          return { primary: convertedUsd, secondary: iqdLabel, detectedCurrency: 'IQD' };
        }
        return { primary: iqdLabel, secondary: convertedUsd, detectedCurrency: 'IQD' };
      }
      return { primary: iqdLabel, secondary: null, detectedCurrency: 'IQD' };
    }

    // detected === 'USD'
    if (exchangeRate > 0) {
      const convertedIqd = formatIqdFromUsd(amount, exchangeRate, lang);
      if (currency === 'IQD') {
        return { primary: convertedIqd, secondary: usdLabel, detectedCurrency: 'USD' };
      }
      return { primary: usdLabel, secondary: convertedIqd, detectedCurrency: 'USD' };
    }
    return { primary: usdLabel, secondary: null, detectedCurrency: 'USD' };
  }

  return { primary: trimmed, secondary: null, detectedCurrency: detected };
}

export function getStoredCurrency(): CurrencyMode {
  try {
    const val = localStorage.getItem('safir_currency_mode');
    if (val === 'IQD' || val === 'USD') return val;
  } catch {
    // ignore storage errors
  }
  return 'USD';
}

export function saveStoredCurrency(mode: CurrencyMode) {
  try {
    localStorage.setItem('safir_currency_mode', mode);
  } catch {
    // ignore storage errors
  }
}

// ---------- Home Screen Banner Helpers ----------
export function isSafeBannerLink(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  return trimmed.length <= FIELD_LIMITS.bannerLinkUrl && SAFE_BANNER_LINK_REGEX.test(trimmed);
}

export function buildBannerLinkUrl(kind: BannerLinkKind, rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';
  if (kind === 'tel') {
    const normalized = normalizeArabicDigits(trimmed);
    const hasPlus = normalized.startsWith('+');
    const digits = normalized.replace(/\D/g, '');
    if (digits.length < 3) return '';
    return `tel:${hasPlus ? '+' : ''}${digits}`.slice(0, FIELD_LIMITS.bannerLinkUrl);
  }
  if (kind === 'whatsapp') {
    if (/^https?:\/\//i.test(trimmed)) return trimmed.slice(0, FIELD_LIMITS.bannerLinkUrl);
    const waHref = formatWhatsAppHref(trimmed);
    return waHref === '#' ? '' : waHref.slice(0, FIELD_LIMITS.bannerLinkUrl);
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed.slice(0, FIELD_LIMITS.bannerLinkUrl);
  }
  // If user pasted a bare phone number in URL mode, route smoothly to WhatsApp
  const cleanDigits = normalizeArabicDigits(trimmed).replace(/[\s\-()]/g, '');
  if (/^\+?\d{7,15}$/.test(cleanDigits)) {
    const waHref = formatWhatsAppHref(cleanDigits);
    return waHref === '#' ? '' : waHref.slice(0, FIELD_LIMITS.bannerLinkUrl);
  }
  return `https://${trimmed}`.slice(0, FIELD_LIMITS.bannerLinkUrl);
}

export function detectBannerLinkInput(linkUrl: string): { kind: BannerLinkKind; value: string } {
  const trimmed = linkUrl.trim();
  if (!trimmed) return { kind: 'whatsapp', value: '' };
  if (/^tel:/i.test(trimmed)) {
    return { kind: 'tel', value: trimmed.replace(/^tel:/i, '') };
  }
  if (/^https?:\/\/wa\.me\//i.test(trimmed)) {
    return { kind: 'whatsapp', value: trimmed.replace(/^https?:\/\/wa\.me\//i, '') };
  }
  return { kind: 'url', value: trimmed };
}

export async function compressBannerImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذّر قراءة ملف الصورة.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ملف الصورة غير صالح.'));
      img.onload = () => {
        const attempts = [
          { maxW: 1200, maxH: 520, q: 0.82 },
          { maxW: 1024, maxH: 460, q: 0.74 },
          { maxW: 860, maxH: 400, q: 0.66 },
        ];

        for (const { maxW, maxH, q } of attempts) {
          let width = img.naturalWidth || maxW;
          let height = img.naturalHeight || maxH;
          if (width > maxW || height > maxH) {
            const ratio = Math.min(maxW / width, maxH / height);
            width = Math.max(1, Math.round(width * ratio));
            height = Math.max(1, Math.round(height * ratio));
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('المتصفح لا يدعم ضغط الصورة.'));
            return;
          }
          ctx.clearRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          let dataUrl = canvas.toDataURL('image/webp', q);
          if (!dataUrl.startsWith('data:image/webp;base64,')) {
            dataUrl = canvas.toDataURL('image/jpeg', q);
          }
          if (
            dataUrl.length <= FIELD_LIMITS.bannerImageDataUrl &&
            VALID_LOGO_DATA_URL_REGEX.test(dataUrl)
          ) {
            resolve(dataUrl);
            return;
          }
          const jpegFallback = canvas.toDataURL('image/jpeg', Math.max(0.55, q - 0.1));
          if (
            jpegFallback.length <= FIELD_LIMITS.bannerImageDataUrl &&
            VALID_LOGO_DATA_URL_REGEX.test(jpegFallback)
          ) {
            resolve(jpegFallback);
            return;
          }
        }

        reject(new Error('حجم صورة الإعلان كبير جداً حتى بعد الضغط. يرجى اختيار صورة أصغر.'));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

// ---------- Group Tours Helpers ----------
export function sanitizeGroupFields(raw: Partial<Record<keyof GroupFields, unknown>>): GroupFields {
  const rawLoc = clampStr(raw.hotelLocationUrl, FIELD_LIMITS.groupHotelLocationUrl);
  const safeLoc = rawLoc ? normalizeMapUrl(rawLoc) : '';
  return {
    title: clampStr(raw.title, FIELD_LIMITS.groupTitle),
    destination: clampStr(raw.destination, FIELD_LIMITS.groupDestination),
    days: clampStr(raw.days, FIELD_LIMITS.groupDays),
    hotelName: clampStr(raw.hotelName, FIELD_LIMITS.groupHotelName),
    hotelLocationUrl: isSafeHttpUrl(safeLoc) ? safeLoc : '',
    extraTours: clampStr(raw.extraTours, FIELD_LIMITS.groupExtraTours),
    notes: clampStr(raw.notes, FIELD_LIMITS.groupNotes),
    adminCost: clampStr(raw.adminCost, FIELD_LIMITS.groupPrice),
    settlement: clampStr(raw.settlement, FIELD_LIMITS.groupPrice),
    selling: clampStr(raw.selling, FIELD_LIMITS.groupPrice),
    single: clampStr(raw.single, FIELD_LIMITS.groupPrice),
    traveler: clampStr(raw.traveler, FIELD_LIMITS.groupPrice),
    travelerSingle: clampStr(raw.travelerSingle, FIELD_LIMITS.groupPrice),
  };
}

export function splitGroupPayload(fields: GroupFields) {
  return {
    publicData: {
      title: fields.title,
      destination: fields.destination,
      days: fields.days,
      hotelName: fields.hotelName,
      hotelLocationUrl: fields.hotelLocationUrl,
      extraTours: fields.extraTours,
      notes: fields.notes,
    },
    adminPrice: {
      adminCost: fields.adminCost,
      settlement: fields.settlement,
      selling: fields.selling,
      single: fields.single,
      traveler: fields.traveler,
      travelerSingle: fields.travelerSingle,
    },
    companyPrice: {
      settlement: fields.settlement,
      selling: fields.selling,
      single: fields.single,
    },
    travelerPrice: {
      traveler: fields.traveler,
      single: fields.travelerSingle,
    },
  };
}

export function buildGoogleSearchHotelUrl(hotelName: string, destination = ''): string {
  const q = [hotelName.trim(), destination.trim()].filter(Boolean).join(' ');
  if (!q) return '';
  return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
}

export function formatGroupTextForAudience(
  g: GroupRecord,
  audience: 'admin' | 'company' | 'traveler' | 'public',
  options?: { currency?: CurrencyMode; exchangeRate?: number; lang?: 'ar' | 'en' }
): string {
  const currency = options?.currency ?? 'USD';
  const rate = options?.exchangeRate ?? 0;
  const en = options?.lang === 'en';
  const fmt = (raw: string, fallback = '—') => {
    if (!raw) return fallback;
    const res = formatPriceForDisplay(raw, currency, rate, fallback, en ? 'en' : 'ar');
    return res.secondary ? `${res.primary} (${res.secondary})` : res.primary;
  };

  const lines = [g.title];
  if (g.destination) lines.push(`${en ? 'Destination' : 'الوجهة'}: ${g.destination}`);
  if (g.days) lines.push(`${en ? 'Duration' : 'عدد الأيام'}: ${g.days}`);

  if (audience === 'admin') {
    if (g.adminCost) lines.push(`${en ? 'Private Cost' : 'التكلفة الخاصة'}: ${fmt(g.adminCost)}`);
    if (g.settlement) lines.push(`${en ? 'Settlement' : 'تسديد'}: ${fmt(g.settlement)}`);
    if (g.selling) lines.push(`${en ? 'Selling' : 'مبيع'}: ${fmt(g.selling)}`);
    if (g.single) lines.push(`${en ? 'Single Price' : 'سعر السنكل'}: ${fmt(g.single)}`);
    if (g.traveler) lines.push(`${en ? 'Traveler Price' : 'سعر المسافر'}: ${fmt(g.traveler)}`);
    if (g.travelerSingle) lines.push(`${en ? 'Traveler Single' : 'سنكل المسافر'}: ${fmt(g.travelerSingle)}`);
  } else if (audience === 'company') {
    // Deliberately labeled تسديد / مبيع / سعر السنكل (Settlement / Selling / Single Price) without the word "for companies"
    if (g.settlement) lines.push(`${en ? 'Settlement' : 'تسديد'}: ${fmt(g.settlement)}`);
    if (g.selling) lines.push(`${en ? 'Selling' : 'مبيع'}: ${fmt(g.selling)}`);
    if (g.single) lines.push(`${en ? 'Single Price' : 'سعر السنكل'}: ${fmt(g.single)}`);
  } else if (audience === 'traveler') {
    if (g.traveler) lines.push(`${en ? 'Price' : 'السعر'}: ${fmt(g.traveler)}`);
    if (g.travelerSingle) lines.push(`${en ? 'Single Price' : 'سعر السنكل'}: ${fmt(g.travelerSingle)}`);
  }

  if (g.hotelName) {
    lines.push(`${en ? 'Hotel' : 'الفندق'}: ${g.hotelName}`);
    lines.push(
      `${en ? 'Search hotel on Google' : 'بحث عن الفندق في Google'}: ${buildGoogleSearchHotelUrl(g.hotelName, g.destination)}`
    );
  }
  if (g.hotelLocationUrl) {
    lines.push(`${en ? 'Hotel Location' : 'موقع الفندق'}: ${g.hotelLocationUrl}`);
  }
  if (g.extraTours) {
    lines.push(`${en ? 'Extra Tours' : 'جولات إضافية'}:\n${g.extraTours}`);
  }
  if (g.notes) {
    lines.push(`${en ? 'Notes' : 'ملاحظات'}: ${g.notes}`);
  }
  return lines.join('\n');
}

export function formatFlightTextForAudience(
  f: FlightRecord,
  audience: 'admin' | 'company' | 'traveler' | 'public',
  options?: {
    currency?: CurrencyMode;
    exchangeRate?: number;
    lang?: 'ar' | 'en';
    passengers?: number;
    brandTitle?: string;
  }
): string {
  const currency = options?.currency ?? 'USD';
  const rate = options?.exchangeRate ?? 0;
  const en = options?.lang === 'en';
  const passengers = options?.passengers ?? 1;
  const fmt = (raw: string, fallback = '—') => {
    if (!raw) return fallback;
    const res = formatPriceForDisplay(raw, currency, rate, fallback, en ? 'en' : 'ar');
    return res.secondary ? `${res.primary} (${res.secondary})` : res.primary;
  };

  const lines: string[] = [];
  if (options?.brandTitle) lines.push(options.brandTitle);
  lines.push(`${f.fromCode} → ${f.toCode} (${f.tripType === 'oneway' ? (en ? 'One-Way' : 'ذهاب فقط') : (en ? 'Round-Trip' : 'ذهاب وعودة')})`);
  lines.push(`${en ? 'Airline' : 'الناقل'}: ${f.airline}${f.flightNumber ? ` (${f.flightNumber})` : ''}`);
  if (f.departDate || f.departTime) {
    lines.push(`${en ? 'Departure' : 'الذهاب'}: ${[f.departDate, f.departTime && f.arrivalTime ? `${f.departTime} → ${f.arrivalTime}` : f.departTime].filter(Boolean).join(' · ')}`);
  }
  if (f.tripType === 'roundtrip' && (f.returnDate || f.returnTime)) {
    lines.push(`${en ? 'Return' : 'العودة'}: ${[f.returnDate, f.returnTime].filter(Boolean).join(' · ')}`);
  }
  if (f.stops) lines.push(`${en ? 'Stops' : 'التوقف'}: ${f.stops}`);
  if (f.baggage) lines.push(`${en ? 'Baggage' : 'الأمتعة'}: ${f.baggage}`);
  if (f.cabinClass) lines.push(`${en ? 'Class' : 'الدرجة'}: ${f.cabinClass}`);
  if (passengers > 1) lines.push(`${en ? 'Passengers' : 'عدد المسافرين'}: ${passengers}`);

  if (audience === 'admin') {
    if (f.adminCost) lines.push(`${en ? 'Cost' : 'التكلفة'}: ${fmt(f.adminCost)}`);
    if (f.companyPrice) lines.push(`${en ? 'Company Price' : 'سعر الشركات'}: ${fmt(f.companyPrice)}`);
    if (f.travelerPrice) lines.push(`${en ? 'Traveler Price' : 'سعر المسافر'}: ${fmt(f.travelerPrice)}`);
  } else if (audience === 'company') {
    if (f.companyPrice) lines.push(`${en ? 'Company Price' : 'سعر الشركات'}: ${fmt(f.companyPrice)}`);
  } else if (audience === 'traveler') {
    if (f.travelerPrice) lines.push(`${en ? 'Price' : 'السعر'}: ${fmt(f.travelerPrice)}`);
  }

  if (f.notes) lines.push(`${en ? 'Notes' : 'ملاحظات'}: ${f.notes}`);
  return lines.join('\n');
}
