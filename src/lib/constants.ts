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
} as const;

export const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
export const VALID_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;
export const VALID_LOGO_DATA_URL_REGEX = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

export type ClientAccountType = 'company' | 'traveler';
export type ClientRole = 'pending' | 'company' | 'traveler' | 'blocked';
export type EffectiveRole = 'admin' | 'company' | 'traveler' | 'pending' | 'blocked' | 'guest';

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

export const DEFAULT_BRANDING: BrandingSettings = {
  brandTitle: 'Safir Visa AI',
  brandSubtitle: 'نظام إدارة معلومات الفيزا — شركة سفير بغداد للسفر والسياحة',
  logoDataUrl: '',
  primaryColor: '#082653',
  accentColor: '#c9ad70',
};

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
  audience: 'admin' | 'company' | 'traveler' | 'public'
): string {
  const lines = [v.name, `الدولة: ${v.country || '—'}`];

  if (audience === 'admin') {
    lines.push(`سعر التسديد: ${v.settlement || '—'}`);
    lines.push(`سعر الشركات: ${v.companies || '—'}`);
    lines.push(`سعر المسافر: ${v.traveler || '—'}`);
  } else if (audience === 'company') {
    lines.push(`سعر الشركات: ${v.companies || 'يُحدد عند الطلب'}`);
  } else if (audience === 'traveler') {
    lines.push(`السعر: ${v.traveler || 'يُحدد عند الطلب'}`);
  }

  lines.push(`المتطلبات:\n${v.requirements || '—'}`);
  lines.push(`مدة الإصدار: ${v.processing || '—'}`);
  lines.push(`صلاحية الفيزا: ${v.validity || '—'}`);
  lines.push(`مدة الإقامة: ${v.stay || '—'}`);
  if (v.approval && v.approval !== 'غير متوفرة') {
    lines.push(`نسبة الموافقة / الإصدار: ${v.approval}`);
  }
  if (v.notes) {
    lines.push(`ملاحظات: ${v.notes}`);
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
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = mode === 'dark' || (mode === 'system' && prefersDark);
  document.documentElement.classList.toggle('dark', isDark);
}
