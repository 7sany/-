import { useMemo, useRef, useState } from 'react';
import { CheckCircle2, FileSpreadsheet, Upload, X } from 'lucide-react';
import type { BrandingSettings } from '../lib/constants';
import { ISTANBUL_GROUPS_SEED, type SeededGroupItem } from '../lib/istanbulGroupsSeed';
import { useLanguage } from '../lib/i18n';

interface GroupImportModalProps {
  open: boolean;
  branding: BrandingSettings;
  importing: boolean;
  onClose: () => void;
  onImport: (items: SeededGroupItem[]) => Promise<void>;
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function cleanWs(val: string): string {
  return val
    .replace(/[\u2066\u2069\u200e\u200f\r]/g, '')
    .split('\n')
    .map((ln) => ln.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

function cleanInline(val: string): string {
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

function slugId(input: string, fallbackIdx: number): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return cleaned || `grp_${fallbackIdx}`;
}

function parseAgencyCsvToGroups(
  csvText: string,
  destinationLabel: string
): SeededGroupItem[] {
  const rows = parseCsvRows(csvText.replace(/^\uFEFF/, ''));
  if (rows.length < 2) return [];

  // Find header row dynamically (contains فندق / hotel or تسديد / بيع)
  let headerIdx = -1;
  for (let i = 0; i < Math.min(rows.length, 15); i += 1) {
    const joined = rows[i].join(' ').toLowerCase();
    if (joined.includes('فندق') || joined.includes('البيع') || joined.includes('التسديد') || joined.includes('hotel')) {
      headerIdx = i;
      break;
    }
  }
  const startRow = headerIdx >= 0 ? headerIdx + 1 : 0;

  // Detect if file has a header mapping
  const headers = headerIdx >= 0 ? rows[headerIdx].map((h) => cleanInline(h).toLowerCase()) : [];
  const findCol = (keywords: string[], fallback: number) => {
    const idx = headers.findIndex((h) => keywords.some((kw) => h.includes(kw)));
    return idx >= 0 ? idx : fallback;
  };

  const colFlightIdx = findCol(['تاريخ السفر', 'الطيران', 'flight'], 0);
  const colHotelIdx = findCol(['فندق', 'hotel'], 1);
  const colDaysIdx = findCol(['عدد الايام', 'الأيام', 'ليالي', 'days'], 2);
  const colSellIdx = findCol(['البيع', 'المبيع', 'sell'], 3);
  const colSettleIdx = findCol(['التسديد', 'تسديد', 'settle'], 4);
  const colChildIdx = findCol(['الطفل بدون', 'طفل بدون', 'child'], 5);
  const colInfantIdx = findCol(['رضيع', 'الرضيع', 'infant'], 6);
  const colSingleIdx = findCol(['السنكل', 'سنكل', 'single'], 7);
  const colNotesIdx = findCol(['ملاحظات', 'notes'], 8);

  const dest = destinationLabel.trim() || 'كروب سياحي';
  const destShort = dest.split('·').pop()?.trim() || dest;
  const destSlug = slugId(destShort, 0);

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
    const r = rows[i];
    const joinedLine = r.join(' ');
    // Explicitly skip Visa rows/sections
    if (/^\s*(فيزا|تأشيرة|visa)\b/i.test(cleanInline(r[colHotelIdx] || r[0] || ''))) {
      continue;
    }
    if (!cleanInline(joinedLine)) continue;

    const flightCell = cleanWs(r[colFlightIdx] ?? '');
    if (flightCell && !/@/.test(flightCell)) {
      currentFlight = fixTypos(flightCell);
    }

    const hotelRaw = cleanWs(r[colHotelIdx] ?? '');
    if (hotelRaw) {
      if (current) buckets.push(current);
      current = {
        hotelLines: hotelRaw.split('\n').map((ln) => fixTypos(ln)),
        flight: currentFlight,
        notes: fixTypos(cleanWs(r[colNotesIdx] ?? '')),
        packages: [],
      };
    }

    const daysRaw = fixTypos(cleanInline(r[colDaysIdx] ?? ''));
    if (current && daysRaw) {
      current.packages.push({
        days: daysRaw,
        sell: cleanInline(r[colSellIdx] ?? ''),
        settle: cleanInline(r[colSettleIdx] ?? ''),
        childNoSvc: cleanInline(r[colChildIdx] ?? ''),
        infant: cleanInline(r[colInfantIdx] ?? ''),
        single: cleanInline(r[colSingleIdx] ?? ''),
      });
    }
  }
  if (current) buckets.push(current);

  const hasArabic = (s: string) => /[\u0600-\u06FF]/.test(s);
  const appendCurrency = (val: string) => {
    const v = val.trim();
    if (!v) return '';
    // Keep USD/IQD explicit if already present; large comma integers default to IQD
    if (/[$€د.عiqdusd]/i.test(v)) return v;
    if (/^\d{1,3}(,\d{3})+/.test(v) && Number(v.replace(/,/g, '')) >= 10000) {
      return `${v} د.ع`;
    }
    return v;
  };

  return buckets.slice(0, 60).map((b, idx) => {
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

    const first = b.packages[0] ?? { days: '', sell: '', settle: '', childNoSvc: '', infant: '', single: '' };
    const extraLines: string[] = [];
    if (b.flight) {
      const compactFlight = b.flight
        .split('\n')
        .filter((l) => !/@/.test(l))
        .slice(0, 6)
        .join(' · ');
      if (compactFlight) extraLines.push(compactFlight);
    }
    if (b.packages.length > 0) {
      extraLines.push('خيارات المدد والأسعار (البالغ / الطفل مع خدمات):');
      for (const p of b.packages) {
        const sTxt = p.sell ? appendCurrency(p.sell) : '—';
        const sgTxt = p.single ? ` (سنكل +${appendCurrency(p.single)})` : '';
        extraLines.push(`• ${p.days}: ${sTxt}${sgTxt}`);
      }
      if (first.childNoSvc) extraLines.push(`الطفل بدون خدمات (2–6 سنة): ${appendCurrency(first.childNoSvc)}`);
      if (first.infant) extraLines.push(`الرضيع: ${appendCurrency(first.infant)}`);
    }

    const noteParts: string[] = [];
    if (arParts.length > 0) noteParts.push(arParts.join(' · '));
    if (b.notes) noteParts.push(b.notes);

    const sellDisp = appendCurrency(first.sell).slice(0, 78);
    const settleDisp = appendCurrency(first.settle).slice(0, 78);
    const singleDisp = first.single ? `+${appendCurrency(first.single)}`.slice(0, 78) : '';

    return {
      id: `imp_${destSlug}_${String(idx + 1).padStart(2, '0')}`.slice(0, 64),
      title,
      destination: dest.slice(0, 118),
      days: b.packages.length > 1 ? `عدة مدد (${b.packages.length})` : first.days.slice(0, 78),
      hotelName,
      hotelLocationUrl: '',
      extraTours: extraLines.join('\n').slice(0, 2450),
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
  onClose,
  onImport,
}: GroupImportModalProps) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<'istanbul' | 'csv'>('istanbul');
  const [csvText, setCsvText] = useState('');
  const [destination, setDestination] = useState('');
  const [fileName, setFileName] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const parsedCsv = useMemo(() => {
    if (!csvText.trim()) return [];
    return parseAgencyCsvToGroups(csvText, destination);
  }, [csvText, destination]);

  if (!open) return null;

  const handleFileChange = (file: File | null) => {
    if (!file) return;
    setFileName(file.name);
    if (!destination.trim()) {
      const base = file.name.replace(/\.(csv|tsv|txt)$/i, '').replace(/[_-]+/g, ' ').trim();
      setDestination(base);
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setCsvText(text);
    };
    reader.readAsText(file, 'UTF-8');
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
                {t('استيراد الكروبات من ملف الإكسل / CSV', 'Import Groups from Excel / CSV')}
              </h2>
              <p className="text-[11px] text-white/75">
                {t(
                  'تُحفظ أسعار التسديد بشكل مخفي للإدارة والشركات المعتمدة فقط — وتُهمل صفوف الفيزا تلقائياً.',
                  'Settlement prices stay hidden for admins and approved partners only — visa rows are skipped.'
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

        {/* Tabs */}
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-2.5 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="inline-flex rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setTab('istanbul')}
              className={`cursor-pointer rounded-lg px-4 py-1.5 text-xs font-bold transition ${
                tab === 'istanbul'
                  ? 'bg-white text-[#082653] shadow-xs dark:bg-[#101c30] dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t(
                `باقة اسطنبول الجاهزة (${ISTANBUL_GROUPS_SEED.length})`,
                `Istanbul Sheet (${ISTANBUL_GROUPS_SEED.length})`
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab('csv')}
              className={`cursor-pointer rounded-lg px-4 py-1.5 text-xs font-bold transition ${
                tab === 'csv'
                  ? 'bg-white text-[#082653] shadow-xs dark:bg-[#101c30] dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t('رفع CSV لدولة أخرى', 'Upload Another Country CSV')}
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {tab === 'istanbul' ? (
            <>
              <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs leading-6 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <div>
                  {t(
                    'تم تنظيف وترتيب الـ 36 فندقاً بالكامل من الملف الذي أرسلته (طيران فلاي بغداد IF-IST · كل مدد 4 إلى 15 يوم · أسعار المبيع والتسديد والسنكل والرضيع بالدينار · مع حذف إيميل المورّد الداخلي). اضغط زر الاستيراد لإضافتها كلها دفعة واحدة بدون تكرار.',
                    'All 36 hotels from your uploaded sheet are cleaned and ready (Fly Baghdad IF-IST · 4–15 day options · exact IQD selling, settlement, single & infant rates · internal supplier email removed). Click Import to add them all at once.'
                  )}
                </div>
              </div>

              <div className="max-h-80 overflow-auto rounded-xl border border-slate-200 dark:border-slate-700">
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
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    {t('اسم الدولة / الوجهة', 'Country / Destination')}
                  </label>
                  <input
                    type="text"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder={t('مثلاً: جورجيا · تبليسي', 'e.g., Georgia · Tbilisi')}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-[#5479ac] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    {t('اختيار ملف CSV من الجهاز', 'Choose CSV File')}
                  </label>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-xs font-bold text-[#082653] transition hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-sky-300"
                  >
                    <Upload className="h-4 w-4" />
                    <span className="truncate">
                      {fileName || t('اضغط لاختيار ملف .csv', 'Click to choose .csv file')}
                    </span>
                  </button>
                </div>
              </div>

              {parsedCsv.length > 0 ? (
                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
                    {t(
                      `تم استخراج ${parsedCsv.length} فندق/كروب بنجاح (جاهز للاستيراد):`,
                      `Extracted ${parsedCsv.length} groups (ready to import):`
                    )}
                  </div>
                  <div className="max-h-56 overflow-auto rounded-xl border border-slate-200 dark:border-slate-700">
                    <table className="w-full text-start text-xs">
                      <thead className="sticky top-0 bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        <tr>
                          <th className="px-3 py-1.5 text-start">#</th>
                          <th className="px-3 py-1.5 text-start">{t('العنوان', 'Title')}</th>
                          <th className="px-3 py-1.5 text-start">{t('تسديد', 'Settlement')}</th>
                          <th className="px-3 py-1.5 text-start">{t('مبيع', 'Selling')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {parsedCsv.map((item, idx) => (
                          <tr key={item.id} className="text-slate-700 dark:text-slate-200">
                            <td className="tabular-nums px-3 py-1.5 text-slate-400">{idx + 1}</td>
                            <td className="px-3 py-1.5 font-bold">{item.title}</td>
                            <td dir="ltr" className="tabular-nums px-3 py-1.5">{item.settlement || '—'}</td>
                            <td dir="ltr" className="tabular-nums px-3 py-1.5">{item.selling || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400">
                  {t(
                    'من ملف الإكسل أو Google Sheets احفظ ورقة كل دولة بصيغة CSV وارفعها هنا لتُضاف كلها تلقائياً.',
                    'Export each country tab from Excel or Google Sheets as CSV and upload it here to import all packages automatically.'
                  )}
                </div>
              )}
            </div>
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
              disabled={importing || parsedCsv.length === 0}
              onClick={() => void onImport(parsedCsv)}
              className="brand-primary-bg inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-extrabold text-white transition hover:opacity-90 disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              <span>
                {importing
                  ? t('جارٍ الاستيراد...', 'Importing...')
                  : t(`استيراد ${parsedCsv.length} كروب`, `Import ${parsedCsv.length} Groups`)}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
