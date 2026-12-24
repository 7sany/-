import { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { CheckCircle2, Copy, Download, FileSpreadsheet, Layers, Link2, Loader2, Upload, X } from 'lucide-react';
import type { BrandingSettings } from '../lib/constants';
import { GROUP_SOURCES, getGroupSourceMeta, type GroupSourceId } from '../lib/groupsHierarchy';
import { ISTANBUL_GROUPS_SEED, type SeededGroupItem } from '../lib/istanbulGroupsSeed';
import { useLanguage } from '../lib/i18n';

interface GroupImportModalProps {
  open: boolean;
  branding: BrandingSettings;
  importing: boolean;
  defaultSource?: GroupSourceId;
  onClose: () => void;
  onImport: (items: SeededGroupItem[]) => Promise<void>;
}

interface ParsedSheetPack {
  sheetName: string;
  destination: string;
  items: SeededGroupItem[];
  skippedAsVisa: boolean;
}

function cleanWs(val: unknown): string {
  return String(val ?? '')
    .replace(/[\u2066\u2069\u200e\u200f\r]/g, '')
    .split('\n')
    .map((ln) => ln.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

function cleanInline(val: unknown): string {
  return cleanWs(val).replace(/\s+/g, ' ').trim();
}

function fixTypos(s: string): string {
  return s
    .replace(/كل كل /g, 'كل ')
    .replace(/وجميس/g, 'وخميس')
    .replace(/نجو م/g, 'نجوم')
    .replace(/5نجوم/g, '5 نجوم')
    .replace(/4نجوم/g, '4 نجوم')
    .replace(/3نجوم/g, '3 نجوم')
    .replace(/اربع نجوم/g, '4 نجوم')
    .replace(/Hotle/g, 'Hotel')
    .replace(/Holidy in/g, 'Holiday Inn');
}

function normalizeSheetDestination(sheetName: string): string {
  const s = sheetName.trim();
  const low = s.toLowerCase();
  if (/(اسطنبول|إسطنبول|istanbul)/.test(low)) return 'تركيا · اسطنبول';
  if (/(طرابزون|trabzon)/.test(low)) return 'تركيا · طرابزون';
  if (/(انطاليا|أنطاليا|antalya)/.test(low)) return 'تركيا · أنطاليا';
  if (/(تركيا|turkey)/.test(low)) return 'تركيا';
  if (/(بيروت|لبنان|beirut|lebanon)/.test(low)) return 'لبنان · بيروت';
  if (/(دبي|dubai)/.test(low)) return 'الإمارات · دبي';
  if (/(امارات|إمارات|uae|abu dhabi|أبوظبي|ابوظبي)/.test(low)) return 'الإمارات';
  if (/(شرم|sharm)/.test(low)) return 'مصر · شرم الشيخ';
  if (/(قاهرة|القاهرة|cairo|مصر|egypt)/.test(low)) return 'مصر';
  if (/(تبليسي|باتومي|جورجيا|georgia|tbilisi|batumi)/.test(low)) return 'جورجيا';
  if (/(باكو|اذربيجان|أذربيجان|baku|azerbaijan)/.test(low)) return 'أذربيجان · باكو';
  if (/(ارمينيا|أرمينيا|يريفان|armenia|yerevan)/.test(low)) return 'أرمينيا · يريفان';
  if (/(ماليزيا|كوالالمبور|malaysia|kuala)/.test(low)) return 'ماليزيا';
  if (/(ايران|إيران|مشهد|طهران|شيراز|iran|mashhad)/.test(low)) return 'إيران';
  if (/(اربل|أربيل|erbil|سليمانية|دهوك)/.test(low)) return 'العراق · كردستان';
  return s || 'كروبات سياحية';
}

function getIgnoredSheetReason(sheetName: string): string | null {
  const s = sheetName.trim();
  const low = s.toLowerCase();
  if (!s || /^[-–._\s]+$/.test(s)) return 'صفحة فارغة';
  if (/(فيزا|فيز|تأشير|تاشير|visa|e-visa|evisa)/i.test(low)) return 'فيزا (تجاهل تلقائي)';
  if (/(عمول|commission)/i.test(low)) return 'عمولات (تجاهل تلقائي)';
  if (/(تأمين|تامين|insurance)/i.test(low)) return 'تأمين صحي (تجاهل تلقائي)';
  if (/(تذاكر|حفلة|حفله|concert|ticket|opera|مقاعد)/i.test(low)) return 'تذاكر / حفلات (تجاهل تلقائي)';
  if (/(قديم|أرشيف|ارشيف|archive|old)/i.test(low)) return 'قديم (تجاهل تلقائي)';
  return null;
}

function safeDocSlug(raw: string, fallback: string): string {
  // Deterministic ASCII-safe ID (Firestore rules require ^[a-zA-Z0-9_\-]+$)
  const ascii = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (ascii.length >= 2) return ascii.slice(0, 36);
  // Simple deterministic hash for Arabic sheet names
  let hash = 0;
  for (let i = 0; i < raw.length; i += 1) {
    hash = ((hash << 5) - hash + raw.charCodeAt(i)) | 0;
  }
  return `${fallback}_${Math.abs(hash).toString(36).slice(0, 10)}`;
}

function extractGoogleSheetInfo(raw: string): { id: string; accountPrefix: string } | null {
  const cleaned = raw.trim();
  const match = cleaned.match(/\/spreadsheets(\/u\/\d+)?\/d\/([a-zA-Z0-9_-]+)/i);
  if (match) {
    return {
      id: match[2],
      accountPrefix: match[1] ?? '',
    };
  }
  const fallback = cleaned.match(/\/d\/([a-zA-Z0-9_-]{20,})/i);
  if (fallback) {
    return { id: fallback[1], accountPrefix: '' };
  }
  if (/^[a-zA-Z0-9_-]{25,}$/.test(cleaned)) {
    return { id: cleaned, accountPrefix: '' };
  }
  return null;
}

function appendCurrency(val: string, defaultHint: 'USD' | 'IQD' | null = null): string {
  const v = val.trim();
  if (!v) return '';
  // Explicit currency marker already present
  if (/\$|€|د\.?\s*ع|دينار|عراقي|\biqd\b|\busd\b/i.test(v)) return v;
  const numeric = Number(v.replace(/,/g, ''));
  if (!Number.isNaN(numeric) && numeric > 0) {
    if (numeric >= 50000) return `${v} د.ع`;
    if (defaultHint === 'USD') return `${v}$`;
    if (defaultHint === 'IQD') return `${v} د.ع`;
  }
  return v;
}

function parseRowsToGroups(
  rows: string[][],
  destinationLabel: string,
  sheetKey: string
): SeededGroupItem[] {
  if (rows.length < 2) return [];

  let headerIdx = -1;
  for (let i = 0; i < Math.min(rows.length, 20); i += 1) {
    const joined = (rows[i] || []).join(' ').toLowerCase();
    if (
      joined.includes('فندق') ||
      joined.includes('البيع') ||
      joined.includes('التسديد') ||
      joined.includes('مبيع') ||
      joined.includes('hotel')
    ) {
      headerIdx = i;
      break;
    }
  }
  // Never guess columns on arbitrary sheets (like seat maps or ticket tables) without a real hotel/price header
  if (headerIdx < 0) return [];
  const startRow = headerIdx + 1;
  const headers = rows[headerIdx].map((h) => cleanInline(h).toLowerCase());

  const findCol = (keywords: string[], fallback: number) => {
    const idx = headers.findIndex((h) => keywords.some((kw) => h.includes(kw)));
    return idx >= 0 ? idx : fallback;
  };

  const colFlightIdx = findCol(['تاريخ السفر', 'الطيران', 'flight', 'الرحلة'], 0);
  const colHotelIdx = findCol(['اسم الفندق', 'الفندق', 'فندق', 'hotel'], 1);
  const colDaysIdx = findCol(['عدد الايام', 'الأيام', 'الليالي', 'ليالي', 'days', 'nights'], 2);
  const colSellIdx = findCol(['البيع', 'المبيع', 'بيع', 'مبيع', 'sell'], 3);
  const colSettleIdx = findCol(['التسديد', 'تسديد', 'net', 'settle'], 4);
  const colChildIdx = findCol(['الطفل بدون', 'طفل بدون', 'child'], 5);
  const colInfantIdx = findCol(['رضيع', 'الرضيع', 'infant'], 6);
  const colSingleIdx = findCol(['السنكل', 'سنكل', 'single'], 7);
  const colNotesIdx = findCol(['ملاحظات', 'ملاحظة', 'الموقع', 'notes'], 8);

  const dest = destinationLabel.trim() || 'كروب سياحي';
  const destShort = dest.includes('·') ? dest.split('·').pop()?.trim() || dest : dest;
  const slug = safeDocSlug(sheetKey, 'grp');

  let currentFlight = '';
  const buckets: Array<{
    hotelLines: string[];
    flight: string;
    notes: string;
    packages: Array<{
      days: string;
      sell: string;
      settle: string;
      childNoSvc: string;
      infant: string;
      single: string;
    }>;
  }> = [];
  let current: (typeof buckets)[number] | null = null;

  for (let i = startRow; i < rows.length; i += 1) {
    const r = rows[i] || [];
    const joinedLine = r.join(' ');
    if (!cleanInline(joinedLine)) continue;

    // Skip obvious visa rows inside a mixed sheet
    const firstNonEmpty = cleanInline(r[colHotelIdx] || r[0] || '');
    if (/^(فيزا|تأشيرة|visa)\b/i.test(firstNonEmpty)) {
      continue;
    }

    const flightCell = cleanWs(r[colFlightIdx] ?? '');
    if (flightCell && !/@/.test(flightCell) && flightCell.length > 3) {
      currentFlight = fixTypos(flightCell);
    }

    const hotelRaw = cleanWs(r[colHotelIdx] ?? '');
    const hotelTrim = hotelRaw.replace(/^[-–—._\s]+$/, '').trim();
    if (hotelTrim && !/@/.test(hotelTrim) && !/للتثبيت الرجاء/.test(hotelTrim)) {
      if (current) buckets.push(current);
      current = {
        hotelLines: hotelTrim.split('\n').map((ln) => fixTypos(ln)),
        flight: currentFlight,
        notes: fixTypos(cleanWs(r[colNotesIdx] ?? '')),
        packages: [],
      };
    }

    const daysRaw = fixTypos(cleanInline(r[colDaysIdx] ?? ''));
    const sellRaw = cleanInline(r[colSellIdx] ?? '');
    const settleRaw = cleanInline(r[colSettleIdx] ?? '');
    const isHeaderEcho =
      settleRaw === 'تسديد' ||
      settleRaw === 'التسديد' ||
      sellRaw === 'مبيع' ||
      sellRaw === 'البيع' ||
      sellRaw === 'المبيع';
    if (current && !isHeaderEcho && (daysRaw || sellRaw || settleRaw)) {
      if (daysRaw || sellRaw || settleRaw) {
        current.packages.push({
          days: daysRaw || 'الباقة الأساسية',
          sell: sellRaw,
          settle: settleRaw,
          childNoSvc: cleanInline(r[colChildIdx] ?? ''),
          infant: cleanInline(r[colInfantIdx] ?? ''),
          single: cleanInline(r[colSingleIdx] ?? ''),
        });
      }
    }
  }
  if (current) buckets.push(current);

  const hasArabic = (s: string) => /[\u0600-\u06FF]/.test(s);

  return buckets.slice(0, 80).map((b, idx) => {
    const enParts: string[] = [];
    const arParts: string[] = [];
    for (const ln of b.hotelLines) {
      if (!hasArabic(ln) && arParts.length === 0) {
        enParts.push(ln);
      } else {
        arParts.push(ln);
      }
    }
    const hotelName = (enParts.length > 0 ? enParts.join(' ') : b.hotelLines[0]).slice(0, 135);
    const starMatch = b.hotelLines.join(' ').match(/([345]\s*نجوم)/);
    const starTxt = starMatch ? ` (${starMatch[1]})` : '';
    const title = `${destShort} — ${hotelName}${starTxt}`.slice(0, 135);

    const first = b.packages[0] ?? {
      days: '',
      sell: '',
      settle: '',
      childNoSvc: '',
      infant: '',
      single: '',
    };

    const extraLines: string[] = [];
    if (b.flight) {
      const compactFlight = b.flight
        .split('\n')
        .filter((l) => !/@/.test(l))
        .slice(0, 24)
        .join(' · ');
      if (compactFlight) extraLines.push(compactFlight);
    }
    const headerJoined = headers.join(' ');
    const headerCurrencyHint: 'USD' | 'IQD' | null =
      /\$|دولار|\busd\b/i.test(headerJoined)
        ? 'USD'
        : /د\.?\s*ع|دينار|عراقي|\biqd\b/i.test(headerJoined)
        ? 'IQD'
        : null;
    if (b.packages.length > 0) {
      extraLines.push('خيارات المدد والأسعار (البالغ / الطفل مع خدمات):');
      for (const p of b.packages) {
        const sTxt = p.sell ? appendCurrency(p.sell, headerCurrencyHint) : '—';
        const sgTxt = p.single ? ` (سنكل +${appendCurrency(p.single, headerCurrencyHint)})` : '';
        extraLines.push(`• ${p.days}: ${sTxt}${sgTxt}`);
      }
      if (first.childNoSvc) extraLines.push(`الطفل بدون خدمات (2–6 سنة): ${appendCurrency(first.childNoSvc, headerCurrencyHint)}`);
      if (first.infant) extraLines.push(`الرضيع: ${appendCurrency(first.infant, headerCurrencyHint)}`);
    }

    const noteParts: string[] = [];
    if (arParts.length > 0) noteParts.push(arParts.join(' · '));
    if (b.notes) noteParts.push(b.notes);

    const sellDisp = appendCurrency(first.sell, headerCurrencyHint).slice(0, 78);
    const settleDisp = appendCurrency(first.settle, headerCurrencyHint).slice(0, 78);
    const singleDisp = first.single ? `+${appendCurrency(first.single, headerCurrencyHint)}`.slice(0, 78) : '';

    return {
      id: `grp_${slug}_${String(idx + 1).padStart(2, '0')}`.slice(0, 64),
      title,
      destination: dest.slice(0, 118),
      days: b.packages.length > 1 ? `عدة مدد (${b.packages.length})` : first.days.slice(0, 78),
      hotelName,
      hotelLocationUrl: '',
      extraTours: extraLines.join('\n').replace(/\S+@\S+\.\S+/g, '').trim().slice(0, 2450),
      notes: noteParts.join('\n').replace(/\S+@\S+\.\S+/g, '').trim().slice(0, 1950),
      adminCost: '',
      settlement: settleDisp,
      selling: sellDisp,
      single: singleDisp,
      traveler: sellDisp,
      travelerSingle: singleDisp,
    };
  });
}

export function GroupImportModal({
  open,
  branding,
  importing,
  defaultSource = 'safari',
  onClose,
  onImport,
}: GroupImportModalProps) {
  const { t } = useLanguage();
  const [source, setSource] = useState<GroupSourceId>(defaultSource);
  const [tab, setTab] = useState<'workbook' | 'istanbul'>('workbook');
  const [fileName, setFileName] = useState('');
  const [sheetUrl, setSheetUrl] = useState('');
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [directDownloadUrl, setDirectDownloadUrl] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [sheetPacks, setSheetPacks] = useState<ParsedSheetPack[]>([]);
  const [selectedSheets, setSelectedSheets] = useState<Record<string, boolean>>({});
  const [parseError, setParseError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const sourceMeta = getGroupSourceMeta(source);

  useEffect(() => {
    if (open) {
      setSource(defaultSource);
    }
  }, [open, defaultSource]);

  const parsedSheetInfo = useMemo(() => extractGoogleSheetInfo(sheetUrl), [sheetUrl]);
  const parsedSheetId = parsedSheetInfo?.id ?? null;
  const computedDownloadUrl = parsedSheetInfo
    ? `https://docs.google.com/spreadsheets${parsedSheetInfo.accountPrefix}/d/${parsedSheetInfo.id}/export?format=xlsx`
    : '';

  const selectedItems = useMemo(() => {
    const all: SeededGroupItem[] = [];
    for (const pack of sheetPacks) {
      if (!pack.skippedAsVisa && selectedSheets[pack.sheetName]) {
        for (const item of pack.items) {
          // Ensure ID uniquely matches chosen Excel source so Safari & Al-Nokhba never overwrite each other
          const baseSlug = item.id.replace(/^grp_(safari_|nokhba_)?/, '');
          all.push({
            ...item,
            id: `${sourceMeta.idPrefix}${baseSlug}`.slice(0, 64),
          });
        }
      }
    }
    return all;
  }, [selectedSheets, sheetPacks, sourceMeta.idPrefix]);

  if (!open) return null;

  const parseWorkbookBuffer = (buffer: ArrayBuffer, sourceName: string) => {
    const workbook = XLSX.read(buffer, { type: 'array' });
    const packs: ParsedSheetPack[] = [];
    const initialSelected: Record<string, boolean> = {};

    for (const sheetName of workbook.SheetNames) {
      const ignoredReason = getIgnoredSheetReason(sheetName);
      if (ignoredReason) {
        packs.push({
          sheetName,
          destination: ignoredReason,
          items: [],
          skippedAsVisa: true,
        });
        continue;
      }
      const ws = workbook.Sheets[sheetName];
      const aoa = XLSX.utils.sheet_to_json<string[]>(ws, {
        header: 1,
        defval: '',
        raw: false,
      });
      const destination = normalizeSheetDestination(
        workbook.SheetNames.length === 1
          ? sourceName.replace(/\.(xlsx|xls|csv)$/i, '')
          : sheetName
      );
      const items = parseRowsToGroups(aoa, destination, sheetName);
      packs.push({
        sheetName,
        destination,
        items,
        skippedAsVisa: false,
      });
      if (items.length > 0) {
        initialSelected[sheetName] = true;
      }
    }

    setSheetPacks(packs);
    setSelectedSheets(initialSelected);
    if (packs.every((p) => p.items.length === 0)) {
      setParseError(
        t(
          'لم يتم العثور على صفوف فنادق مطابقة في الملف. تأكد من رفع ملف الإكسل الأصلي (.xlsx) أو ملف CSV.',
          'No matching hotel rows found. Make sure you upload the original .xlsx Excel workbook or CSV.'
        )
      );
    }
  };

  const handleFetchFromUrl = async () => {
    if (!parsedSheetId || !computedDownloadUrl) {
      setParseError(
        t(
          'الصق رابط Google Sheets كامل (يحتوي على /spreadsheets/d/...).',
          'Paste a full Google Sheets link containing /spreadsheets/d/...'
        )
      );
      return;
    }
    setParseError('');
    setDirectDownloadUrl(computedDownloadUrl);
    setFetchingUrl(true);
    try {
      const res = await fetch(computedDownloadUrl, { redirect: 'follow' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('text/html')) {
        throw new Error('AUTH_HTML');
      }
      const buffer = await res.arrayBuffer();
      setFileName('Google Sheets (.xlsx)');
      parseWorkbookBuffer(buffer, 'Google Sheets');
    } catch {
      setParseError(
        t(
          'المتصفح منع الجلب المباشر من Google Sheets. اضغط زر «تنزيل ملف الإكسل كامل (.xlsx)» بالأسفل حتى ينزل عندك كل الدول بملف واحد، وبعدها ارفعه بالمربع الجوه.',
          'Direct fetch was blocked by Google Sheets/CORS. Click "Download Full Excel (.xlsx)" below, then upload the downloaded file.'
        )
      );
    } finally {
      setFetchingUrl(false);
    }
  };

  const handleCopyDownloadUrl = async () => {
    if (!computedDownloadUrl) return;
    try {
      await navigator.clipboard.writeText(computedDownloadUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleFileChange = (file: File | null) => {
    if (!file) return;
    setParseError('');
    setDirectDownloadUrl('');
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        parseWorkbookBuffer(reader.result as ArrayBuffer, file.name);
      } catch {
        setParseError(
          t('تعذّر قراءة الملف. تأكد أنه بصيغة Excel (.xlsx / .xls) أو CSV.', 'Could not read file. Use .xlsx, .xls, or .csv.')
        );
      }
    };
    reader.readAsArrayBuffer(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl dark:bg-[#101c30]">
        {/* Header */}
        <div
          className="flex items-center justify-between gap-3 px-5 py-4 text-white"
          style={{ backgroundColor: branding.primaryColor }}
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
              <FileSpreadsheet className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold">
                {t('استيراد ملف الإكسل الكامل (كل الدول)', 'Import Full Excel Workbook (All Countries)')}
              </h2>
              <p className="text-[11px] text-white/75">
                {t(
                  'يقرأ كل أوراق ملف الإكسل (اسطنبول، بيروت، دبي...)، يرتب كل دولة وحدها، ويهمل الفيزا تلقائياً.',
                  'Reads all Excel sheets (Istanbul, Beirut, Dubai...), separates every country, and skips Visa tabs.'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('إغلاق', 'Close')}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Source Picker + Tabs */}
        <div className="flex flex-col gap-2.5 border-b border-slate-200 bg-slate-50 px-5 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300">
              {t('اسم ملف الإكسل:', 'Excel Source:')}
            </span>
            <div className="inline-flex rounded-xl bg-slate-200/80 p-1 dark:bg-slate-800">
              {GROUP_SOURCES.map((src) => (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => setSource(src.id)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                    source === src.id
                      ? 'brand-primary-bg text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {t(src.labelAr, src.labelEn)}
                </button>
              ))}
            </div>
          </div>

          <div className="inline-flex self-start rounded-xl bg-slate-200/70 p-1 sm:self-auto dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setTab('workbook')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                tab === 'workbook'
                  ? 'bg-white text-[#082653] shadow-xs dark:bg-[#101c30] dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>{t('رفع إكسل (.xlsx)', 'Upload .xlsx')}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('istanbul')}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                tab === 'istanbul'
                  ? 'bg-white text-[#082653] shadow-xs dark:bg-[#101c30] dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t(
                `اسطنبول الجاهزة (${ISTANBUL_GROUPS_SEED.length})`,
                `Istanbul Ready (${ISTANBUL_GROUPS_SEED.length})`
              )}
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {tab === 'workbook' ? (
            <div className="space-y-4">
              {/* Direct Google Sheets Link Input */}
              <div className="space-y-2.5 rounded-2xl border border-sky-200 bg-sky-50/70 p-4 dark:border-sky-900/60 dark:bg-sky-950/25">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#082653] dark:text-sky-200">
                  <Link2 className="h-4 w-4 shrink-0 text-sky-700 dark:text-sky-400" />
                  <span>
                    {t(
                      'الصق رابط كوكل شيت (Google Sheets) مباشر هنا:',
                      'Paste your Google Sheets link directly here:'
                    )}
                  </span>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    inputMode="url"
                    dir="ltr"
                    value={sheetUrl}
                    onChange={(e) => {
                      setSheetUrl(e.target.value);
                      setParseError('');
                      setDirectDownloadUrl('');
                    }}
                    placeholder="https://docs.google.com/spreadsheets/d/..."
                    className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-slate-800 outline-none transition focus:border-[#082653] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={fetchingUrl || !parsedSheetId}
                    onClick={() => void handleFetchFromUrl()}
                    className="brand-primary-bg inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold text-white transition hover:opacity-90 disabled:opacity-50"
                  >
                    {fetchingUrl ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Layers className="h-3.5 w-3.5" />
                    )}
                    <span>{t('جلب كل الدول', 'Fetch All Tabs')}</span>
                  </button>
                </div>

                {computedDownloadUrl ? (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <a
                      href={computedDownloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-extrabold text-emerald-700 transition hover:bg-emerald-50 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300 dark:hover:bg-emerald-950/40"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{t('تنزيل ملف الإكسل كامل (.xlsx)', 'Download Full Excel (.xlsx)')}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleCopyDownloadUrl()}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>
                        {copiedUrl
                          ? t('تم نسخ رابط التنزيل', 'Download link copied')
                          : t('نسخ رابط التنزيل', 'Copy download link')}
                      </span>
                    </button>
                  </div>
                ) : null}

                <p className="text-[11px] leading-5 text-slate-600 dark:text-slate-400">
                  {t(
                    'مجرد تلصق الرابط يجهّزلك زر ينزّل كل الدول (اسطنبول، بيروت، دبي...) بملف إكسل واحد كامل.',
                    'Pasting the link generates a 1-click download for all tabs as a single .xlsx workbook.'
                  )}
                </p>
              </div>

              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center transition hover:border-[#082653]/50 hover:bg-slate-100/70 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-sky-400/50"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#082653]/10 text-[#082653] dark:bg-sky-900/40 dark:text-sky-300">
                  <Upload className="h-6 w-6" />
                </span>
                <div className="text-sm font-extrabold text-[#082653] dark:text-white">
                  {fileName || t('اضغط لاختيار ملف الإكسل الأصلي (.xlsx) أو CSV', 'Click to pick your original .xlsx Excel or CSV file')}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {t(
                    'ارفع ملف الإكسل الأصلي كامل (مو بس CSV) حتى يستخرج كل الدول دفعة وحدة: اسطنبول، بيروت، دبي، والباقي.',
                    'Upload the original .xlsx workbook (not just CSV) so all country tabs import at once.'
                  )}
                </div>
              </button>

              {parseError ? (
                <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                  <div>{parseError}</div>
                  {directDownloadUrl ? (
                    <a
                      href={directDownloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-emerald-700"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{t('تنزيل ملف الإكسل كامل (.xlsx) الآن', 'Download Full Excel (.xlsx) Now')}</span>
                    </a>
                  ) : null}
                </div>
              ) : null}

              {sheetPacks.length > 0 ? (
                <div className="space-y-2.5">
                  <div className="text-xs font-extrabold text-[#082653] dark:text-white">
                    {t(
                      `الأقسام المكتشفة داخل الملف (${sheetPacks.length}):`,
                      `Detected sheets in workbook (${sheetPacks.length}):`
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {sheetPacks.map((pack) => {
                      if (pack.skippedAsVisa) {
                        return (
                          <div
                            key={pack.sheetName}
                            className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-100/70 px-3.5 py-2.5 text-xs text-slate-400 line-through dark:border-slate-800 dark:bg-slate-900/60"
                          >
                            <span>{pack.sheetName}</span>
                            <span className="no-underline text-[10px] font-bold">
                              {pack.destination}
                            </span>
                          </div>
                        );
                      }
                      const checked = Boolean(selectedSheets[pack.sheetName]);
                      return (
                        <label
                          key={pack.sheetName}
                          className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 transition ${
                            checked && pack.items.length > 0
                              ? 'border-emerald-300 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-950/30'
                              : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900/40'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={pack.items.length === 0}
                              onChange={(e) =>
                                setSelectedSheets((prev) => ({
                                  ...prev,
                                  [pack.sheetName]: e.target.checked,
                                }))
                              }
                              className="h-4 w-4 rounded accent-[#082653]"
                            />
                            <div className="min-w-0">
                              <div className="truncate text-xs font-extrabold text-[#082653] dark:text-white">
                                {pack.destination}
                              </div>
                              <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                                {t(`ورقة: ${pack.sheetName}`, `Sheet: ${pack.sheetName}`)}
                              </div>
                            </div>
                          </div>
                          <span className="tabular-nums shrink-0 rounded-lg bg-white px-2 py-1 text-[11px] font-extrabold text-[#082653] shadow-2xs dark:bg-slate-800 dark:text-sky-300">
                            {pack.items.length}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <>
              <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs leading-6 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <div>
                  {t(
                    'الـ 36 فندقاً الجاهزة لإسطنبول من الملف السابق (فقط ورقة اسطنبول وصلتني سابقاً بصيغة CSV — لإضافة بيروت ودبي وباقي الدول استخدم التبويب الأول وارفع ملف الإكسل الأصلي .xlsx).',
                    'The 36 ready Istanbul hotels from your previous CSV upload (to add Beirut, Dubai & all other countries, switch to the first tab and upload the original .xlsx workbook).'
                  )}
                </div>
              </div>

              <div className="max-h-72 overflow-auto rounded-xl border border-slate-200 dark:border-slate-700">
                <table className="w-full text-start text-xs">
                  <thead className="sticky top-0 bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    <tr>
                      <th className="px-3 py-2 text-start">#</th>
                      <th className="px-3 py-2 text-start">{t('الكروب / الفندق', 'Group / Hotel')}</th>
                      <th className="px-3 py-2 text-start">{t('تسديد (4 أيام)', 'Settle (4D)')}</th>
                      <th className="px-3 py-2 text-start">{t('مبيع (4 أيام)', 'Selling (4D)')}</th>
                      <th className="px-3 py-2 text-start">{t('سنكل', 'Single')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {ISTANBUL_GROUPS_SEED.map((item, idx) => (
                      <tr key={item.id} className="text-slate-700 dark:text-slate-200">
                        <td className="tabular-nums px-3 py-2 text-slate-400">{idx + 1}</td>
                        <td className="px-3 py-2 font-bold text-[#082653] dark:text-white">
                          {item.title}
                        </td>
                        <td dir="ltr" className="tabular-nums px-3 py-2 font-semibold text-sky-700 dark:text-sky-400">
                          {item.settlement}
                        </td>
                        <td dir="ltr" className="tabular-nums px-3 py-2 font-bold text-emerald-700 dark:text-emerald-400">
                          {item.selling}
                        </td>
                        <td dir="ltr" className="tabular-nums px-3 py-2 text-slate-600 dark:text-slate-300">
                          {item.single}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900/60">
          <button
            type="button"
            onClick={onClose}
            disabled={importing}
            className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {t('إلغاء', 'Cancel')}
          </button>
          {tab === 'istanbul' ? (
            <button
              type="button"
              disabled={importing}
              onClick={() => void onImport(ISTANBUL_GROUPS_SEED)}
              className="brand-primary-bg inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-extrabold text-white transition hover:opacity-90 disabled:opacity-60"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>
                {importing
                  ? t('جارٍ الاستيراد...', 'Importing...')
                  : t(
                      `استيراد ${ISTANBUL_GROUPS_SEED.length} كروب اسطنبول الآن`,
                      `Import ${ISTANBUL_GROUPS_SEED.length} Istanbul Groups`
                    )}
              </span>
            </button>
          ) : (
            <button
              type="button"
              disabled={importing || selectedItems.length === 0}
              onClick={() => void onImport(selectedItems)}
              className="brand-primary-bg inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-extrabold text-white transition hover:opacity-90 disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              <span>
                {importing
                  ? t('جارٍ الاستيراد...', 'Importing...')
                  : t(
                      `استيراد ${selectedItems.length} كروب إلى «${sourceMeta.labelAr}»`,
                      `Import ${selectedItems.length} groups to ${sourceMeta.labelEn}`
                    )}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
