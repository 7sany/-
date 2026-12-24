import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  ArrowLeftRight,
  Building2,
  Check,
  Compass,
  Copy,
  Edit3,
  FileText,
  Globe,
  Hotel,
  Lock,
  LogIn,
  LogOut,
  Percent,
  Phone,
  Plane,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  DEFAULT_BRANDING,
  DEFAULT_COMPANY_SETTINGS,
  DEFAULT_LOGO_PATH,
  FIELD_LIMITS,
  HEX_COLOR_REGEX,
  SAMPLE_VISA_SEED,
  VALID_LOGO_DATA_URL_REGEX,
  applyThemeToDocument,
  darkenHex,
  formatIqdNumber,
  formatPriceForDisplay,
  formatVisaTextForAudience,
  getContrastingTextColor,
  getStoredCurrency,
  getStoredTheme,
  isSafeHttpUrl,
  normalizeBrandSubtitle,
  sanitizeDocId,
  sanitizeVisaFields,
  saveStoredCurrency,
  saveStoredTheme,
  splitGroupPayload,
  splitVisaPayload,
  type BannerAd,
  type BannerDraftInput,
  type BrandingSettings,
  type ClientProfile,
  type ClientRole,
  type CommissionCategory,
  type CommissionDraftInput,
  type CommissionRule,
  type CompanyPhone,
  type CompanySettings,
  type CurrencyMode,
  type EffectiveRole,
  type FlightFields,
  type FlightRecord,
  type FlightTripType,
  type GroupFields,
  type GroupRecord,
  type ServiceCategory,
  type ThemeMode,
  type VisaFields,
  type VisaRecord,
} from './lib/constants';
import {
  OperationType,
  auth,
  db,
  extractFriendlyErrorMessage,
  handleFirestoreError,
  signInAdminWithGoogle,
  signOutAdmin,
} from './lib/firebase';
import { BannerCarousel } from './components/BannerCarousel';
import { ClientRegistrationModal } from './components/ClientRegistrationModal';
import { CommissionsSection } from './components/CommissionsSection';
import { CompanyInfoModal } from './components/CompanyInfoModal';
import { ConfirmModal } from './components/ConfirmModal';
import { FlightFormModal } from './components/FlightFormModal';
import { FlightsSection } from './components/FlightsSection';
import { GroupFormModal } from './components/GroupFormModal';
import { GroupImportModal } from './components/GroupImportModal';
import { isNonGroupNoise, type GroupSourceId } from './lib/groupsHierarchy';
import { GroupsSection } from './components/GroupsSection';
import type { SeededGroupItem } from './lib/istanbulGroupsSeed';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ServiceSectionPlaceholder } from './components/ServiceSectionPlaceholder';
import { SettingsModal, type SettingsTab } from './components/SettingsModal';
import { VisaFormModal } from './components/VisaFormModal';
import { getStoredLanguage, useLanguage } from './lib/i18n';

interface ToastState {
  message: string;
  kind: 'success' | 'error';
}

interface AdminPriceEntry {
  settlement: string;
  traveler: string;
  companies: string;
}

interface GroupAdminPriceEntry {
  adminCost: string;
  settlement: string;
  selling: string;
  single: string;
  traveler: string;
  travelerSingle: string;
}

interface GroupCompanyPriceEntry {
  settlement: string;
  selling: string;
  single: string;
}

interface GroupTravelerPriceEntry {
  traveler: string;
  single: string;
}

interface FlightAdminPriceEntry {
  adminCost: string;
  companyPrice: string;
  travelerPrice: string;
}

export default function App() {
  const { lang, isEn, toggleLang, t } = useLanguage();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [clientProfile, setClientProfile] = useState<ClientProfile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [editingProfileModal, setEditingProfileModal] = useState(false);

  const [publicVisas, setPublicVisas] = useState<VisaRecord[]>([]);
  const [adminPrices, setAdminPrices] = useState<Record<string, AdminPriceEntry>>({});
  const [companyPrices, setCompanyPrices] = useState<Record<string, string>>({});
  const [travelerPrices, setTravelerPrices] = useState<Record<string, string>>({});
  const [loadingVisas, setLoadingVisas] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [clients, setClients] = useState<ClientProfile[]>([]);
  const [loadingClients, setLoadingClients] = useState(false);
  const [updatingClientUid, setUpdatingClientUid] = useState<string | null>(null);

  const [branding, setBranding] = useState<BrandingSettings>(DEFAULT_BRANDING);
  const [companyInfo, setCompanyInfo] = useState<CompanySettings>(DEFAULT_COMPANY_SETTINGS);
  const [companyInfoOpen, setCompanyInfoOpen] = useState(false);
  const [savingCompanyInfo, setSavingCompanyInfo] = useState(false);
  const [banners, setBanners] = useState<BannerAd[]>([]);
  const [savingBanner, setSavingBanner] = useState(false);
  const [commissions, setCommissions] = useState<CommissionRule[]>([]);
  const [loadingCommissions, setLoadingCommissions] = useState(false);
  const [savingCommission, setSavingCommission] = useState(false);

  const [publicGroups, setPublicGroups] = useState<GroupRecord[]>([]);
  const [groupAdminPrices, setGroupAdminPrices] = useState<Record<string, GroupAdminPriceEntry>>({});
  const [groupCompanyPrices, setGroupCompanyPrices] = useState<Record<string, GroupCompanyPriceEntry>>({});
  const [groupTravelerPrices, setGroupTravelerPrices] = useState<Record<string, GroupTravelerPriceEntry>>({});
  const [loadingGroups, setLoadingGroups] = useState(true);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<GroupRecord | null>(null);
  const [savingGroup, setSavingGroup] = useState(false);
  const [deleteGroupTarget, setDeleteGroupTarget] = useState<GroupRecord | null>(null);
  const [deletingGroup, setDeletingGroup] = useState(false);
  const [bulkDeleteTarget, setBulkDeleteTarget] = useState<{ ids: string[]; label: string } | null>(null);
  const [groupImportOpen, setGroupImportOpen] = useState(false);
  const [groupImportSource, setGroupImportSource] = useState<GroupSourceId>('safari');
  const [importingGroups, setImportingGroups] = useState(false);

  const [publicFlights, setPublicFlights] = useState<FlightRecord[]>([]);
  const [flightAdminPrices, setFlightAdminPrices] = useState<Record<string, FlightAdminPriceEntry>>({});
  const [flightCompanyPrices, setFlightCompanyPrices] = useState<Record<string, string>>({});
  const [flightTravelerPrices, setFlightTravelerPrices] = useState<Record<string, string>>({});
  const [loadingFlights, setLoadingFlights] = useState(true);
  const [flightModalOpen, setFlightModalOpen] = useState(false);
  const [flightModalMode, setFlightModalMode] = useState<'single' | 'bulk'>('single');
  const [editingFlight, setEditingFlight] = useState<FlightRecord | null>(null);
  const [flightPrefill, setFlightPrefill] = useState<
    | {
        tripType: FlightTripType;
        fromCode: string;
        toCode: string;
        departDate: string;
        returnDate: string;
      }
    | undefined
  >(undefined);
  const [savingFlight, setSavingFlight] = useState(false);
  const [deleteFlightTarget, setDeleteFlightTarget] = useState<FlightRecord | null>(null);
  const [deletingFlight, setDeletingFlight] = useState(false);

  const [logoLoadFailed, setLogoLoadFailed] = useState(false);

  const [activeCategory, setActiveCategory] = useState<ServiceCategory>('flights');
  const [currencyMode, setCurrencyMode] = useState<CurrencyMode>(() => getStoredCurrency());
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => getStoredTheme());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [visaModalOpen, setVisaModalOpen] = useState(false);
  const [editingVisa, setEditingVisa] = useState<VisaRecord | null>(null);
  const [savingVisa, setSavingVisa] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<VisaRecord | null>(null);
  const [deletingVisa, setDeletingVisa] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('appearance');
  const [savingBranding, setSavingBranding] = useState(false);
  const [importingData, setImportingData] = useState(false);
  const [migratingLegacy, setMigratingLegacy] = useState(false);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const autoCreatedUidRef = useRef<string | null>(null);
  const detailsRef = useRef<HTMLElement>(null);

  const showToast = (message: string, kind: 'success' | 'error' = 'success') => {
    setToast({ message, kind });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Apply personal theme mode (light / dark / system)
  useEffect(() => {
    applyThemeToDocument(themeMode);
    saveStoredTheme(themeMode);

    if (themeMode !== 'system' || typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => applyThemeToDocument('system');
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', handler);
      return () => media.removeEventListener('change', handler);
    }
    media.addListener(handler);
    return () => media.removeListener(handler);
  }, [themeMode]);

  useEffect(() => {
    saveStoredCurrency(currencyMode);
  }, [currencyMode]);

  // Sync brand colors from Firestore settings to CSS variables
  useEffect(() => {
    const root = document.documentElement;
    const primary = HEX_COLOR_REGEX.test(branding.primaryColor)
      ? branding.primaryColor
      : DEFAULT_BRANDING.primaryColor;
    const accent = HEX_COLOR_REGEX.test(branding.accentColor)
      ? branding.accentColor
      : DEFAULT_BRANDING.accentColor;

    root.style.setProperty('--brand-primary', primary);
    root.style.setProperty('--brand-primary-deep', darkenHex(primary, 0.65));
    root.style.setProperty('--brand-accent', accent);
    document.title = `${branding.brandTitle || 'Safir Visa AI'} | ${lang === 'en' ? 'Safir Baghdad' : 'سفير بغداد'}`;
    setLogoLoadFailed(false);
  }, [branding, lang]);

  // Observe Firebase Auth state & resolve admin privilege
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setClientProfile(null);
      setProfileLoaded(false);
      setAdminPrices({});
      setCompanyPrices({});
      setTravelerPrices({});
      setGroupAdminPrices({});
      setGroupCompanyPrices({});
      setGroupTravelerPrices({});
      setClients([]);

      if (!currentUser || !currentUser.emailVerified) {
        setIsAdmin(false);
        setAuthReady(true);
        setProfileLoaded(true);
        return;
      }

      if (currentUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
        setIsAdmin(true);
        setAuthReady(true);
        setProfileLoaded(true);
        return;
      }

      try {
        const adminDoc = await getDoc(doc(db, 'admins', currentUser.uid));
        setIsAdmin(adminDoc.exists());
      } catch {
        setIsAdmin(false);
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  // Subscribe to signed-in client profile (non-admin)
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || isAdmin) {
      if (authReady && isAdmin) setProfileLoaded(true);
      return;
    }

    const userPath = `users/${user.uid}`;
    const unsubscribe = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (!snap.exists()) {
          setClientProfile(null);
          if (user.email && autoCreatedUidRef.current !== user.uid) {
            autoCreatedUidRef.current = user.uid;
            const currentLang = getStoredLanguage();
            const fallbackName = String(
              user.displayName || user.email.split('@')[0] || (currentLang === 'en' ? 'New Client' : 'عميل جديد')
            )
              .trim()
              .slice(0, FIELD_LIMITS.companyName);
            setDoc(doc(db, 'users', user.uid), {
              uid: user.uid,
              email: user.email,
              displayName: String(user.displayName ?? '').slice(0, FIELD_LIMITS.displayName),
              companyName: fallbackName,
              phone: '',
              accountType: 'traveler',
              role: 'traveler',
              commissionNote: '',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
              .then(() => {
                showToast(
                  getStoredLanguage() === 'en'
                    ? 'Signed in automatically — you can now browse traveler prices.'
                    : 'تم تسجيل دخولك تلقائياً — يمكنك الآن تصفح أسعار المسافرين.'
                );
              })
              .catch((err) => {
                autoCreatedUidRef.current = null;
                try {
                  handleFirestoreError(err, OperationType.CREATE, userPath);
                } catch {
                  // Structured error logged
                }
              });
          }
        } else {
          const data = snap.data();
          setClientProfile({
            uid: snap.id,
            email: String(data.email ?? ''),
            displayName: String(data.displayName ?? ''),
            companyName: String(data.companyName ?? ''),
            phone: String(data.phone ?? ''),
            accountType: data.accountType === 'traveler' ? 'traveler' : 'company',
            role:
              data.role === 'company' || data.role === 'traveler' || data.role === 'blocked'
                ? data.role
                : 'pending',
            commissionNote: String(data.commissionNote ?? ''),
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          });
        }
        setProfileLoaded(true);
      },
      (error) => {
        setProfileLoaded(true);
        try {
          handleFirestoreError(error, OperationType.GET, userPath);
        } catch {
          // Structured error logged
        }
      }
    );

    return unsubscribe;
  }, [authReady, user, isAdmin]);

  const effectiveRole: EffectiveRole = useMemo(() => {
    if (!user) return 'guest';
    if (isAdmin) return 'admin';
    if (!clientProfile) return 'pending';
    return clientProfile.role;
  }, [user, isAdmin, clientProfile]);

  const canViewCommissions = effectiveRole === 'admin' || effectiveRole === 'company';

  useEffect(() => {
    if (!canViewCommissions && activeCategory === 'commissions') {
      setActiveCategory('flights');
    }
  }, [canViewCommissions, activeCategory]);

  // Live Firestore listener for public visa catalog (NO pricing fields)
  useEffect(() => {
    const visasPath = 'visas';
    const q = query(collection(db, visasPath), limit(200));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: VisaRecord[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          const hasLegacy =
            typeof data.settlement === 'string' ||
            typeof data.traveler === 'string' ||
            typeof data.companies === 'string';
          return {
            id: docSnap.id,
            name: String(data.name ?? ''),
            country: String(data.country ?? ''),
            settlement: typeof data.settlement === 'string' ? data.settlement : '',
            traveler: typeof data.traveler === 'string' ? data.traveler : '',
            companies: typeof data.companies === 'string' ? data.companies : '',
            hasLegacyInlinePrices: hasLegacy,
            processing: String(data.processing ?? ''),
            validity: String(data.validity ?? ''),
            stay: String(data.stay ?? ''),
            approval: String(data.approval ?? ''),
            requirements: String(data.requirements ?? ''),
            notes: String(data.notes ?? ''),
            updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });

        items.sort((a, b) => {
          const aTime = a.updatedAt?.toMillis?.() ?? 0;
          const bTime = b.updatedAt?.toMillis?.() ?? 0;
          if (bTime !== aTime) return bTime - aTime;
          return a.name.localeCompare(b.name, 'ar');
        });

        setPublicVisas(items);
        setLoadError('');
        setLoadingVisas(false);
      },
      (error) => {
        setLoadingVisas(false);
        setLoadError(extractFriendlyErrorMessage(error, getStoredLanguage()));
        try {
          handleFirestoreError(error, OperationType.LIST, visasPath);
        } catch {
          // Structured error logged
        }
      }
    );

    return unsubscribe;
  }, []);

  // Role-gated live pricing listeners (physically enforced by Firestore security rules)
  useEffect(() => {
    if (!authReady) return;

    if (effectiveRole === 'admin') {
      const unsub = onSnapshot(
        query(collection(db, 'visas_admin_prices'), limit(200)),
        (snap) => {
          const map: Record<string, AdminPriceEntry> = {};
          for (const d of snap.docs) {
            const data = d.data();
            map[d.id] = {
              settlement: String(data.settlement ?? ''),
              traveler: String(data.traveler ?? ''),
              companies: String(data.companies ?? ''),
            };
          }
          setAdminPrices(map);
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, 'visas_admin_prices');
          } catch {
            // Structured error logged
          }
        }
      );
      return unsub;
    }

    if (effectiveRole === 'company') {
      const unsub = onSnapshot(
        query(collection(db, 'visas_company_prices'), limit(200)),
        (snap) => {
          const map: Record<string, string> = {};
          for (const d of snap.docs) {
            map[d.id] = String(d.data().companies ?? '');
          }
          setCompanyPrices(map);
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, 'visas_company_prices');
          } catch {
            // Structured error logged
          }
        }
      );
      return unsub;
    }

    if (effectiveRole === 'traveler') {
      const unsub = onSnapshot(
        query(collection(db, 'visas_traveler_prices'), limit(200)),
        (snap) => {
          const map: Record<string, string> = {};
          for (const d of snap.docs) {
            map[d.id] = String(d.data().traveler ?? '');
          }
          setTravelerPrices(map);
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, 'visas_traveler_prices');
          } catch {
            // Structured error logged
          }
        }
      );
      return unsub;
    }

    return undefined;
  }, [authReady, effectiveRole]);

  // Admin-only live registered clients listener
  useEffect(() => {
    if (!authReady || !isAdmin) return;
    setLoadingClients(true);
    const unsubscribe = onSnapshot(
      query(collection(db, 'users'), limit(200)),
      (snap) => {
        const list: ClientProfile[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            uid: d.id,
            email: String(data.email ?? ''),
            displayName: String(data.displayName ?? ''),
            companyName: String(data.companyName ?? ''),
            phone: String(data.phone ?? ''),
            accountType: data.accountType === 'traveler' ? 'traveler' : 'company',
            role:
              data.role === 'company' || data.role === 'traveler' || data.role === 'blocked'
                ? data.role
                : 'pending',
            commissionNote: String(data.commissionNote ?? ''),
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        list.sort((a, b) => {
          if (a.role === 'pending' && b.role !== 'pending') return -1;
          if (b.role === 'pending' && a.role !== 'pending') return 1;
          const aTime = a.createdAt?.toMillis?.() ?? 0;
          const bTime = b.createdAt?.toMillis?.() ?? 0;
          return bTime - aTime;
        });
        setClients(list);
        setLoadingClients(false);
      },
      (error) => {
        setLoadingClients(false);
        try {
          handleFirestoreError(error, OperationType.LIST, 'users');
        } catch {
          // Structured error logged
        }
      }
    );
    return unsubscribe;
  }, [authReady, isAdmin]);

  // Live Firestore listener for global branding settings (logo + colors)
  useEffect(() => {
    const brandingPath = 'settings/branding';
    const unsubscribe = onSnapshot(
      doc(db, 'settings', 'branding'),
      (snap) => {
        if (!snap.exists()) {
          setBranding(DEFAULT_BRANDING);
          return;
        }
        const data = snap.data();
        const rawSubtitle = String(data.brandSubtitle ?? DEFAULT_BRANDING.brandSubtitle).slice(
          0,
          FIELD_LIMITS.brandSubtitle
        );
        setBranding({
          brandTitle: String(data.brandTitle || DEFAULT_BRANDING.brandTitle).slice(0, FIELD_LIMITS.brandTitle),
          brandSubtitle: normalizeBrandSubtitle(rawSubtitle),
          logoDataUrl:
            typeof data.logoDataUrl === 'string' &&
            data.logoDataUrl.length <= FIELD_LIMITS.logoDataUrl &&
            (data.logoDataUrl === '' || VALID_LOGO_DATA_URL_REGEX.test(data.logoDataUrl))
              ? data.logoDataUrl
              : '',
          primaryColor:
            typeof data.primaryColor === 'string' && HEX_COLOR_REGEX.test(data.primaryColor)
              ? data.primaryColor
              : DEFAULT_BRANDING.primaryColor,
          accentColor:
            typeof data.accentColor === 'string' && HEX_COLOR_REGEX.test(data.accentColor)
              ? data.accentColor
              : DEFAULT_BRANDING.accentColor,
        });
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, brandingPath);
        } catch {
          // Fallback to default branding
        }
      }
    );

    return unsubscribe;
  }, []);

  // Live Firestore listener for company contact info & daily USD/IQD exchange rate
  useEffect(() => {
    const companyPath = 'settings/company';
    const unsubscribe = onSnapshot(
      doc(db, 'settings', 'company'),
      (snap) => {
        if (!snap.exists()) {
          setCompanyInfo(DEFAULT_COMPANY_SETTINGS);
          return;
        }
        const data = snap.data();
        const rawPhones = Array.isArray(data.phones) ? data.phones : [];
        const phones: CompanyPhone[] = rawPhones
          .slice(0, FIELD_LIMITS.maxPhones)
          .filter((p): p is Record<string, unknown> => typeof p === 'object' && p !== null)
          .map((p) => ({
            label: String(p.label ?? '').slice(0, FIELD_LIMITS.phoneLabel),
            number: String(p.number ?? '').slice(0, FIELD_LIMITS.phoneNumber),
          }))
          .filter((p) => p.number.trim().length >= 3);

        const rawRate = typeof data.exchangeRate === 'number' && Number.isFinite(data.exchangeRate)
          ? data.exchangeRate
          : 0;
        const safeRate = rawRate > 0 && rawRate <= FIELD_LIMITS.maxExchangeRate ? rawRate : 0;
        const rawUrl = typeof data.locationUrl === 'string' ? data.locationUrl : '';

        setCompanyInfo({
          locationUrl: isSafeHttpUrl(rawUrl) ? rawUrl : '',
          locationLabel: String(data.locationLabel ?? '').slice(0, FIELD_LIMITS.locationLabel),
          phones,
          exchangeRate: safeRate,
          rateUpdatedDate: String(data.rateUpdatedDate ?? '').slice(0, FIELD_LIMITS.rateUpdatedDate),
        });
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, companyPath);
        } catch {
          // Fallback to default company settings
        }
      }
    );

    return unsubscribe;
  }, []);

  // Live Firestore listener for home screen rotating banners
  useEffect(() => {
    const bannersPath = 'banners';
    const q = query(collection(db, bannersPath), limit(20));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const items: BannerAd[] = snap.docs
          .map((d) => {
            const data = d.data();
            const imageDataUrl =
              typeof data.imageDataUrl === 'string' &&
              data.imageDataUrl.length <= FIELD_LIMITS.bannerImageDataUrl &&
              VALID_LOGO_DATA_URL_REGEX.test(data.imageDataUrl)
                ? data.imageDataUrl
                : '';
            const rawOrder = typeof data.order === 'number' && Number.isFinite(data.order) ? data.order : 0;
            return {
              id: d.id,
              title: String(data.title ?? '').slice(0, FIELD_LIMITS.bannerTitle),
              imageDataUrl,
              linkUrl: typeof data.linkUrl === 'string' ? data.linkUrl.slice(0, FIELD_LIMITS.bannerLinkUrl) : '',
              order: rawOrder,
              active: Boolean(data.active),
              updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
              createdAt: data.createdAt ?? null,
              updatedAt: data.updatedAt ?? null,
            };
          })
          .filter((b) => Boolean(b.imageDataUrl));

        items.sort((a, b) => {
          if (a.order !== b.order) return a.order - b.order;
          const aTime = a.updatedAt?.toMillis?.() ?? 0;
          const bTime = b.updatedAt?.toMillis?.() ?? 0;
          return bTime - aTime;
        });

        setBanners(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, bannersPath);
        } catch {
          // Structured error logged
        }
      }
    );

    return unsubscribe;
  }, []);

  // Strictly role-gated listener for Company/Admin Commissions (denied on Firestore for travelers/guests)
  useEffect(() => {
    if (!authReady || !canViewCommissions) {
      setCommissions([]);
      setLoadingCommissions(false);
      return;
    }

    setLoadingCommissions(true);
    const commissionsPath = 'commissions';
    const q = query(collection(db, commissionsPath), limit(100));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const items: CommissionRule[] = snap.docs.map((d) => {
          const data = d.data();
          const rawCat = String(data.category ?? 'عام');
          const safeCat: CommissionCategory =
            rawCat === 'فيزا' ||
            rawCat === 'طيران' ||
            rawCat === 'فنادق' ||
            rawCat === 'كروبات'
              ? rawCat
              : 'عام';
          return {
            id: d.id,
            title: String(data.title ?? '').slice(0, FIELD_LIMITS.commissionTitle),
            amount: String(data.amount ?? '').slice(0, FIELD_LIMITS.commissionAmount),
            category: safeCat,
            details: String(data.details ?? '').slice(0, FIELD_LIMITS.commissionDetails),
            updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });

        items.sort((a, b) => {
          const aTime = a.updatedAt?.toMillis?.() ?? 0;
          const bTime = b.updatedAt?.toMillis?.() ?? 0;
          if (bTime !== aTime) return bTime - aTime;
          return a.title.localeCompare(b.title, 'ar');
        });

        setCommissions(items);
        setLoadingCommissions(false);
      },
      (error) => {
        setCommissions([]);
        setLoadingCommissions(false);
        try {
          handleFirestoreError(error, OperationType.LIST, commissionsPath);
        } catch {
          // Structured error logged
        }
      }
    );

    return unsubscribe;
  }, [authReady, canViewCommissions]);

  // Live Firestore listener for public group tours catalog (ZERO pricing)
  useEffect(() => {
    const groupsPath = 'groups';
    const q = query(collection(db, groupsPath), limit(1000));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const items: GroupRecord[] = snap.docs.map((d) => {
          const data = d.data();
          const rawLoc = typeof data.hotelLocationUrl === 'string' ? data.hotelLocationUrl : '';
          return {
            id: d.id,
            title: String(data.title ?? '').slice(0, FIELD_LIMITS.groupTitle),
            destination: String(data.destination ?? '').slice(0, FIELD_LIMITS.groupDestination),
            days: String(data.days ?? '').slice(0, FIELD_LIMITS.groupDays),
            hotelName: String(data.hotelName ?? '').slice(0, FIELD_LIMITS.groupHotelName),
            hotelLocationUrl: isSafeHttpUrl(rawLoc) ? rawLoc : '',
            extraTours: String(data.extraTours ?? '').slice(0, FIELD_LIMITS.groupExtraTours),
            notes: String(data.notes ?? '').slice(0, FIELD_LIMITS.groupNotes),
            adminCost: '',
            settlement: '',
            selling: '',
            single: '',
            traveler: '',
            travelerSingle: '',
            updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        items.sort((a, b) => {
          const aTime = a.updatedAt?.toMillis?.() ?? 0;
          const bTime = b.updatedAt?.toMillis?.() ?? 0;
          if (bTime !== aTime) return bTime - aTime;
          return a.title.localeCompare(b.title, 'ar');
        });
        setPublicGroups(items);
        setLoadingGroups(false);
      },
      (error) => {
        setLoadingGroups(false);
        try {
          handleFirestoreError(error, OperationType.LIST, groupsPath);
        } catch {
          // Structured error logged
        }
      }
    );
    return unsubscribe;
  }, []);

  // Role-gated live pricing listeners for Group Tours
  useEffect(() => {
    if (!authReady) return;

    if (effectiveRole === 'admin') {
      const unsub = onSnapshot(
        query(collection(db, 'groups_admin_prices'), limit(1000)),
        (snap) => {
          const map: Record<string, GroupAdminPriceEntry> = {};
          for (const d of snap.docs) {
            const data = d.data();
            map[d.id] = {
              adminCost: String(data.adminCost ?? ''),
              settlement: String(data.settlement ?? ''),
              selling: String(data.selling ?? ''),
              single: String(data.single ?? ''),
              traveler: String(data.traveler ?? ''),
              travelerSingle: String(data.travelerSingle ?? ''),
            };
          }
          setGroupAdminPrices(map);
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, 'groups_admin_prices');
          } catch {
            // Structured error logged
          }
        }
      );
      return unsub;
    }

    if (effectiveRole === 'company') {
      const unsub = onSnapshot(
        query(collection(db, 'groups_company_prices'), limit(1000)),
        (snap) => {
          const map: Record<string, GroupCompanyPriceEntry> = {};
          for (const d of snap.docs) {
            const data = d.data();
            map[d.id] = {
              settlement: String(data.settlement ?? ''),
              selling: String(data.selling ?? ''),
              single: String(data.single ?? ''),
            };
          }
          setGroupCompanyPrices(map);
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, 'groups_company_prices');
          } catch {
            // Structured error logged
          }
        }
      );
      return unsub;
    }

    if (effectiveRole === 'traveler') {
      const unsub = onSnapshot(
        query(collection(db, 'groups_traveler_prices'), limit(1000)),
        (snap) => {
          const map: Record<string, GroupTravelerPriceEntry> = {};
          for (const d of snap.docs) {
            const data = d.data();
            map[d.id] = {
              traveler: String(data.traveler ?? ''),
              single: String(data.single ?? ''),
            };
          }
          setGroupTravelerPrices(map);
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, 'groups_traveler_prices');
          } catch {
            // Structured error logged
          }
        }
      );
      return unsub;
    }

    return undefined;
  }, [authReady, effectiveRole]);

  // Merge public group tour info with role-authorized pricing ONLY
  const groups: GroupRecord[] = useMemo(() => {
    return publicGroups.map((g) => {
      if (effectiveRole === 'admin') {
        const ap = groupAdminPrices[g.id];
        return {
          ...g,
          adminCost: ap?.adminCost ?? '',
          settlement: ap?.settlement ?? '',
          selling: ap?.selling ?? '',
          single: ap?.single ?? '',
          traveler: ap?.traveler ?? '',
          travelerSingle: ap?.travelerSingle ?? '',
        };
      }
      if (effectiveRole === 'company') {
        const cp = groupCompanyPrices[g.id];
        return {
          ...g,
          adminCost: '',
          traveler: '',
          travelerSingle: '',
          settlement: cp?.settlement ?? '',
          selling: cp?.selling ?? '',
          single: cp?.single ?? '',
        };
      }
      if (effectiveRole === 'traveler') {
        const tp = groupTravelerPrices[g.id];
        return {
          ...g,
          adminCost: '',
          settlement: '',
          selling: '',
          single: '',
          traveler: tp?.traveler ?? '',
          travelerSingle: tp?.single ?? '',
        };
      }
      return g;
    });
  }, [publicGroups, groupAdminPrices, groupCompanyPrices, groupTravelerPrices, effectiveRole]);

  // Live Firestore listener for public Flight Schedules (ZERO pricing fields)
  useEffect(() => {
    const flightsPath = 'flights';
    const q = query(collection(db, flightsPath), limit(300));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: FlightRecord[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            tripType: data.tripType === 'roundtrip' ? 'roundtrip' : 'oneway',
            fromCode: String(data.fromCode ?? '').toUpperCase(),
            toCode: String(data.toCode ?? '').toUpperCase(),
            airline: String(data.airline ?? ''),
            flightNumber: String(data.flightNumber ?? ''),
            departDate: String(data.departDate ?? ''),
            departTime: String(data.departTime ?? ''),
            arrivalTime: String(data.arrivalTime ?? ''),
            returnDate: String(data.returnDate ?? ''),
            returnTime: String(data.returnTime ?? ''),
            stops: String(data.stops ?? ''),
            baggage: String(data.baggage ?? ''),
            cabinClass: String(data.cabinClass ?? ''),
            seatsLeft: String(data.seatsLeft ?? ''),
            notes: String(data.notes ?? ''),
            adminCost: '',
            companyPrice: '',
            travelerPrice: '',
            updatedBy: data.updatedBy ? String(data.updatedBy) : undefined,
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        setPublicFlights(items);
        setLoadingFlights(false);
      },
      (error) => {
        setLoadingFlights(false);
        try {
          handleFirestoreError(error, OperationType.LIST, flightsPath);
        } catch {
          // Structured error logged
        }
      }
    );
    return unsubscribe;
  }, []);

  // Role-gated live pricing listeners for Flights
  useEffect(() => {
    if (!authReady) return;

    if (effectiveRole === 'admin') {
      const unsub = onSnapshot(
        query(collection(db, 'flights_admin_prices'), limit(300)),
        (snap) => {
          const map: Record<string, FlightAdminPriceEntry> = {};
          for (const d of snap.docs) {
            const data = d.data();
            map[d.id] = {
              adminCost: String(data.adminCost ?? ''),
              companyPrice: String(data.companyPrice ?? ''),
              travelerPrice: String(data.travelerPrice ?? ''),
            };
          }
          setFlightAdminPrices(map);
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, 'flights_admin_prices');
          } catch {
            // Structured error logged
          }
        }
      );
      return unsub;
    }

    if (effectiveRole === 'company') {
      const unsub = onSnapshot(
        query(collection(db, 'flights_company_prices'), limit(300)),
        (snap) => {
          const map: Record<string, string> = {};
          for (const d of snap.docs) {
            map[d.id] = String(d.data().companyPrice ?? '');
          }
          setFlightCompanyPrices(map);
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, 'flights_company_prices');
          } catch {
            // Structured error logged
          }
        }
      );
      return unsub;
    }

    if (effectiveRole === 'traveler') {
      const unsub = onSnapshot(
        query(collection(db, 'flights_traveler_prices'), limit(300)),
        (snap) => {
          const map: Record<string, string> = {};
          for (const d of snap.docs) {
            map[d.id] = String(d.data().travelerPrice ?? '');
          }
          setFlightTravelerPrices(map);
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, 'flights_traveler_prices');
          } catch {
            // Structured error logged
          }
        }
      );
      return unsub;
    }

    return undefined;
  }, [authReady, effectiveRole]);

  // Merge public flights with role-authorized pricing ONLY
  const flights: FlightRecord[] = useMemo(() => {
    return publicFlights.map((f) => {
      if (effectiveRole === 'admin') {
        const ap = flightAdminPrices[f.id];
        return {
          ...f,
          adminCost: ap?.adminCost ?? '',
          companyPrice: ap?.companyPrice ?? '',
          travelerPrice: ap?.travelerPrice ?? '',
        };
      }
      if (effectiveRole === 'company') {
        return {
          ...f,
          adminCost: '',
          travelerPrice: '',
          companyPrice: flightCompanyPrices[f.id] ?? '',
        };
      }
      if (effectiveRole === 'traveler') {
        return {
          ...f,
          adminCost: '',
          companyPrice: '',
          travelerPrice: flightTravelerPrices[f.id] ?? '',
        };
      }
      return f;
    });
  }, [publicFlights, flightAdminPrices, flightCompanyPrices, flightTravelerPrices, effectiveRole]);

  // Merge public visa info with role-authorized pricing ONLY
  const visas: VisaRecord[] = useMemo(() => {
    return publicVisas.map((v) => {
      if (effectiveRole === 'admin') {
        const ap = adminPrices[v.id];
        return {
          ...v,
          settlement: ap ? ap.settlement : v.settlement,
          companies: ap ? ap.companies : v.companies,
          traveler: ap ? ap.traveler : v.traveler,
        };
      }
      if (effectiveRole === 'company') {
        return {
          ...v,
          settlement: '',
          traveler: '',
          companies: companyPrices[v.id] ?? '',
        };
      }
      if (effectiveRole === 'traveler') {
        return {
          ...v,
          settlement: '',
          companies: '',
          traveler: travelerPrices[v.id] ?? '',
        };
      }
      // guest / pending / blocked -> strictly zero prices
      return {
        ...v,
        settlement: '',
        companies: '',
        traveler: '',
      };
    });
  }, [publicVisas, adminPrices, companyPrices, travelerPrices, effectiveRole]);

  const legacyPriceCount = useMemo(
    () => (isAdmin ? publicVisas.filter((v) => v.hasLegacyInlinePrices).length : 0),
    [publicVisas, isAdmin]
  );

  const pendingClientsCount = useMemo(
    () => clients.filter((c) => c.role === 'pending').length,
    [clients]
  );

  const filteredVisas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return visas;
    return visas.filter((v) =>
      [v.name, v.country, v.requirements, v.notes].join(' ').toLowerCase().includes(q)
    );
  }, [visas, searchQuery]);

  const selectedVisa = useMemo(() => {
    if (selectedId) {
      const match = visas.find((v) => v.id === selectedId);
      if (match) return match;
    }
    return filteredVisas[0] ?? null;
  }, [visas, filteredVisas, selectedId]);

  const handleSignIn = async () => {
    try {
      const cred = await signInAdminWithGoogle();
      const email = cred.user.email?.toLowerCase() ?? '';
      if (email === ADMIN_EMAIL.toLowerCase()) {
        showToast(t('أهلاً بك! تم تسجيل دخول الإدارة بنجاح.', 'Welcome! Admin sign-in successful.'));
      } else {
        showToast(t('تم تسجيل الدخول بنجاح.', 'Signed in successfully.'));
      }
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutAdmin();
      showToast(t('تم تسجيل الخروج بنجاح.', 'Signed out successfully.'));
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
    }
  };

  const handleSubmitClientProfile = async (payload: {
    companyName: string;
    phone: string;
  }) => {
    const current = auth.currentUser;
    if (!current || !current.emailVerified || !current.email) {
      showToast(
        t('يرجى تسجيل الدخول بحساب Google موثّق أولاً.', 'Please sign in with a verified Google account first.'),
        'error'
      );
      return;
    }

    setSavingProfile(true);
    const docRef = doc(db, 'users', current.uid);
    try {
      if (clientProfile) {
        await updateDoc(docRef, {
          companyName: payload.companyName,
          phone: payload.phone,
          updatedAt: serverTimestamp(),
        });
        showToast(t('تم حفظ بياناتك بنجاح.', 'Your details were saved.'));
      } else {
        await setDoc(docRef, {
          uid: current.uid,
          email: current.email,
          displayName: String(current.displayName ?? '').slice(0, FIELD_LIMITS.displayName),
          companyName: payload.companyName,
          phone: payload.phone,
          accountType: 'traveler',
          role: 'traveler',
          commissionNote: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast(
          t(
            'تم تفعيل حسابك تلقائياً كمسافر. يمكنك تصفح الأسعار الآن.',
            'Your account is active as a Traveler. You can browse prices now.'
          )
        );
      }
      setEditingProfileModal(false);
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
      try {
        handleFirestoreError(
          error,
          clientProfile ? OperationType.UPDATE : OperationType.CREATE,
          `users/${current.uid}`
        );
      } catch {
        // Logged via handleFirestoreError
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdateClient = async (uid: string, role: ClientRole, commissionNote: string) => {
    if (!isAdmin) return;
    setUpdatingClientUid(uid);
    try {
      await updateDoc(doc(db, 'users', uid), {
        role,
        commissionNote: commissionNote.slice(0, FIELD_LIMITS.commissionNote),
        updatedAt: serverTimestamp(),
      });
      const roleMsg =
        role === 'company'
          ? t(
              'تم اعتماد الحساب كشركة — يرى الآن أسعار الشركات وقسم العمولات.',
              'Account upgraded to Company — now sees partner prices and Commissions.'
            )
          : role === 'traveler'
          ? t(
              'تم تحويل الحساب إلى مسافر — يرى أسعار المسافرين فقط بدون العمولات.',
              'Account set to Traveler — sees traveler prices only, no Commissions.'
            )
          : role === 'blocked'
          ? t(
              'تم حظر الحساب وإخفاء جميع الأسعار والعمولات عنه.',
              'Account blocked — all prices and commissions hidden.'
            )
          : t('تم تحديث حالة الحساب.', 'Account status updated.');
      showToast(roleMsg);
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
      try {
        handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
      } catch {
        // Logged
      }
    } finally {
      setUpdatingClientUid(null);
    }
  };

  const handleDeleteClient = async (uid: string) => {
    if (!isAdmin) return;
    setUpdatingClientUid(uid);
    try {
      await deleteDoc(doc(db, 'users', uid));
      showToast(t('تم حذف سجل العميل.', 'Client record deleted.'));
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
      try {
        handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
      } catch {
        // Logged
      }
    } finally {
      setUpdatingClientUid(null);
    }
  };

  const openAddVisa = () => {
    if (!isAdmin) return;
    setEditingVisa(null);
    setVisaModalOpen(true);
  };

  const openEditVisa = (visa: VisaRecord) => {
    if (!isAdmin) return;
    setEditingVisa(visa);
    setVisaModalOpen(true);
  };

  const handleSaveVisa = async (fields: VisaFields) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !isAdmin) {
      showToast(t('صلاحية الإدارة مطلوبة لحفظ التعديلات.', 'Admin permission is required to save changes.'), 'error');
      return;
    }

    setSavingVisa(true);
    const visaId = editingVisa ? editingVisa.id : `v_${Date.now()}`;
    const { publicData, adminPrice, companyPrice, travelerPrice } = splitVisaPayload(fields);

    try {
      const batch = writeBatch(db);
      const publicRef = doc(db, 'visas', visaId);

      if (editingVisa) {
        batch.update(publicRef, {
          ...publicData,
          settlement: deleteField(),
          traveler: deleteField(),
          companies: deleteField(),
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(publicRef, {
          ...publicData,
          updatedBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'visas_admin_prices', visaId), {
        ...adminPrice,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'visas_company_prices', visaId), {
        ...companyPrice,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'visas_traveler_prices', visaId), {
        ...travelerPrice,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      showToast(
        editingVisa
          ? t('تم تحديث الفيزا وفصل وحماية الأسعار للجميع.', 'Visa updated and prices separated securely.')
          : t('تمت إضافة الفيزا وتوزيع الأسعار حسب الصلاحيات.', 'Visa added and prices separated by role.')
      );
      setSelectedId(visaId);
      setVisaModalOpen(false);
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
      try {
        handleFirestoreError(
          error,
          editingVisa ? OperationType.UPDATE : OperationType.CREATE,
          `visas/${visaId}`
        );
      } catch {
        // Logged
      }
    } finally {
      setSavingVisa(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !isAdmin) return;
    setDeletingVisa(true);
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'visas', deleteTarget.id));
      batch.delete(doc(db, 'visas_admin_prices', deleteTarget.id));
      batch.delete(doc(db, 'visas_company_prices', deleteTarget.id));
      batch.delete(doc(db, 'visas_traveler_prices', deleteTarget.id));
      await batch.commit();

      if (selectedId === deleteTarget.id) setSelectedId(null);
      setDeleteTarget(null);
      showToast(t('تم حذف سجل الفيزا بالكامل.', 'Visa record deleted.'));
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
      try {
        handleFirestoreError(error, OperationType.DELETE, `visas/${deleteTarget.id}`);
      } catch {
        // Logged
      }
    } finally {
      setDeletingVisa(false);
    }
  };

  const handleMigrateLegacyPrices = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid || !isAdmin) return;
    const targets = publicVisas.filter((v) => v.hasLegacyInlinePrices);
    if (!targets.length) return;

    setMigratingLegacy(true);
    try {
      const batch = writeBatch(db);
      for (const item of targets.slice(0, 100)) {
        const merged = adminPrices[item.id];
        const fields = sanitizeVisaFields({
          name: item.name,
          country: item.country,
          settlement: merged ? merged.settlement : item.settlement,
          companies: merged ? merged.companies : item.companies,
          traveler: merged ? merged.traveler : item.traveler,
          processing: item.processing,
          validity: item.validity,
          stay: item.stay,
          approval: item.approval,
          requirements: item.requirements,
          notes: item.notes,
        });
        const { publicData, adminPrice, companyPrice, travelerPrice } = splitVisaPayload(fields);

        batch.update(doc(db, 'visas', item.id), {
          ...publicData,
          settlement: deleteField(),
          traveler: deleteField(),
          companies: deleteField(),
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'visas_admin_prices', item.id), {
          ...adminPrice,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'visas_company_prices', item.id), {
          ...companyPrice,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'visas_traveler_prices', item.id), {
          ...travelerPrice,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      showToast(
        t(
          `تم فصل وحماية أسعار ${targets.length} سجل بنجاح!`,
          `Separated and protected prices for ${targets.length} record(s)!`
        )
      );
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
      try {
        handleFirestoreError(error, OperationType.WRITE, 'visas');
      } catch {
        // Logged
      }
    } finally {
      setMigratingLegacy(false);
    }
  };

  const handleAddSampleVisa = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid || !isAdmin) return;
    const sampleId = 'sample_uae_visa';
    const { publicData, adminPrice, companyPrice, travelerPrice } = splitVisaPayload(SAMPLE_VISA_SEED);
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'visas', sampleId), {
        ...publicData,
        updatedBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'visas_admin_prices', sampleId), {
        ...adminPrice,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'visas_company_prices', sampleId), {
        ...companyPrice,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'visas_traveler_prices', sampleId), {
        ...travelerPrice,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setSelectedId(sampleId);
      showToast(t('تمت إضافة سجل تجريبي محمي بنجاح.', 'Sample protected visa record added.'));
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
      try {
        handleFirestoreError(error, OperationType.CREATE, `visas/${sampleId}`);
      } catch {
        // Logged
      }
    }
  };

  const handleSaveBranding = async (next: BrandingSettings) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !isAdmin) {
      showToast(
        t('سجّل دخول الإدارة أولاً لتغيير الهوية واللوغو.', 'Sign in as Admin first to change branding and logo.'),
        'error'
      );
      return;
    }

    const sanitized: BrandingSettings = {
      brandTitle: next.brandTitle.trim().slice(0, FIELD_LIMITS.brandTitle) || DEFAULT_BRANDING.brandTitle,
      brandSubtitle: next.brandSubtitle.trim().slice(0, FIELD_LIMITS.brandSubtitle),
      logoDataUrl:
        next.logoDataUrl &&
        VALID_LOGO_DATA_URL_REGEX.test(next.logoDataUrl) &&
        next.logoDataUrl.length <= FIELD_LIMITS.logoDataUrl
          ? next.logoDataUrl
          : '',
      primaryColor: HEX_COLOR_REGEX.test(next.primaryColor) ? next.primaryColor : DEFAULT_BRANDING.primaryColor,
      accentColor: HEX_COLOR_REGEX.test(next.accentColor) ? next.accentColor : DEFAULT_BRANDING.accentColor,
    };

    setSavingBranding(true);
    try {
      await setDoc(doc(db, 'settings', 'branding'), {
        ...sanitized,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
      showToast(t('تم حفظ الشعار والألوان ومزامنتها لجميع المستخدمين.', 'Logo and colors saved and synced for everyone.'));
      setSettingsOpen(false);
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
      try {
        handleFirestoreError(error, OperationType.WRITE, 'settings/branding');
      } catch {
        // Logged
      }
    } finally {
      setSavingBranding(false);
    }
  };

  const handleSaveCompanyInfo = async (next: CompanySettings) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !isAdmin) {
      showToast(
        t('سجّل دخول الإدارة أولاً لتحديث معلومات الشركة وسعر الدولار.', 'Sign in as Admin first to update company info and USD rate.'),
        'error'
      );
      return;
    }

    const safeUrl = isSafeHttpUrl(next.locationUrl) ? next.locationUrl.trim() : '';
    const safePhones: CompanyPhone[] = next.phones
      .slice(0, FIELD_LIMITS.maxPhones)
      .map((p) => ({
        label: p.label.trim().slice(0, FIELD_LIMITS.phoneLabel),
        number: p.number.trim().slice(0, FIELD_LIMITS.phoneNumber),
      }))
      .filter((p) => p.number.length >= 3);

    const safeRate =
      Number.isFinite(next.exchangeRate) &&
      next.exchangeRate > 0 &&
      next.exchangeRate <= FIELD_LIMITS.maxExchangeRate
        ? Number(next.exchangeRate.toFixed(4))
        : 0;

    setSavingCompanyInfo(true);
    try {
      await setDoc(doc(db, 'settings', 'company'), {
        locationUrl: safeUrl,
        locationLabel: next.locationLabel.trim().slice(0, FIELD_LIMITS.locationLabel),
        phones: safePhones,
        exchangeRate: safeRate,
        rateUpdatedDate: next.rateUpdatedDate.trim().slice(0, FIELD_LIMITS.rateUpdatedDate),
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
      showToast(
        t('تم حفظ معلومات الشركة وسعر الدولار ومزامنتها للجميع.', 'Company info and USD rate saved and synced for everyone.')
      );
      setSettingsOpen(false);
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
      try {
        handleFirestoreError(error, OperationType.WRITE, 'settings/company');
      } catch {
        // Logged
      }
    } finally {
      setSavingCompanyInfo(false);
    }
  };

  const handleSaveBanner = async (draft: BannerDraftInput, editingId?: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !isAdmin) {
      showToast(t('صلاحية الإدارة مطلوبة لإدارة صور الإعلانات.', 'Admin permission is required to manage banners.'), 'error');
      return;
    }

    const bannerId = editingId ?? `b_${Date.now()}`;
    const existingBanner = editingId ? banners.find((b) => b.id === editingId) : undefined;
    const nextOrder = existingBanner
      ? existingBanner.order
      : banners.length > 0
      ? Math.min(1000, Math.max(...banners.map((b) => b.order)) + 1)
      : 0;

    setSavingBanner(true);
    try {
      const ref = doc(db, 'banners', bannerId);
      if (editingId && existingBanner) {
        await updateDoc(ref, {
          title: draft.title.trim().slice(0, FIELD_LIMITS.bannerTitle),
          imageDataUrl: draft.imageDataUrl,
          linkUrl: draft.linkUrl.trim().slice(0, FIELD_LIMITS.bannerLinkUrl),
          order: nextOrder,
          active: draft.active,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
        showToast(t('تم تحديث الإعلان بنجاح.', 'Banner updated.'));
      } else {
        await setDoc(ref, {
          title: draft.title.trim().slice(0, FIELD_LIMITS.bannerTitle),
          imageDataUrl: draft.imageDataUrl,
          linkUrl: draft.linkUrl.trim().slice(0, FIELD_LIMITS.bannerLinkUrl),
          order: nextOrder,
          active: draft.active,
          updatedBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast(t('تمت إضافة الإعلان للواجهة الرئيسية.', 'Banner added to home screen.'));
      }
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
      try {
        handleFirestoreError(
          error,
          editingId ? OperationType.UPDATE : OperationType.CREATE,
          `banners/${bannerId}`
        );
      } catch {
        // Logged
      }
    } finally {
      setSavingBanner(false);
    }
  };

  const handleToggleBannerActive = async (banner: BannerAd) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !isAdmin) return;
    setSavingBanner(true);
    try {
      await updateDoc(doc(db, 'banners', banner.id), {
        active: !banner.active,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
      showToast(
        !banner.active
          ? t('تم إظهار الإعلان في الواجهة.', 'Banner is now visible.')
          : t('تم إخفاء الإعلان مؤقتاً.', 'Banner hidden.')
      );
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
      try {
        handleFirestoreError(error, OperationType.UPDATE, `banners/${banner.id}`);
      } catch {
        // Logged
      }
    } finally {
      setSavingBanner(false);
    }
  };

  const handleMoveBanner = async (bannerId: string, direction: 'up' | 'down') => {
    const uid = auth.currentUser?.uid;
    if (!uid || !isAdmin) return;
    const idx = banners.findIndex((b) => b.id === bannerId);
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (idx < 0 || targetIdx < 0 || targetIdx >= banners.length) return;

    const reordered = [...banners];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(targetIdx, 0, moved);

    setSavingBanner(true);
    try {
      const batch = writeBatch(db);
      reordered.forEach((b, orderVal) => {
        batch.update(doc(db, 'banners', b.id), {
          order: orderVal,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      showToast(t('تم تحديث ترتيب الإعلانات.', 'Banner order updated.'));
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
      try {
        handleFirestoreError(error, OperationType.UPDATE, 'banners');
      } catch {
        // Logged
      }
    } finally {
      setSavingBanner(false);
    }
  };

  const handleDeleteBanner = async (bannerId: string) => {
    if (!isAdmin) return;
    setSavingBanner(true);
    try {
      await deleteDoc(doc(db, 'banners', bannerId));
      showToast(t('تم حذف الإعلان.', 'Banner deleted.'));
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
      try {
        handleFirestoreError(error, OperationType.DELETE, `banners/${bannerId}`);
      } catch {
        // Logged
      }
    } finally {
      setSavingBanner(false);
    }
  };

  const handleSaveCommission = async (draft: CommissionDraftInput, editingId?: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !isAdmin) {
      showToast(
        t('صلاحية الإدارة مطلوبة لإضافة أو تعديل العمولات.', 'Admin permission is required to manage commissions.'),
        'error'
      );
      return;
    }

    const commId = editingId ?? `c_${Date.now()}`;
    setSavingCommission(true);
    try {
      const payload = {
        title: draft.title.trim().slice(0, FIELD_LIMITS.commissionTitle),
        amount: draft.amount.trim().slice(0, FIELD_LIMITS.commissionAmount),
        category: draft.category,
        details: draft.details.trim().slice(0, FIELD_LIMITS.commissionDetails),
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      };
      if (editingId) {
        await updateDoc(doc(db, 'commissions', commId), payload);
        showToast(t('تم تحديث العمولة بنجاح.', 'Commission updated.'));
      } else {
        await setDoc(doc(db, 'commissions', commId), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        showToast(t('تمت إضافة العمولة للشركات المعتمدة.', 'Commission added for approved companies.'));
      }
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
      try {
        handleFirestoreError(
          error,
          editingId ? OperationType.UPDATE : OperationType.CREATE,
          `commissions/${commId}`
        );
      } catch {
        // Logged
      }
    } finally {
      setSavingCommission(false);
    }
  };

  const handleDeleteCommission = async (id: string) => {
    if (!isAdmin) return;
    setSavingCommission(true);
    try {
      await deleteDoc(doc(db, 'commissions', id));
      showToast(t('تم حذف العمولة.', 'Commission deleted.'));
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
      try {
        handleFirestoreError(error, OperationType.DELETE, `commissions/${id}`);
      } catch {
        // Logged
      }
    } finally {
      setSavingCommission(false);
    }
  };

  const handleSaveGroup = async (fields: GroupFields) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !isAdmin) {
      showToast(
        t('صلاحية الإدارة مطلوبة لإضافة أو تعديل الكروبات.', 'Admin permission is required to manage group tours.'),
        'error'
      );
      return;
    }

    const groupId = editingGroup ? editingGroup.id : `g_${Date.now()}`;
    const { publicData, adminPrice, companyPrice, travelerPrice } = splitGroupPayload(fields);
    setSavingGroup(true);

    try {
      const batch = writeBatch(db);
      const publicRef = doc(db, 'groups', groupId);
      if (editingGroup) {
        batch.update(publicRef, {
          ...publicData,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(publicRef, {
          ...publicData,
          updatedBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'groups_admin_prices', groupId), {
        ...adminPrice,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'groups_company_prices', groupId), {
        ...companyPrice,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'groups_traveler_prices', groupId), {
        ...travelerPrice,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      showToast(
        editingGroup
          ? t('تم تحديث بيانات الكروب بنجاح.', 'Group tour updated.')
          : t('تمت إضافة الكروب السياحي بنجاح.', 'Group tour added.')
      );
      setGroupModalOpen(false);
      setEditingGroup(null);
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
      try {
        handleFirestoreError(
          error,
          editingGroup ? OperationType.UPDATE : OperationType.CREATE,
          `groups/${groupId}`
        );
      } catch {
        // Logged
      }
    } finally {
      setSavingGroup(false);
    }
  };

  const handleConfirmDeleteGroup = async () => {
    if (!deleteGroupTarget || !isAdmin) return;
    setDeletingGroup(true);
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'groups', deleteGroupTarget.id));
      batch.delete(doc(db, 'groups_admin_prices', deleteGroupTarget.id));
      batch.delete(doc(db, 'groups_company_prices', deleteGroupTarget.id));
      batch.delete(doc(db, 'groups_traveler_prices', deleteGroupTarget.id));
      await batch.commit();
      setDeleteGroupTarget(null);
      showToast(t('تم حذف الكروب بالكامل.', 'Group tour deleted.'));
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
      try {
        handleFirestoreError(error, OperationType.DELETE, `groups/${deleteGroupTarget.id}`);
      } catch {
        // Logged
      }
    } finally {
      setDeletingGroup(false);
    }
  };

  const handleConfirmBulkDeleteGroups = async () => {
    if (!bulkDeleteTarget || !isAdmin || bulkDeleteTarget.ids.length === 0) return;
    setDeletingGroup(true);
    try {
      const ids = bulkDeleteTarget.ids;
      const chunkSize = 80; // 80 * 4 = 320 deletes per batch (safely under 500)
      for (let i = 0; i < ids.length; i += chunkSize) {
        const chunk = ids.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        for (const id of chunk) {
          batch.delete(doc(db, 'groups', id));
          batch.delete(doc(db, 'groups_admin_prices', id));
          batch.delete(doc(db, 'groups_company_prices', id));
          batch.delete(doc(db, 'groups_traveler_prices', id));
        }
        await batch.commit();
      }
      setBulkDeleteTarget(null);
      showToast(
        t(
          `تم حذف ${ids.length} صف بنجاح وتنظيف قائمة الكروبات.`,
          `Deleted ${ids.length} non-group rows successfully.`
        )
      );
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
      try {
        handleFirestoreError(error, OperationType.DELETE, 'groups');
      } catch {
        // Logged
      }
    } finally {
      setDeletingGroup(false);
    }
  };

  const handleImportGroups = async (items: SeededGroupItem[]) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !isAdmin || items.length === 0) return;
    setImportingGroups(true);
    try {
      const existingIds = new Set(publicGroups.map((g) => g.id));
      const allItems = items.slice(0, 500);
      const chunkSize = 60;
      for (let i = 0; i < allItems.length; i += chunkSize) {
        const chunk = allItems.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        for (const item of chunk) {
          const { id, ...fields } = item;
          const { publicData, adminPrice, companyPrice, travelerPrice } = splitGroupPayload(fields);
          const publicRef = doc(db, 'groups', id);
          if (existingIds.has(id)) {
            batch.update(publicRef, {
              ...publicData,
              updatedBy: uid,
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.set(publicRef, {
              ...publicData,
              updatedBy: uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          batch.set(doc(db, 'groups_admin_prices', id), {
            ...adminPrice,
            updatedBy: uid,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'groups_company_prices', id), {
            ...companyPrice,
            updatedBy: uid,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'groups_traveler_prices', id), {
            ...travelerPrice,
            updatedBy: uid,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
      setGroupImportOpen(false);
      showToast(
        t(
          `تم استيراد ${allItems.length} كروب بنجاح في قسم الكروبات.`,
          `Imported ${allItems.length} tour groups successfully.`
        )
      );
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
      try {
        handleFirestoreError(error, OperationType.WRITE, 'groups');
      } catch {
        // Logged
      }
    } finally {
      setImportingGroups(false);
    }
  };

  const handleSaveFlight = async (fields: FlightFields) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !isAdmin) {
      showToast(
        t('صلاحية الإدارة مطلوبة لإضافة أو تعديل الرحلات.', 'Admin permission is required to manage flights.'),
        'error'
      );
      return;
    }

    const flightId = editingFlight ? editingFlight.id : `f_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const publicData = {
      tripType: fields.tripType,
      fromCode: fields.fromCode.trim().toUpperCase().slice(0, 3),
      toCode: fields.toCode.trim().toUpperCase().slice(0, 3),
      airline: fields.airline.trim().slice(0, 100),
      flightNumber: fields.flightNumber.trim().slice(0, 40),
      departDate: fields.departDate.trim().slice(0, 20),
      departTime: fields.departTime.trim().slice(0, 20),
      arrivalTime: fields.arrivalTime.trim().slice(0, 20),
      returnDate: fields.tripType === 'roundtrip' ? fields.returnDate.trim().slice(0, 20) : '',
      returnTime: fields.tripType === 'roundtrip' ? fields.returnTime.trim().slice(0, 20) : '',
      stops: fields.stops.trim().slice(0, 60),
      baggage: fields.baggage.trim().slice(0, 60),
      cabinClass: fields.cabinClass.trim().slice(0, 60),
      seatsLeft: fields.seatsLeft.trim().slice(0, 40),
      notes: fields.notes.trim().slice(0, 1000),
    };

    setSavingFlight(true);
    try {
      const batch = writeBatch(db);
      const publicRef = doc(db, 'flights', flightId);
      if (editingFlight) {
        batch.update(publicRef, {
          ...publicData,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(publicRef, {
          ...publicData,
          updatedBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'flights_admin_prices', flightId), {
        adminCost: fields.adminCost.trim().slice(0, 80),
        companyPrice: fields.companyPrice.trim().slice(0, 80),
        travelerPrice: fields.travelerPrice.trim().slice(0, 80),
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'flights_company_prices', flightId), {
        companyPrice: fields.companyPrice.trim().slice(0, 80),
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'flights_traveler_prices', flightId), {
        travelerPrice: fields.travelerPrice.trim().slice(0, 80),
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      showToast(
        editingFlight
          ? t('تم تحديث بيانات الرحلة بنجاح.', 'Flight updated.')
          : t('تمت إضافة الرحلة وظهرت في البحث مباشرة.', 'Flight added and live in search.')
      );
      setFlightModalOpen(false);
      setEditingFlight(null);
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
      try {
        handleFirestoreError(
          error,
          editingFlight ? OperationType.UPDATE : OperationType.CREATE,
          `flights/${flightId}`
        );
      } catch {
        // Logged
      }
    } finally {
      setSavingFlight(false);
    }
  };

  const handleSaveBulkFlights = async (items: FlightFields[]) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !isAdmin || items.length === 0) return;
    setSavingFlight(true);
    try {
      const batch = writeBatch(db);
      const baseTs = Date.now();
      items.slice(0, 80).forEach((fields, idx) => {
        const flightId = `f_${baseTs}_${idx}`;
        batch.set(doc(db, 'flights', flightId), {
          tripType: fields.tripType,
          fromCode: fields.fromCode.trim().toUpperCase().slice(0, 3),
          toCode: fields.toCode.trim().toUpperCase().slice(0, 3),
          airline: fields.airline.trim().slice(0, 100),
          flightNumber: fields.flightNumber.trim().slice(0, 40),
          departDate: fields.departDate.trim().slice(0, 20),
          departTime: fields.departTime.trim().slice(0, 20),
          arrivalTime: fields.arrivalTime.trim().slice(0, 20),
          returnDate: fields.tripType === 'roundtrip' ? fields.returnDate.trim().slice(0, 20) : '',
          returnTime: fields.tripType === 'roundtrip' ? fields.returnTime.trim().slice(0, 20) : '',
          stops: fields.stops.trim().slice(0, 60),
          baggage: fields.baggage.trim().slice(0, 60),
          cabinClass: fields.cabinClass.trim().slice(0, 60),
          seatsLeft: fields.seatsLeft.trim().slice(0, 40),
          notes: fields.notes.trim().slice(0, 1000),
          updatedBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'flights_admin_prices', flightId), {
          adminCost: fields.adminCost.trim().slice(0, 80),
          companyPrice: fields.companyPrice.trim().slice(0, 80),
          travelerPrice: fields.travelerPrice.trim().slice(0, 80),
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'flights_company_prices', flightId), {
          companyPrice: fields.companyPrice.trim().slice(0, 80),
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'flights_traveler_prices', flightId), {
          travelerPrice: fields.travelerPrice.trim().slice(0, 80),
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
      });

      await batch.commit();
      showToast(
        t(
          `تم استيراد ${Math.min(items.length, 80)} رحلة بنجاح وظهرت فوراً في البحث.`,
          `Imported ${Math.min(items.length, 80)} flights — live in search now.`
        )
      );
      setFlightModalOpen(false);
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
      try {
        handleFirestoreError(error, OperationType.WRITE, 'flights');
      } catch {
        // Logged
      }
    } finally {
      setSavingFlight(false);
    }
  };

  const handleConfirmDeleteFlight = async () => {
    if (!deleteFlightTarget || !isAdmin) return;
    setDeletingFlight(true);
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'flights', deleteFlightTarget.id));
      batch.delete(doc(db, 'flights_admin_prices', deleteFlightTarget.id));
      batch.delete(doc(db, 'flights_company_prices', deleteFlightTarget.id));
      batch.delete(doc(db, 'flights_traveler_prices', deleteFlightTarget.id));
      await batch.commit();
      setDeleteFlightTarget(null);
      showToast(t('تم حذف الرحلة بالكامل.', 'Flight deleted.'));
    } catch (error) {
      showToast(extractFriendlyErrorMessage(error, lang), 'error');
      try {
        handleFirestoreError(error, OperationType.DELETE, `flights/${deleteFlightTarget.id}`);
      } catch {
        // Logged
      }
    } finally {
      setDeletingFlight(false);
    }
  };

  const handleCopyVisa = async (
    visa: VisaRecord,
    audience: 'admin' | 'company' | 'traveler' | 'public',
    keySuffix: string
  ) => {
    const text = formatVisaTextForAudience(visa, audience, {
      currency: currencyMode,
      exchangeRate: companyInfo.exchangeRate,
      lang,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(`${visa.id}_${keySuffix}`);
      const msg =
        audience === 'company'
          ? t('تم نسخ عرض الشركات (بدون سعر التسديد).', 'Copied company offer (without settlement price).')
          : audience === 'traveler'
          ? t('تم نسخ عرض المسافر (سعر المسافر فقط).', 'Copied traveler offer (traveler price only).')
          : t('تم نسخ معلومات الفيزا بنجاح.', 'Visa details copied.');
      showToast(msg);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      showToast(t('تعذّر النسخ التلقائي على هذا المتصفح.', 'Auto-copy is unavailable in this browser.'), 'error');
    }
  };

  const handleCopyRoleLink = async (audience: 'company' | 'traveler') => {
    const appUrl = `${window.location.origin}/`;
    const msg =
      audience === 'company'
        ? isEn
          ? `Hello, view partner pricing and commissions on ${branding.brandTitle}:\n${appUrl}\nPlease sign in with Google and contact us to activate your Company access.`
          : `مرحباً، يمكنك الاطلاع على أسعار الشركات والعمولات عبر تطبيق ${branding.brandTitle}:\n${appUrl}\nيرجى تسجيل الدخول بحساب Google ثم تواصل معنا لتفعيل صلاحية الشركة.`
        : isEn
        ? `Hello, view visa details and prices on ${branding.brandTitle}:\n${appUrl}\nSign in with Google to view prices directly.`
        : `مرحباً، يمكنك الاطلاع على تفاصيل وأسعار الفيزا عبر تطبيق ${branding.brandTitle}:\n${appUrl}\nسجّل دخولك بحساب Google لتظهر لك الأسعار مباشرة.`;
    try {
      await navigator.clipboard.writeText(msg);
      showToast(
        audience === 'company'
          ? t('تم نسخ رسالة الدعوة للشركات مع رابط التطبيق.', 'Company invite message and link copied.')
          : t('تم نسخ رسالة الدعوة للمسافرين مع رابط التطبيق.', 'Traveler invite message and link copied.')
      );
    } catch {
      showToast(t('تعذّر النسخ التلقائي.', 'Auto-copy failed.'), 'error');
    }
  };

  const handleExportJson = () => {
    if (!visas.length) {
      showToast(t('لا توجد سجلات لتصديرها حالياً.', 'No records to export right now.'), 'error');
      return;
    }
    const payload = visas.map((v) => {
      const base = {
        id: v.id,
        name: v.name,
        country: v.country,
        processing: v.processing,
        validity: v.validity,
        stay: v.stay,
        approval: v.approval,
        requirements: v.requirements,
        notes: v.notes,
      };
      if (effectiveRole === 'admin') {
        return { ...base, settlement: v.settlement, companies: v.companies, traveler: v.traveler };
      }
      if (effectiveRole === 'company') {
        return { ...base, companies: v.companies };
      }
      if (effectiveRole === 'traveler') {
        return { ...base, traveler: v.traveler };
      }
      return base;
    });
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `safir-visa-backup-${dateStamp}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast(t(`تم تصدير ${payload.length} فيزا بنجاح.`, `Exported ${payload.length} visa record(s).`));
  };

  const handleImportJson = async (file: File) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !isAdmin) {
      showToast(t('صلاحية الإدارة مطلوبة لاستيراد البيانات.', 'Admin permission is required to import data.'), 'error');
      return;
    }

    setImportingData(true);
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const rawList = Array.isArray(parsed)
        ? parsed
        : typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as { visas?: unknown[] }).visas)
        ? (parsed as { visas: unknown[] }).visas
        : null;

      if (!rawList || rawList.length === 0) {
        showToast(t('الملف لا يحتوي على قائمة فيز صالحة.', 'File does not contain a valid visa list.'), 'error');
        return;
      }

      const cappedList = rawList.slice(0, 100);
      const existingIds = new Set(publicVisas.map((v) => v.id));
      let importedCount = 0;

      const batch = writeBatch(db);
      for (const item of cappedList) {
        if (typeof item !== 'object' || item === null) continue;
        const fields = sanitizeVisaFields(item as Partial<Record<keyof VisaFields, unknown>>);
        if (!fields.name) continue;
        const docId = sanitizeDocId((item as { id?: unknown }).id);
        const { publicData, adminPrice, companyPrice, travelerPrice } = splitVisaPayload(fields);

        const publicRef = doc(db, 'visas', docId);
        if (existingIds.has(docId)) {
          batch.update(publicRef, {
            ...publicData,
            settlement: deleteField(),
            traveler: deleteField(),
            companies: deleteField(),
            updatedBy: uid,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(publicRef, {
            ...publicData,
            updatedBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        batch.set(doc(db, 'visas_admin_prices', docId), {
          ...adminPrice,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'visas_company_prices', docId), {
          ...companyPrice,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'visas_traveler_prices', docId), {
          ...travelerPrice,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
        importedCount += 1;
      }

      if (importedCount === 0) {
        showToast(t('لم يتم العثور على سجلات تحتوي على اسم فيزا.', 'No records with a visa name were found.'), 'error');
        return;
      }

      await batch.commit();
      showToast(
        t(
          `تم استيراد ${importedCount} فيزا وفصل الأسعار تلقائياً!`,
          `Imported ${importedCount} visa record(s) and separated prices automatically!`
        )
      );
      setSettingsOpen(false);
    } catch (error) {
      showToast(
        error instanceof SyntaxError
          ? t('ملف JSON غير صالح. تأكد من اختيار ملف النسخة الصحيح.', 'Invalid JSON file. Please pick a valid backup file.')
          : extractFriendlyErrorMessage(error, lang),
        'error'
      );
      if (!(error instanceof SyntaxError)) {
        try {
          handleFirestoreError(error, OperationType.WRITE, 'visas');
        } catch {
          // Logged
        }
      }
    } finally {
      setImportingData(false);
    }
  };

  const openSettings = (tab: SettingsTab = 'appearance') => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  };

  const activeLogoSrc = branding.logoDataUrl || DEFAULT_LOGO_PATH;
  const accentBtnTextColor = getContrastingTextColor(branding.accentColor);
  const requirementLines = selectedVisa?.requirements
    ? selectedVisa.requirements
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
    : [];

  return (
    <div className="flex min-h-screen flex-col">
      {/* Header matching Safir Baghdad brand identity */}
      <header className="brand-header-bg text-white shadow-sm">
        {/* Physical top-left compact language toggle (stays top-left in both RTL & LTR) */}
        <div dir="ltr" className="mx-auto flex max-w-[1180px] justify-start px-4 pt-2.5 sm:px-5 sm:pt-3">
          <button
            type="button"
            onClick={toggleLang}
            aria-label={isEn ? 'Switch language to Arabic' : 'Switch language to English'}
            title={isEn ? 'التحويل إلى العربية' : 'Switch to English'}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/25 bg-white/10 px-2.5 py-1 text-[11px] font-bold tracking-wide text-white transition hover:bg-white/20"
          >
            <Globe className="h-3.5 w-3.5 shrink-0" />
            <span>{isEn ? 'عربي' : 'EN'}</span>
          </button>
        </div>

        <div className="mx-auto flex max-w-[1180px] flex-col items-stretch gap-3 px-4 pt-2 pb-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5 sm:pt-2 sm:pb-5">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-black/25 p-1 sm:h-20 sm:w-20 sm:rounded-2xl">
              {logoLoadFailed ? (
                <Globe className="h-7 w-7 text-[#c9ad70] sm:h-9 sm:w-9" />
              ) : (
                <img
                  src={activeLogoSrc}
                  alt={t(`شعار ${branding.brandTitle}`, `${branding.brandTitle} logo`)}
                  referrerPolicy="no-referrer"
                  onError={() => setLogoLoadFailed(true)}
                  className="h-full w-full rounded-lg object-contain sm:rounded-xl"
                />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-lg font-extrabold leading-tight tracking-tight text-white sm:text-2xl">
                {branding.brandTitle}
              </h1>
              {branding.brandSubtitle ? (
                <p className="mt-0.5 text-xs leading-5 text-white/85 sm:mt-1 sm:text-sm">
                  {isEn && branding.brandSubtitle === 'شركة سفير بغداد للسفر والسياحة'
                    ? 'Safir Baghdad Travel & Tourism'
                    : branding.brandSubtitle}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5 sm:flex sm:shrink-0 sm:items-center sm:gap-2">
            <button
              type="button"
              onClick={() => setCompanyInfoOpen(true)}
              className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-white/25 bg-white/15 px-1.5 py-2 text-[11px] font-semibold text-white transition hover:bg-white/25 sm:gap-1.5 sm:whitespace-nowrap sm:px-3.5 sm:text-sm"
            >
              <Phone className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              <span className="truncate">{t('معلومات الشركة', 'Company Info')}</span>
            </button>

            <button
              type="button"
              onClick={() => openSettings('appearance')}
              className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-white/20 bg-white/10 px-1.5 py-2 text-[11px] font-semibold text-white transition hover:bg-white/20 sm:gap-1.5 sm:whitespace-nowrap sm:px-3.5 sm:text-sm"
            >
              <Settings className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              <span className="truncate">{t('الإعدادات', 'Settings')}</span>
            </button>

            {!authReady ? (
              <div className="rounded-xl bg-white/10 px-2 py-2" aria-hidden="true" />
            ) : user ? (
              <button
                type="button"
                onClick={handleSignOut}
                title={user.email || t('تسجيل الخروج', 'Sign Out')}
                className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-white/20 bg-white/10 px-1.5 py-2 text-[11px] font-semibold text-white transition hover:bg-white/20 sm:gap-1.5 sm:whitespace-nowrap sm:px-3.5 sm:text-sm"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                <span className="truncate">{t('خروج', 'Sign Out')}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-[11px] font-bold transition hover:opacity-90 sm:gap-1.5 sm:whitespace-nowrap sm:px-3.5 sm:text-sm"
                style={{ backgroundColor: branding.accentColor, color: accentBtnTextColor }}
              >
                <LogIn className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                <span className="truncate">{t('تسجيل الدخول', 'Sign In')}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1180px] flex-1 px-3 py-4 sm:px-5 sm:py-8">
        {/* Account / Approval Status Notice for Legacy Pending or Blocked Users */}
        {effectiveRole === 'pending' && user && profileLoaded && clientProfile ? (
          <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-200">
            <div className="flex items-start gap-2.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="leading-6">
                {isEn ? (
                  <>
                    Your account <strong>({clientProfile?.companyName || user.email})</strong> is awaiting approval from Safir Baghdad management. You can browse visa details now, and prices will appear once approved.
                  </>
                ) : (
                  <>
                    حسابك <strong>({clientProfile?.companyName || user.email})</strong> بانتظار موافقة إدارة سفير بغداد. يمكنك تصفح معلومات الفيز الآن، وستظهر لك الأسعار فور تفعيل حسابك.
                  </>
                )}
              </div>
            </div>
            {clientProfile ? (
              <button
                type="button"
                onClick={() => setEditingProfileModal(true)}
                className="shrink-0 cursor-pointer rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200"
              >
                {t('تعديل الاسم / الهاتف', 'Edit Name / Phone')}
              </button>
            ) : null}
          </div>
        ) : effectiveRole === 'blocked' ? (
          <div className="mb-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {t(
              'تم إيقاف صلاحية عرض الأسعار لهذا الحساب. للاستفسار يرجى التواصل مع إدارة شركة سفير بغداد.',
              'Price access has been disabled for this account. Please contact Safir Baghdad management for assistance.'
            )}
          </div>
        ) : null}

        {/* Legacy security migration reminder for Admin */}
        {isAdmin && legacyPriceCount > 0 ? (
          <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-200">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
              <div className="leading-6">
                {isEn ? (
                  <>
                    You have <strong className="tabular-nums">{legacyPriceCount}</strong> legacy record(s) needing price separation into the protected Admin vault so settlement prices remain private.
                  </>
                ) : (
                  <>
                    لديك <strong className="tabular-nums">{legacyPriceCount}</strong> سجل قديم يحتاج فصل الأسعار إلى خزنة الإدارة المحمية حتى لا يرى أحد سعر التسديد.
                  </>
                )}
              </div>
            </div>
            <button
              type="button"
              disabled={migratingLegacy}
              onClick={handleMigrateLegacyPrices}
              className="shrink-0 cursor-pointer rounded-xl bg-amber-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-amber-800 disabled:opacity-60 dark:bg-amber-500 dark:text-slate-950"
            >
              {migratingLegacy
                ? t('جاري الترقية...', 'Upgrading...')
                : t('فصل وحماية الأسعار الآن', 'Separate & Protect Prices Now')}
            </button>
          </div>
        ) : null}

        {/* Home Screen Rotating Promotional Banners (5s timer) */}
        <BannerCarousel
          banners={banners}
          isAdmin={isAdmin}
          onManageBanners={() => openSettings('banners')}
        />

        {/* Service Categories Navigation (Commissions strictly visible to Admin & Approved Companies) */}
        <nav
          aria-label={t('أقسام الشركة', 'Company sections')}
          className={`mb-5 grid grid-cols-2 gap-2 sm:mb-6 sm:gap-2.5 ${
            canViewCommissions ? 'sm:grid-cols-5' : 'sm:grid-cols-4'
          }`}
        >
          {(
            [
              { id: 'flights' as ServiceCategory, label: t('الطيران', 'Flights'), sub: t(`${flights.length} رحلة`, `${flights.length} flights`), Icon: Plane },
              { id: 'hotels' as ServiceCategory, label: t('الفنادق', 'Hotels'), sub: t('إقامة وحجوزات', 'Stays & Bookings'), Icon: Hotel },
              { id: 'visa' as ServiceCategory, label: t('الفيزا', 'Visas'), sub: t(`${visas.length} متاحة`, `${visas.length} available`), Icon: FileText },
              { id: 'groups' as ServiceCategory, label: t('الكروبات', 'Groups'), sub: t(`${groups.filter((g) => !isNonGroupNoise(g)).length} متاحة`, `${groups.filter((g) => !isNonGroupNoise(g)).length} available`), Icon: Compass },
              ...(canViewCommissions
                ? [
                    {
                      id: 'commissions' as ServiceCategory,
                      label: t('العمولات', 'Commissions'),
                      sub: t('للشركات فقط', 'Partners only'),
                      Icon: Percent,
                    },
                  ]
                : []),
            ] as const
          ).map(({ id, label, sub, Icon }) => {
            const active = activeCategory === id;
            const spanLastOnMobile = canViewCommissions && id === 'commissions';
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveCategory(id)}
                className={`flex cursor-pointer items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-start transition sm:gap-3 sm:px-4 sm:py-3 ${
                  spanLastOnMobile ? 'col-span-2 sm:col-span-1' : ''
                } ${
                  active
                    ? 'brand-primary-bg border-transparent text-white shadow-sm'
                    : 'border-slate-200 bg-white text-[#082653] hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#101c30] dark:text-slate-100 dark:hover:border-slate-700 dark:hover:bg-slate-800/70'
                }`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10 ${
                    active ? 'bg-white/15 text-white' : 'bg-slate-100 text-[#082653] dark:bg-slate-800 dark:text-sky-300'
                  }`}
                >
                  <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                </span>
                <span className="min-w-0">
                  <span className="font-display block text-sm font-extrabold sm:text-base">
                    {label}
                  </span>
                  <span
                    className={`block truncate text-[11px] ${
                      active ? 'text-white/80' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {sub}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>

        {activeCategory === 'commissions' && canViewCommissions ? (
          <CommissionsSection
            commissions={commissions}
            loading={loadingCommissions}
            isAdmin={isAdmin}
            saving={savingCommission}
            branding={branding}
            companyPersonalNote={clientProfile?.commissionNote || ''}
            onSave={handleSaveCommission}
            onDelete={handleDeleteCommission}
            onNotify={showToast}
          />
        ) : activeCategory === 'groups' ? (
          <GroupsSection
            groups={groups}
            loading={loadingGroups}
            effectiveRole={effectiveRole}
            isAdmin={isAdmin}
            hasUser={Boolean(user)}
            branding={branding}
            companyInfo={companyInfo}
            currencyMode={currencyMode}
            onChangeCurrency={setCurrencyMode}
            onAddGroup={() => {
              setEditingGroup(null);
              setGroupModalOpen(true);
            }}
            onOpenImport={(preferredSource) => {
              setGroupImportSource(preferredSource ?? 'safari');
              setGroupImportOpen(true);
            }}
            onEditGroup={(group) => {
              setEditingGroup(group);
              setGroupModalOpen(true);
            }}
            onDeleteGroup={(group) => setDeleteGroupTarget(group)}
            onBulkDeleteGroups={(ids, label) => setBulkDeleteTarget({ ids, label })}
            onSignIn={handleSignIn}
            onNotify={showToast}
          />
        ) : activeCategory === 'flights' ? (
          <FlightsSection
            flights={flights}
            loading={loadingFlights}
            effectiveRole={effectiveRole}
            isAdmin={isAdmin}
            hasUser={Boolean(user)}
            branding={branding}
            companyInfo={companyInfo}
            currencyMode={currencyMode}
            onChangeCurrency={setCurrencyMode}
            onAddFlight={(mode, prefill) => {
              setEditingFlight(null);
              setFlightModalMode(mode);
              setFlightPrefill(prefill);
              setFlightModalOpen(true);
            }}
            onEditFlight={(flight) => {
              setEditingFlight(flight);
              setFlightModalMode('single');
              setFlightPrefill(undefined);
              setFlightModalOpen(true);
            }}
            onDeleteFlight={(flight) => setDeleteFlightTarget(flight)}
            onSignIn={handleSignIn}
            onNotify={showToast}
          />
        ) : activeCategory !== 'visa' && activeCategory !== 'commissions' ? (
          <ServiceSectionPlaceholder
            category={activeCategory}
            branding={branding}
            companyInfo={companyInfo}
            onOpenCompanyInfo={() => setCompanyInfoOpen(true)}
          />
        ) : (
        <>
        {/* Toolbar */}
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(
                'ابحث عن فيزا أو دولة أو متطلب... مثال: دبي، الإمارات، تركيا',
                'Search visa, country, or requirement... e.g., Dubai, UAE, Turkey'
              )}
              aria-label={t('البحث عن فيزا', 'Search visas')}
              className="w-full rounded-xl border border-slate-200 bg-white py-3 ps-10 pe-4 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#5479ac] focus:ring-2 focus:ring-[#082653]/10 dark:border-slate-700 dark:bg-[#101c30] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400 dark:focus:ring-sky-400/15"
            />
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {isAdmin ? (
              <>
                <button
                  type="button"
                  onClick={() => openSettings('clients')}
                  className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:flex-initial dark:border-slate-700 dark:bg-[#101c30] dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Users className="h-4 w-4 shrink-0" />
                  <span>
                    {pendingClientsCount > 0
                      ? t(`طلبات العملاء (${pendingClientsCount})`, `Client Requests (${pendingClientsCount})`)
                      : t('العملاء', 'Clients')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={openAddVisa}
                  className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 py-3 text-sm font-bold transition hover:opacity-90 sm:flex-initial"
                  style={{ backgroundColor: branding.accentColor, color: accentBtnTextColor }}
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span>{t('إضافة فيزا', 'Add Visa')}</span>
                </button>
              </>
            ) : !user ? (
              <button
                type="button"
                onClick={handleSignIn}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 py-3 text-sm font-bold transition hover:opacity-90 sm:flex-initial"
                style={{ backgroundColor: branding.accentColor, color: accentBtnTextColor }}
              >
                <LogIn className="h-4 w-4 shrink-0" />
                <span>{t('سجّل لعرض الأسعار', 'Sign In for Prices')}</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* Quiet status line — zero pill enclosures */}
        <div className="mb-4 flex flex-col items-start gap-2 text-xs text-slate-500 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-2">
            <span className="tabular-nums font-medium">
              {loadingVisas
                ? t('جاري تحميل البيانات...', 'Loading data...')
                : t(`${filteredVisas.length} فيزا معروضة`, `${filteredVisas.length} visa(s) shown`)}
            </span>
            {searchQuery.trim() && !loadingVisas ? (
              <>
                <span aria-hidden="true">·</span>
                <span>{t(`من أصل ${visas.length}`, `of ${visas.length}`)}</span>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="cursor-pointer font-semibold text-slate-700 underline-offset-4 hover:underline dark:text-slate-200"
                >
                  {t('مسح البحث', 'Clear search')}
                </button>
              </>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {companyInfo.exchangeRate > 0 ? (
              <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-[#101c30]">
                <ArrowLeftRight className="ms-1.5 h-3.5 w-3.5 text-slate-400" />
                <button
                  type="button"
                  onClick={() => setCurrencyMode('USD')}
                  className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    currencyMode === 'USD'
                      ? 'brand-primary-bg text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {t('دولار ($)', 'USD ($)')}
                </button>
                <button
                  type="button"
                  onClick={() => setCurrencyMode('IQD')}
                  className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    currencyMode === 'IQD'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {t('عراقي (د.ع)', 'IQD')}
                </button>
                <span className="tabular-nums hidden px-2 text-[11px] text-slate-400 sm:inline dark:text-slate-500">
                  100$ = {formatIqdNumber(companyInfo.exchangeRate * 100)}
                </span>
              </div>
            ) : null}

            <div>
              {effectiveRole === 'admin' ? (
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  {t(
                    'الإدارة — عرض وتعديل جميع الأسعار (التسديد · الشركات · المسافرين)',
                    'Admin — view & edit all prices (Settlement · Companies · Travelers)'
                  )}
                </span>
              ) : effectiveRole === 'company' ? (
                <span className="font-semibold text-blue-700 dark:text-sky-400">
                  {t(
                    `حساب شركة معتمدة (${clientProfile?.companyName}) — أسعار الشركات`,
                    `Approved Company (${clientProfile?.companyName}) — partner prices`
                  )}
                </span>
              ) : effectiveRole === 'traveler' ? (
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  {t(
                    `حساب مسافر معتمد (${clientProfile?.companyName}) — أسعار المسافرين`,
                    `Traveler Account (${clientProfile?.companyName}) — traveler prices`
                  )}
                </span>
              ) : effectiveRole === 'pending' ? (
                <span>{t('بانتظار موافقة الإدارة لعرض الأسعار', 'Awaiting admin approval to view prices')}</span>
              ) : effectiveRole === 'blocked' ? (
                <span className="text-red-600 dark:text-red-400">{t('حساب موقوف', 'Account suspended')}</span>
              ) : (
                <span>{t('سجّل الدخول لعرض أسعار المسافرين مباشرة', 'Sign in to view traveler prices')}</span>
              )}
            </div>
          </div>
        </div>

        {loadError ? (
          <div className="mb-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {loadError}
          </div>
        ) : null}

        {/* Master-Detail Grid */}
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          {/* Visas List */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-[#101c30]">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h2 className="font-display text-base font-bold text-[#082653] dark:text-white">
                {t('الفيز المسجلة', 'Visa Catalog')}
              </h2>
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => openSettings('data')}
                  className="cursor-pointer text-xs font-semibold text-slate-500 transition hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                >
                  {t('روابط المشاركة / استيراد', 'Share links / Import')}
                </button>
              ) : null}
            </div>

            {loadingVisas ? (
              <div className="space-y-3" aria-busy="true">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70"
                  />
                ))}
              </div>
            ) : filteredVisas.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  {searchQuery.trim()
                    ? t('لا توجد نتائج مطابقة لبحثك.', 'No matching results found.')
                    : t('لا توجد فيز مسجلة في قاعدة البيانات بعد.', 'No visas added yet.')}
                </p>
                {!searchQuery.trim() && isAdmin ? (
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={openAddVisa}
                      className="brand-primary-bg cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90"
                    >
                      {t('إضافة أول فيزا', 'Add First Visa')}
                    </button>
                    <button
                      type="button"
                      onClick={handleAddSampleVisa}
                      className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      {t('إضافة سجل تجريبي', 'Add Sample Record')}
                    </button>
                    <button
                      type="button"
                      onClick={() => openSettings('data')}
                      className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      {t('استيراد بياناتك القديمة', 'Import Legacy Data')}
                    </button>
                  </div>
                ) : !searchQuery.trim() ? (
                  <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
                    {t('تقوم الإدارة بإضافة وتحديث أسعار الفيز قريباً.', 'Management will add and update visa prices soon.')}
                  </p>
                ) : null}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredVisas.map((visa) => {
                  const isActive = selectedVisa?.id === visa.id;
                  const metaPrices: string[] = [];
                  const fmtList = (raw: string) =>
                    formatPriceForDisplay(raw, currencyMode, companyInfo.exchangeRate, '—', lang).primary;
                  if (effectiveRole === 'admin') {
                    if (visa.settlement) metaPrices.push(`${t('التسديد:', 'Settlement:')} ${fmtList(visa.settlement)}`);
                    if (visa.companies) metaPrices.push(`${t('الشركات:', 'Company:')} ${fmtList(visa.companies)}`);
                    if (visa.traveler) metaPrices.push(`${t('المسافر:', 'Traveler:')} ${fmtList(visa.traveler)}`);
                  } else if (effectiveRole === 'company' && visa.companies) {
                    metaPrices.push(`${t('سعر الشركات:', 'Company Price:')} ${fmtList(visa.companies)}`);
                  } else if (effectiveRole === 'traveler' && visa.traveler) {
                    metaPrices.push(`${t('السعر:', 'Price:')} ${fmtList(visa.traveler)}`);
                  }

                  return (
                    <button
                      key={visa.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(visa.id);
                        if (window.innerWidth < 1024) {
                          window.setTimeout(() => {
                            detailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }, 40);
                        }
                      }}
                      className={`group flex w-full cursor-pointer flex-col items-start gap-1.5 rounded-xl px-3 py-3.5 text-start transition sm:px-4 sm:py-4 ${
                        isActive
                          ? 'bg-slate-100/90 dark:bg-slate-800/90'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex w-full items-start justify-between gap-3">
                        <h3 className="font-display text-base font-bold text-[#082653] dark:text-white">
                          {visa.name}
                        </h3>
                        {visa.processing ? (
                          <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                            {visa.processing}
                          </span>
                        ) : null}
                      </div>
                      {visa.country ? (
                        <div className="text-xs text-slate-500 dark:text-slate-400">{visa.country}</div>
                      ) : null}
                      {metaPrices.length > 0 ? (
                        <div className="tabular-nums mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-700 dark:text-slate-200">
                          {metaPrices.map((entry, idx) => (
                            <span key={entry} className="inline-flex items-center gap-2">
                              {idx > 0 ? (
                                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                                  ·
                                </span>
                              ) : null}
                              <span>{entry}</span>
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Details Panel */}
          <section
            ref={detailsRef}
            className="scroll-mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 lg:sticky lg:top-6 dark:border-slate-800 dark:bg-[#101c30]"
          >
            <h2 className="font-display mb-4 border-b border-slate-100 pb-3 text-base font-bold text-[#082653] dark:border-slate-800 dark:text-white">
              {t('تفاصيل الفيزا', 'Visa Details')}
            </h2>

            {!selectedVisa ? (
              <div className="py-12 text-center text-sm leading-7 text-slate-500 dark:text-slate-400">
                {t(
                  'اختر فيزا من القائمة لعرض التفاصيل والمتطلبات ومدة الإصدار.',
                  'Select a visa from the list to view requirements and processing details.'
                )}
              </div>
            ) : (
              <div className="space-y-5">
                <div>
                  <h3 className="font-display text-xl font-extrabold text-[#082653] dark:text-white">
                    {selectedVisa.name}
                  </h3>
                  {selectedVisa.country ? (
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      {selectedVisa.country}
                    </p>
                  ) : null}
                </div>

                {/* Role-gated Pricing Section */}
                {effectiveRole === 'admin' ? (() => {
                  const s = formatPriceForDisplay(selectedVisa.settlement, currencyMode, companyInfo.exchangeRate, '—', lang);
                  const c = formatPriceForDisplay(selectedVisa.companies, currencyMode, companyInfo.exchangeRate, '—', lang);
                  const tr = formatPriceForDisplay(selectedVisa.traveler, currencyMode, companyInfo.exchangeRate, '—', lang);
                  return (
                    <div className="grid grid-cols-1 gap-2.5 border-y border-slate-100 py-4 sm:grid-cols-3 sm:gap-3 dark:border-slate-800">
                      <div className="flex items-center justify-between gap-2 sm:block">
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {t('سعر التسديد (خاص)', 'Settlement (Private)')}
                        </div>
                        <div className="text-end sm:mt-1 sm:text-start">
                          <div className="tabular-nums text-base font-bold text-slate-900 dark:text-white">
                            {s.primary}
                          </div>
                          {s.secondary ? (
                            <div className="tabular-nums mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              {s.secondary}
                            </div>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 sm:block">
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {t('سعر الشركات', 'Company Price')}
                        </div>
                        <div className="text-end sm:mt-1 sm:text-start">
                          <div className="tabular-nums text-base font-bold text-blue-800 dark:text-sky-300">
                            {c.primary}
                          </div>
                          {c.secondary ? (
                            <div className="tabular-nums mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              {c.secondary}
                            </div>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 sm:block">
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {t('سعر المسافر', 'Traveler Price')}
                        </div>
                        <div className="text-end sm:mt-1 sm:text-start">
                          <div className="tabular-nums text-base font-bold text-emerald-700 dark:text-emerald-300">
                            {tr.primary}
                          </div>
                          {tr.secondary ? (
                            <div className="tabular-nums mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              {tr.secondary}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })() : effectiveRole === 'company' ? (() => {
                  const c = formatPriceForDisplay(
                    selectedVisa.companies,
                    currencyMode,
                    companyInfo.exchangeRate,
                    t('يُحدد عند الطلب', 'On request'),
                    lang
                  );
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-y border-slate-100 py-4 dark:border-slate-800">
                      <div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {t('سعر الشركات المعتمد', 'Approved Company Price')}
                        </div>
                        <div className="tabular-nums mt-1 text-2xl font-extrabold text-[#082653] dark:text-sky-300">
                          {c.primary}
                        </div>
                        {c.secondary ? (
                          <div className="tabular-nums mt-0.5 text-sm font-semibold text-slate-500 dark:text-slate-400">
                            {t(`يعادل ${c.secondary}`, `≈ ${c.secondary}`)}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })() : effectiveRole === 'traveler' ? (() => {
                  const tr = formatPriceForDisplay(
                    selectedVisa.traveler,
                    currencyMode,
                    companyInfo.exchangeRate,
                    t('يُحدد عند الطلب', 'On request'),
                    lang
                  );
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-y border-slate-100 py-4 dark:border-slate-800">
                      <div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {t('سعر الفيزا للمسافر', 'Traveler Visa Price')}
                        </div>
                        <div className="tabular-nums mt-1 text-2xl font-extrabold text-[#082653] dark:text-emerald-300">
                          {tr.primary}
                        </div>
                        {tr.secondary ? (
                          <div className="tabular-nums mt-0.5 text-sm font-semibold text-slate-500 dark:text-slate-400">
                            {t(`يعادل ${tr.secondary}`, `≈ ${tr.secondary}`)}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })() : (
                  <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700 dark:bg-slate-900/60">
                    <div className="flex items-center gap-2.5 text-xs leading-6 text-slate-600 dark:text-slate-300">
                      <Lock className="h-4 w-4 shrink-0 text-slate-500" />
                      <span>
                        {effectiveRole === 'pending'
                          ? t('الأسعار محمية لحين موافقة الإدارة على حسابك.', 'Prices are protected until management approves your account.')
                          : effectiveRole === 'blocked'
                          ? t('تم إيقاف عرض الأسعار لهذا الحساب.', 'Price access has been disabled for this account.')
                          : t('الأسعار خاصة بالعملاء والشركات المعتمدة فقط.', 'Prices are available to signed-in travelers and partners.')}
                      </span>
                    </div>
                    {!user ? (
                      <button
                        type="button"
                        onClick={handleSignIn}
                        className="brand-primary-bg shrink-0 cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90"
                      >
                        {t('تسجيل الدخول', 'Sign In')}
                      </button>
                    ) : null}
                  </div>
                )}

                {/* Timeline & approval grid */}
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                  <div>
                    <dt className="text-xs text-slate-500 dark:text-slate-400">{t('مدة الإصدار', 'Processing Time')}</dt>
                    <dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100">
                      {selectedVisa.processing || t('غير محددة', 'Not specified')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500 dark:text-slate-400">{t('صلاحية الفيزا', 'Validity')}</dt>
                    <dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100">
                      {selectedVisa.validity || t('غير محددة', 'Not specified')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500 dark:text-slate-400">{t('مدة الإقامة', 'Stay Duration')}</dt>
                    <dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100">
                      {selectedVisa.stay || t('غير محددة', 'Not specified')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500 dark:text-slate-400">{t('نسبة الموافقة / الإصدار', 'Approval Rate')}</dt>
                    <dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100">
                      {selectedVisa.approval || t('غير متوفرة', 'Not available')}
                    </dd>
                  </div>
                </dl>

                {/* Requirements */}
                <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                  <h4 className="mb-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                    {t('متطلبات الإصدار', 'Requirements')}
                  </h4>
                  {requirementLines.length > 0 ? (
                    <ul className="space-y-1.5 text-sm leading-7 text-slate-700 dark:text-slate-200">
                      {requirementLines.map((line, idx) => (
                        <li key={`${idx}-${line.slice(0, 12)}`} className="flex items-start gap-2">
                          <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400 dark:bg-slate-500" />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-slate-400 dark:text-slate-500">{t('غير مضافة', 'Not added')}</p>
                  )}
                </div>

                {/* Notes */}
                {selectedVisa.notes ? (
                  <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                    <h4 className="mb-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
                      {t('ملاحظات إضافية', 'Additional Notes')}
                    </h4>
                    <p className="whitespace-pre-line text-sm leading-7 text-slate-600 dark:text-slate-300">
                      {selectedVisa.notes}
                    </p>
                  </div>
                ) : null}

                {/* Audience-aware Actions */}
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                  {effectiveRole === 'admin' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleCopyVisa(selectedVisa, 'company', 'co')}
                        className="brand-primary-bg inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-white transition hover:opacity-90 sm:flex-initial sm:py-2"
                      >
                        {copiedKey === `${selectedVisa.id}_co` ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Building2 className="h-3.5 w-3.5" />
                        )}
                        <span>{t('نسخ للشركات', 'Copy Company')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyVisa(selectedVisa, 'traveler', 'tr')}
                        className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold transition hover:opacity-90 sm:flex-initial sm:py-2"
                        style={{ backgroundColor: branding.accentColor, color: accentBtnTextColor }}
                      >
                        {copiedKey === `${selectedVisa.id}_tr` ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <UserCheck className="h-3.5 w-3.5" />
                        )}
                        <span>{t('نسخ للمسافرين', 'Copy Traveler')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyVisa(selectedVisa, 'admin', 'adm')}
                        className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:flex-initial sm:py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        {copiedKey === `${selectedVisa.id}_adm` ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{t('نسخ الإدارة', 'Copy Admin')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditVisa(selectedVisa)}
                        className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:flex-initial sm:py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>{t('تعديل', 'Edit')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(selectedVisa)}
                        className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 sm:flex-initial sm:py-2 dark:border-red-900/60 dark:bg-slate-800 dark:text-red-400 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{t('حذف', 'Delete')}</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyVisa(
                          selectedVisa,
                          effectiveRole === 'company'
                            ? 'company'
                            : effectiveRole === 'traveler'
                            ? 'traveler'
                            : 'public',
                          'self'
                        )
                      }
                      className="brand-primary-bg inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 sm:w-auto"
                    >
                      {copiedKey === `${selectedVisa.id}_self` ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                      <span>
                        {copiedKey === `${selectedVisa.id}_self`
                          ? t('تم النسخ', 'Copied')
                          : t('نسخ المعلومات', 'Copy Info')}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
        </>
        )}
      </main>

      {/* Footer with Developer Credit */}
      <footer className="mt-8 border-t border-slate-200/80 bg-white/60 px-4 py-6 text-center text-xs text-slate-600 dark:border-slate-800/80 dark:bg-[#0b1526]/80 dark:text-slate-400">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5">
          <strong className="font-display font-bold tracking-wide text-[#082653] dark:text-slate-100">
            SAFIR BAGHDAD
          </strong>
          <span aria-hidden="true">·</span>
          <span>{t('تطوير المهندس حسين النصراوي', 'Developed by Eng. Hussein Al-Nasrawi')}</span>
          <span aria-hidden="true">·</span>
          <a
            href="https://instagram.com/l.b6"
            target="_blank"
            rel="noopener noreferrer"
            dir="ltr"
            className="font-semibold text-[#082653] underline-offset-4 transition hover:underline dark:text-[#c9ad70]"
          >
            Instagram: @L.B6
          </a>
        </div>
      </footer>

      {/* Offline Indicator & Toast Notification */}
      <OfflineIndicator />
      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-4 left-1/2 z-50 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 rounded-xl px-4 py-3 text-center text-xs font-semibold text-white shadow-lg sm:bottom-5 sm:text-sm ${
            toast.kind === 'error' ? 'bg-red-600' : 'brand-primary-bg'
          }`}
        >
          {toast.message}
        </div>
      ) : null}

      {/* Modals */}
      <CompanyInfoModal
        open={companyInfoOpen}
        branding={branding}
        companyInfo={companyInfo}
        isAdmin={isAdmin}
        onClose={() => setCompanyInfoOpen(false)}
        onEditInSettings={() => {
          setCompanyInfoOpen(false);
          openSettings('company');
        }}
      />

      <ClientRegistrationModal
        open={editingProfileModal && Boolean(user) && !isAdmin}
        defaultDisplayName={user?.displayName || ''}
        email={user?.email || ''}
        existingProfile={clientProfile}
        saving={savingProfile}
        onClose={() => setEditingProfileModal(false)}
        onSubmit={handleSubmitClientProfile}
      />

      <VisaFormModal
        open={visaModalOpen}
        editingVisa={editingVisa}
        saving={savingVisa}
        onClose={() => setVisaModalOpen(false)}
        onSave={handleSaveVisa}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={t('حذف سجل الفيزا', 'Delete Visa Record')}
        message={t(
          `هل أنت متأكد من حذف «${deleteTarget?.name || ''}»؟ سيتم حذفه فوراً لدى الإدارة والعملاء.`,
          `Are you sure you want to delete "${deleteTarget?.name || ''}"? It will be removed immediately for everyone.`
        )}
        confirmLabel={t('نعم، احذف', 'Yes, Delete')}
        cancelLabel={t('إلغاء', 'Cancel')}
        destructive
        busy={deletingVisa}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <GroupFormModal
        open={groupModalOpen}
        editingGroup={editingGroup}
        saving={savingGroup}
        onClose={() => {
          setGroupModalOpen(false);
          setEditingGroup(null);
        }}
        onSave={handleSaveGroup}
      />

      <GroupImportModal
        key={groupImportSource}
        open={groupImportOpen}
        branding={branding}
        importing={importingGroups}
        defaultSource={groupImportSource}
        onClose={() => setGroupImportOpen(false)}
        onImport={handleImportGroups}
      />

      <ConfirmModal
        open={Boolean(deleteGroupTarget)}
        title={t('حذف الكروب السياحي', 'Delete Group Tour')}
        message={t(
          `هل أنت متأكد من حذف «${deleteGroupTarget?.title || ''}»؟ سيتم حذفه فوراً لدى الإدارة والعملاء.`,
          `Are you sure you want to delete "${deleteGroupTarget?.title || ''}"? It will be removed immediately for everyone.`
        )}
        confirmLabel={t('نعم، احذف', 'Yes, Delete')}
        cancelLabel={t('إلغاء', 'Cancel')}
        destructive
        busy={deletingGroup}
        onConfirm={handleConfirmDeleteGroup}
        onCancel={() => setDeleteGroupTarget(null)}
      />

      <ConfirmModal
        open={Boolean(bulkDeleteTarget)}
        title={t('تنظيف الكروبات', 'Clean Up Groups')}
        message={t(
          `هل أنت متأكد من حذف ${bulkDeleteTarget?.label || ''}؟ لن يتأثر أي كروب سياحي حقيقي.`,
          `Delete ${bulkDeleteTarget?.label || ''}? Real tour groups will not be affected.`
        )}
        confirmLabel={t('نعم، نظّفها الآن', 'Yes, Clean Up')}
        cancelLabel={t('إلغاء', 'Cancel')}
        destructive
        busy={deletingGroup}
        onConfirm={() => void handleConfirmBulkDeleteGroups()}
        onCancel={() => {
          if (!deletingGroup) setBulkDeleteTarget(null);
        }}
      />

      <FlightFormModal
        open={flightModalOpen}
        initialFlight={editingFlight}
        initialMode={flightModalMode}
        prefillRoute={flightPrefill}
        branding={branding}
        saving={savingFlight}
        onClose={() => {
          setFlightModalOpen(false);
          setEditingFlight(null);
          setFlightPrefill(undefined);
        }}
        onSaveSingle={handleSaveFlight}
        onSaveBulk={handleSaveBulkFlights}
      />

      <ConfirmModal
        open={Boolean(deleteFlightTarget)}
        title={t('حذف رحلة الطيران', 'Delete Flight')}
        message={t(
          `هل أنت متأكد من حذف رحلة «${deleteFlightTarget?.airline || ''} (${deleteFlightTarget?.fromCode || ''} → ${deleteFlightTarget?.toCode || ''})»؟`,
          `Are you sure you want to delete "${deleteFlightTarget?.airline || ''} (${deleteFlightTarget?.fromCode || ''} → ${deleteFlightTarget?.toCode || ''})"?`
        )}
        confirmLabel={t('نعم، احذف', 'Yes, Delete')}
        cancelLabel={t('إلغاء', 'Cancel')}
        destructive
        busy={deletingFlight}
        onConfirm={handleConfirmDeleteFlight}
        onCancel={() => setDeleteFlightTarget(null)}
      />

      <SettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        themeMode={themeMode}
        onChangeTheme={setThemeMode}
        branding={branding}
        companyInfo={companyInfo}
        banners={banners}
        isAdmin={isAdmin}
        savingBranding={savingBranding}
        savingCompanyInfo={savingCompanyInfo}
        savingBanner={savingBanner}
        importingData={importingData}
        visaCount={visas.length}
        legacyPriceCount={legacyPriceCount}
        migratingLegacy={migratingLegacy}
        clients={clients}
        loadingClients={loadingClients}
        updatingClientUid={updatingClientUid}
        onClose={() => setSettingsOpen(false)}
        onSaveBranding={handleSaveBranding}
        onSaveCompanyInfo={handleSaveCompanyInfo}
        onSaveBanner={handleSaveBanner}
        onToggleBannerActive={handleToggleBannerActive}
        onMoveBanner={handleMoveBanner}
        onDeleteBanner={handleDeleteBanner}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onMigrateLegacyPrices={handleMigrateLegacyPrices}
        onCopyRoleLink={handleCopyRoleLink}
        onUpdateClient={handleUpdateClient}
        onDeleteClient={handleDeleteClient}
        onAdminSignIn={handleSignIn}
        onNotify={showToast}
      />
    </div>
  );
}
