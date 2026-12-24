import type { GroupRecord } from './constants';

export type GroupSourceId = 'safari' | 'nokhba';

export interface GroupSourceMeta {
  id: GroupSourceId;
  labelAr: string;
  labelEn: string;
  shortAr: string;
  shortEn: string;
  idPrefix: string;
}

export const GROUP_SOURCES: GroupSourceMeta[] = [
  {
    id: 'safari',
    labelAr: 'اكسل سفاري',
    labelEn: 'Safari Excel',
    shortAr: 'سفاري',
    shortEn: 'Safari',
    idPrefix: 'grp_safari_',
  },
  {
    id: 'nokhba',
    labelAr: 'اكسل رحلة النخبة',
    labelEn: 'Al-Nokhba Excel',
    shortAr: 'رحلة النخبة',
    shortEn: 'Al-Nokhba',
    idPrefix: 'grp_nokhba_',
  },
];

export function detectGroupSource(groupId: string): GroupSourceId {
  if (groupId.startsWith('grp_nokhba_') || groupId.startsWith('nokhba_')) {
    return 'nokhba';
  }
  return 'safari';
}

export function getGroupSourceMeta(source: GroupSourceId): GroupSourceMeta {
  return GROUP_SOURCES.find((s) => s.id === source) ?? GROUP_SOURCES[0];
}

export interface ClassifiedGroup {
  source: GroupSourceId;
  country: string;
  subCategory: string;
  displayTitle: string;
  isArchive: boolean;
}

export function normalizeCleanText(raw: string): string {
  return (raw || '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function hasNewYearTag(text: string): boolean {
  const n = normalizeCleanText(text);
  return (
    n.includes('راس السنه') ||
    n.includes('راس سنه') ||
    n.includes('new year') ||
    n.includes('nye')
  );
}

export function isNonGroupNoise(g: GroupRecord): boolean {
  const dest = normalizeCleanText(g.destination || '');
  const title = normalizeCleanText(g.title || '');
  const days = (g.days || '').trim();
  const combined = `${dest} ${title}`;
  if (!dest || dest === '.' || dest === '-' || dest === '—') return true;
  if (/(عمولات|عموله|تامين صحي|التامين الصحي|تذاكر|حفله|حفل |كودات|قديم|ارشيف|\bopera\b)/.test(combined)) {
    return true;
  }
  const settle = normalizeCleanText(g.settlement || '');
  const sell = normalizeCleanText(g.selling || '');
  if (settle === 'تسديد' && !sell) return true;
  if (sell === 'مبيع' || sell === 'البيع') return true;
  // Catch seat-map rows accidentally imported as packages (e.g. row "C", seat "3$")
  if (/^[A-Za-z]$/.test(days) && /^\d{1,2}\$?$/.test(sell)) return true;
  return false;
}

export function classifyGroupCategory(g: GroupRecord): ClassifiedGroup {
  const source = detectGroupSource(g.id);
  const destRaw = (g.destination || '').trim();
  const titleRaw = (g.title || '').trim();
  const dest = normalizeCleanText(destRaw);
  const combined = normalizeCleanText(`${destRaw} ${titleRaw}`);
  const ny = hasNewYearTag(`${destRaw} ${titleRaw} ${g.notes || ''}`);

  // Clean ugly trailing placeholder like "شرم الشيخ — -" or "— ."
  let displayTitle = titleRaw.replace(/\s*[—\-–]\s*[-–._]*\s*$/, '').trim();
  if (!displayTitle || /^[-–._\s]+$/.test(displayTitle)) {
    const cleanHotel = (g.hotelName || '').replace(/^[-–._\s]+$/, '').trim();
    displayTitle = cleanHotel || destRaw.replace(/^[-–._\s]+$/, '').trim() || 'كروب سياحي';
  }

  // Non-group sheets (Commissions, Insurance, Concert Tickets, Old/Archive, junk ".") BEFORE country matching
  if (isNonGroupNoise(g)) {
    let sub = 'غير مصنف';
    if (combined.includes('عمول')) sub = 'عمولات طيران';
    else if (combined.includes('تامين')) sub = 'تأمين صحي';
    else if (combined.includes('تذاكر') || combined.includes('opera')) sub = 'تذاكر حفلات';
    else if (combined.includes('قديم') || combined.includes('ارشيف')) sub = 'قديم';
    return {
      source,
      country: 'أرشيف وأخرى',
      subCategory: sub,
      displayTitle,
      isArchive: true,
    };
  }

  // Events / Sports / Cruise
  if (
    combined.includes('السوبر') ||
    combined.includes('خليجي') ||
    combined.includes('كروز') ||
    combined.includes('cruise')
  ) {
    let sub = 'فعاليات ومناسبات';
    if (combined.includes('السوبر')) sub = 'كأس السوبر الإسباني';
    else if (combined.includes('خليجي')) sub = 'خليجي 27';
    else if (combined.includes('كروز') || combined.includes('cruise')) sub = 'برنامج كروز';
    return { source, country: 'فعاليات وكروز', subCategory: sub, displayTitle, isArchive: false };
  }

  // Turkey
  if (
    combined.includes('تركيا') ||
    combined.includes('اسطنبول') ||
    combined.includes('طرابزون') ||
    combined.includes('طرابزن') ||
    combined.includes('انطاليا') ||
    combined.includes('بورصه') ||
    combined.includes('istanbul') ||
    combined.includes('trabzon') ||
    combined.includes('antalya')
  ) {
    const hasIst = combined.includes('اسطنبول') || combined.includes('istanbul');
    const hasTrb =
      combined.includes('طرابزون') || combined.includes('طرابزن') || combined.includes('trabzon');
    const hasAnt = combined.includes('انطاليا') || combined.includes('antalya');
    const hasBur = combined.includes('بورصه') || combined.includes('bursa');

    let sub = 'اسطنبول';
    if (hasIst && hasTrb) sub = ny ? 'اسطنبول وطرابزون (رأس السنة)' : 'اسطنبول وطرابزون';
    else if (hasTrb) sub = ny ? 'طرابزون (رأس السنة)' : 'طرابزون فقط';
    else if (hasAnt) sub = ny ? 'أنطاليا (رأس السنة)' : 'أنطاليا';
    else if (hasBur) sub = ny ? 'بورصة (رأس السنة)' : 'بورصة';
    else if (hasIst) sub = ny ? 'اسطنبول رأس السنة' : 'اسطنبول';
    else sub = ny ? 'تركيا رأس السنة' : 'برامج تركيا';

    return { source, country: 'تركيا', subCategory: sub, displayTitle, isArchive: false };
  }

  // Egypt
  if (
    combined.includes('مصر') ||
    combined.includes('شرم') ||
    combined.includes('الغردقه') ||
    combined.includes('غردقه') ||
    combined.includes('قاهره') ||
    combined.includes('القاهره') ||
    combined.includes('sharm') ||
    combined.includes('cairo') ||
    combined.includes('hurghada')
  ) {
    let sub = 'شرم الشيخ';
    if (combined.includes('الغردقه') || combined.includes('غردقه') || combined.includes('hurghada')) {
      sub = ny ? 'الغردقة رأس السنة' : 'الغردقة';
    } else if (combined.includes('قاهره') || combined.includes('cairo')) {
      sub = ny ? 'القاهرة رأس السنة' : 'القاهرة فقط';
    } else if (combined.includes('شرم') || combined.includes('sharm')) {
      sub = ny ? 'شرم الشيخ رأس السنة' : 'شرم الشيخ';
    } else {
      sub = ny ? 'مصر رأس السنة' : 'برامج مصر';
    }
    return { source, country: 'مصر', subCategory: sub, displayTitle, isArchive: false };
  }

  // Lebanon
  if (combined.includes('لبنان') || combined.includes('بيروت') || combined.includes('beirut') || combined.includes('lebanon')) {
    return {
      source,
      country: 'لبنان',
      subCategory: ny ? 'بيروت رأس السنة' : 'بيروت',
      displayTitle,
      isArchive: false,
    };
  }

  // Oman
  if (combined.includes('عمان') || combined.includes('مسقط') || combined.includes('صلاله') || combined.includes('muscat')) {
    let sub = 'مسقط';
    if (combined.includes('بدون طيران')) sub = 'مسقط بدون طيران';
    else if (combined.includes('صلاله')) sub = 'صلالة';
    else if (ny) sub = 'مسقط رأس السنة';
    return { source, country: 'عُمان', subCategory: sub, displayTitle, isArchive: false };
  }

  // UAE
  if (
    combined.includes('امارات') ||
    combined.includes('دبي') ||
    combined.includes('ابوظبي') ||
    combined.includes('dubai') ||
    combined.includes('uae')
  ) {
    let sub = 'دبي';
    if (combined.includes('ابوظبي')) sub = 'أبوظبي';
    else if (ny) sub = 'دبي رأس السنة';
    return { source, country: 'الإمارات', subCategory: sub, displayTitle, isArchive: false };
  }

  // Georgia
  if (
    combined.includes('جورجيا') ||
    combined.includes('تبليسي') ||
    combined.includes('باتومي') ||
    combined.includes('georgia') ||
    combined.includes('tbilisi')
  ) {
    let sub = ny ? 'جورجيا رأس السنة' : 'تبليسي وباتومي';
    if (combined.includes('باتومي') && !combined.includes('تبليسي')) sub = 'باتومي';
    return { source, country: 'جورجيا', subCategory: sub, displayTitle, isArchive: false };
  }

  // Iran
  if (
    combined.includes('ايران') ||
    combined.includes('كيش') ||
    combined.includes('مشهد') ||
    combined.includes('طهران') ||
    combined.includes('شيراز') ||
    combined.includes('kish') ||
    combined.includes('mashhad')
  ) {
    let sub = 'برامج إيران';
    if (combined.includes('كيش') || combined.includes('kish')) sub = ny ? 'كيش رأس السنة' : 'كيش';
    else if (combined.includes('مشهد') || combined.includes('mashhad')) sub = 'مشهد';
    else if (combined.includes('شيراز')) sub = 'شيراز';
    else if (combined.includes('طهران')) sub = 'طهران';
    return { source, country: 'إيران', subCategory: sub, displayTitle, isArchive: false };
  }

  // Jordan
  if (combined.includes('الاردن') || combined.includes('اردن') || combined.includes('jordan') || combined.includes('amman')) {
    return {
      source,
      country: 'الأردن',
      subCategory: ny ? 'الأردن رأس السنة' : 'عمّان',
      displayTitle,
      isArchive: false,
    };
  }

  // Malaysia
  if (combined.includes('ماليزيا') || combined.includes('كوالالمبور') || combined.includes('malaysia')) {
    return {
      source,
      country: 'ماليزيا',
      subCategory: ny ? 'ماليزيا رأس السنة' : 'كوالالمبور',
      displayTitle,
      isArchive: false,
    };
  }

  // Maldives
  if (combined.includes('مالديف') || combined.includes('المالديف') || combined.includes('maldives')) {
    return {
      source,
      country: 'المالديف',
      subCategory: ny ? 'المالديف رأس السنة' : 'المالديف',
      displayTitle,
      isArchive: false,
    };
  }

  // Northern Cyprus
  if (combined.includes('قبرص') || combined.includes('cyprus')) {
    return {
      source,
      country: 'قبرص التركية',
      subCategory: ny ? 'قبرص رأس السنة' : 'قبرص التركية',
      displayTitle,
      isArchive: false,
    };
  }

  // Azerbaijan
  if (combined.includes('اذربيجان') || combined.includes('باكو') || combined.includes('baku')) {
    return {
      source,
      country: 'أذربيجان',
      subCategory: ny ? 'باكو رأس السنة' : 'باكو',
      displayTitle,
      isArchive: false,
    };
  }

  // Armenia
  if (combined.includes('ارمينيا') || combined.includes('يريفان') || combined.includes('armenia')) {
    return {
      source,
      country: 'أرمينيا',
      subCategory: ny ? 'يريفان رأس السنة' : 'يريفان',
      displayTitle,
      isArchive: false,
    };
  }

  return {
    source,
    country: destRaw || 'وجهات أخرى',
    subCategory: destRaw || 'عام',
    displayTitle,
    isArchive: false,
  };
}

export interface GroupDurationRow {
  duration: string;
  price: string;
  single: string;
}

export interface GroupSheetMeta {
  airline: string;
  departTime: string;
  returnTime: string;
  dates: string[];
  headerLines: string[];
  durationRows: GroupDurationRow[];
  otherLines: string[];
}

export function extractGroupSheetMeta(g: GroupRecord): GroupSheetMeta {
  const extraLines = (g.extraTours || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const headerLines: string[] = [];
  const durationRows: GroupDurationRow[] = [];
  const otherLines: string[] = [];

  for (const line of extraLines) {
    if (line.startsWith('•') && line.includes(':')) {
      const body = line.replace(/^•\s*/, '');
      const colonIdx = body.indexOf(':');
      const duration = body.slice(0, colonIdx).trim();
      const rest = body.slice(colonIdx + 1).trim();
      const singleMatch = rest.match(/\(سنكل\s*([^)]+)\)/);
      const price = rest.replace(/\(سنكل\s*[^)]+\)/, '').trim();
      const single = singleMatch ? singleMatch[1].trim() : '';
      durationRows.push({ duration, price, single });
      continue;
    }
    if (line.startsWith('خيارات المدد والأسعار')) continue;
    if (line.includes('طيران') || line.includes('تواريخ السفر') || /\d{1,2}[-/]\d{1,2}/.test(line)) {
      headerLines.push(line);
      continue;
    }
    otherLines.push(line);
  }

  const headerBlob = [...headerLines, g.notes || ''].join(' · ');

  // Extract airline name (+ optional route code like IF-IST)
  let airline = '';
  const airMatch = headerBlob.match(/طيران\s+([^\n·,|]{2,40})/);
  if (airMatch) {
    airline = airMatch[1]
      .replace(/\*/g, '')
      .replace(/التصريف.*$/i, '')
      .trim();
  }
  if (!airline) {
    const knownAirlines = /(فلاي بغداد|الخطوط الجوية العراقية|العراقية|طيران أور|أور|ميدل إيست|فلاي دبي|التركية|بيغاسوس|ماهان|زاكروس|قشم|أطلس|النيل|مصر للطيران|الأردنية|الطيران العماني|العمانية|Fly Baghdad|Iraqi Airways|MEA|flydubai|Turkish Airlines|Pegasus)/i;
    const km = headerBlob.match(knownAirlines);
    if (km) airline = km[1].trim();
  }

  // Extract departure / return times (e.g. الذهاب 17:30, العودة 21:00)
  const depMatch = headerBlob.match(/(?:الذهاب|المغادرة|اقلاع|إقلاع)\s*[:\-]?\s*(\d{1,2}:\d{2})/);
  const retMatch = headerBlob.match(/(?:العودة|الرجوع|الرجعة)\s*[:\-]?\s*(\d{1,2}:\d{2})/);
  const departTime = depMatch ? depMatch[1] : '';
  const returnTime = retMatch ? retMatch[1] : '';

  // Extract travel dates cleanly without inventing anything
  const dateSet = new Set<string>();
  const dateHeaderLine = extraLines.find((l) => l.includes('تواريخ السفر'));
  if (dateHeaderLine) {
    const afterColon = dateHeaderLine.replace(/^.*?تواريخ السفر\s*:\s*/, '');
    for (const part of afterColon.split('|')) {
      const p = part.trim();
      if (p) dateSet.add(p);
    }
  } else {
    const fullDates = headerBlob.match(/\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b/g) ?? [];
    for (const d of fullDates) {
      if (!dateSet.has(d)) dateSet.add(d);
    }
  }

  return {
    airline: airline.slice(0, 48),
    departTime,
    returnTime,
    dates: Array.from(dateSet).slice(0, 20),
    headerLines,
    durationRows,
    otherLines,
  };
}
