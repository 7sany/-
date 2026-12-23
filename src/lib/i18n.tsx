import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { ClientRole, CommissionCategory } from './constants';

export type Language = 'ar' | 'en';

const STORAGE_KEY = 'safir_ui_lang';

export function getStoredLanguage(): Language {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === 'en' || val === 'ar') return val;
  } catch {
    // ignore storage errors
  }
  return 'ar';
}

export function saveStoredLanguage(lang: Language) {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

export function applyLanguageToDocument(lang: Language) {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
}

export function getCommissionCategoryLabel(cat: CommissionCategory, lang: Language): string {
  if (lang === 'ar') return cat;
  switch (cat) {
    case 'فيزا':
      return 'Visa';
    case 'طيران':
      return 'Flights';
    case 'فنادق':
      return 'Hotels';
    case 'كروبات':
      return 'Groups';
    default:
      return 'General';
  }
}

export function getClientRoleLabel(role: ClientRole, lang: Language): string {
  if (lang === 'ar') {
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
  switch (role) {
    case 'company':
      return 'Approved Company';
    case 'traveler':
      return 'Approved Traveler';
    case 'blocked':
      return 'Blocked';
    default:
      return 'Pending Approval';
  }
}

export function getPaletteLabel(id: string, arabicName: string, lang: Language): string {
  if (lang === 'ar') return arabicName;
  switch (id) {
    case 'safir':
      return 'Safir Baghdad (Navy & Gold)';
    case 'emerald':
      return 'Royal Emerald & Gold';
    case 'burgundy':
      return 'Warm Burgundy & Sand';
    case 'ocean':
      return 'Ocean Blue & Silver';
    case 'slate':
      return 'Classic Charcoal & Copper';
    default:
      return arabicName;
  }
}

interface LanguageContextValue {
  lang: Language;
  isEn: boolean;
  dir: 'rtl' | 'ltr';
  setLang: (next: Language) => void;
  toggleLang: () => void;
  t: (ar: string, en: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'ar',
  isEn: false,
  dir: 'rtl',
  setLang: () => {},
  toggleLang: () => {},
  t: (ar) => ar,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => getStoredLanguage());

  useEffect(() => {
    applyLanguageToDocument(lang);
    saveStoredLanguage(lang);
  }, [lang]);

  const setLang = (next: Language) => setLangState(next);
  const toggleLang = () => setLangState((prev) => (prev === 'ar' ? 'en' : 'ar'));
  const t = (ar: string, en: string) => (lang === 'en' ? en : ar);

  return (
    <LanguageContext.Provider
      value={{
        lang,
        isEn: lang === 'en',
        dir: lang === 'en' ? 'ltr' : 'rtl',
        setLang,
        toggleLang,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
