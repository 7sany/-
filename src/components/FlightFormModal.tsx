import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ClipboardPaste, Plane, Plus, Save, X } from 'lucide-react';
import {
  AIRLINE_PRESETS,
  EMPTY_FLIGHT_FIELDS,
  type BrandingSettings,
  type FlightFields,
  type FlightRecord,
  type FlightTripType,
} from '../lib/constants';
import { AIRPORTS, AIRPORT_BY_CODE } from '../lib/airports';
import { useLanguage } from '../lib/i18n';

interface FlightFormModalProps {
  open: boolean;
  initialFlight: FlightRecord | null;
  initialMode?: 'single' | 'bulk';
  prefillRoute?: {
    tripType: FlightTripType;
    fromCode: string;
    toCode: string;
    departDate: string;
    returnDate: string;
  };
  branding: BrandingSettings;
  saving: boolean;
  onClose: () => void;
  onSaveSingle: (fields: FlightFields) => Promise<void>;
  onSaveBulk: (items: FlightFields[]) => Promise<void>;
}

const SAMPLE_BULK = `BGW,MHD,Mahan Air,W5 1190,2026-12-26,08:30,11:15,30kg,155,170,185
NJF,MHD,Iraqi Airways,IA 121,2026-12-26,10:00,12:40,30kg,145,160,175`;

function parseBulkFlights(raw: string, defaultTripType: FlightTripType): {
  valid: FlightFields[];
  errors: Array<{ line: number; text: string; reason: string }>;
} {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const valid: FlightFields[] = [];
  const errors: Array<{ line: number; text: string; reason: string }> = [];

  lines.forEach((line, idx) => {
    // Support tab-separated (Excel/Sheets paste) or comma/semicolon-separated
    const parts = line
      .split(line.includes('\t') ? '\t' : /[,;]+/)
      .map((p) => p.trim());

    if (parts.length < 5) {
      errors.push({ line: idx + 1, text: line, reason: 'عدد الحقول قليل (المطلوب على الأقل: من، إلى، الناقل، رقم الرحلة، التاريخ)' });
      return;
    }

    const fromCode = (parts[0] || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
    const toCode = (parts[1] || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
    const airline = (parts[2] || '').slice(0, 100);
    const flightNumber = (parts[3] || '').slice(0, 40);
    const departDate = (parts[4] || '').slice(0, 20);
    const departTime = (parts[5] || '').slice(0, 20);
    const arrivalTime = (parts[6] || '').slice(0, 20);
    const baggage = (parts[7] || '30 كغم').slice(0, 60);
    const adminCost = (parts[8] || '').slice(0, 80);
    const companyPrice = (parts[9] || '').slice(0, 80);
    const travelerPrice = (parts[10] || companyPrice || '').slice(0, 80);
    const returnDate = (parts[11] || '').slice(0, 20);
    const returnTime = (parts[12] || '').slice(0, 20);
    const seatsLeft = (parts[13] || '').slice(0, 40);

    if (fromCode.length !== 3 || toCode.length !== 3) {
      errors.push({ line: idx + 1, text: line, reason: 'كود المطار يجب أن يكون 3 أحرف إنجليزية (مثل BGW و MHD)' });
      return;
    }
    if (!airline) {
      errors.push({ line: idx + 1, text: line, reason: 'اسم شركة الطيران مطلوب' });
      return;
    }

    const normPrice = (val: string) => {
      const cleaned = val.trim();
      if (!cleaned) return '';
      return /^\d+(\.\d+)?$/.test(cleaned) ? `$${cleaned}` : cleaned;
    };

    valid.push({
      tripType: returnDate ? 'roundtrip' : defaultTripType,
      fromCode,
      toCode,
      airline,
      flightNumber,
      departDate,
      departTime,
      arrivalTime,
      returnDate,
      returnTime,
      stops: 'مباشر',
      baggage,
      cabinClass: 'اقتصادية',
      seatsLeft,
      notes: '',
      adminCost: normPrice(adminCost),
      companyPrice: normPrice(companyPrice),
      travelerPrice: normPrice(travelerPrice),
    });
  });

  return { valid, errors };
}

export function FlightFormModal({
  open,
  initialFlight,
  initialMode = 'single',
  prefillRoute,
  branding,
  saving,
  onClose,
  onSaveSingle,
  onSaveBulk,
}: FlightFormModalProps) {
  const { isEn, t } = useLanguage();
  const [mode, setMode] = useState<'single' | 'bulk'>('single');
  const [form, setForm] = useState<FlightFields>(EMPTY_FLIGHT_FIELDS);
  const [bulkRaw, setBulkRaw] = useState('');
  const [bulkTripType, setBulkTripType] = useState<FlightTripType>('oneway');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!open) return;
    setFormError('');
    if (initialFlight) {
      setMode('single');
      setForm({
        tripType: initialFlight.tripType,
        fromCode: initialFlight.fromCode,
        toCode: initialFlight.toCode,
        airline: initialFlight.airline,
        flightNumber: initialFlight.flightNumber,
        departDate: initialFlight.departDate,
        departTime: initialFlight.departTime,
        arrivalTime: initialFlight.arrivalTime,
        returnDate: initialFlight.returnDate,
        returnTime: initialFlight.returnTime,
        stops: initialFlight.stops,
        baggage: initialFlight.baggage,
        cabinClass: initialFlight.cabinClass,
        seatsLeft: initialFlight.seatsLeft,
        notes: initialFlight.notes,
        adminCost: initialFlight.adminCost,
        companyPrice: initialFlight.companyPrice,
        travelerPrice: initialFlight.travelerPrice,
      });
    } else {
      setMode(initialMode);
      setForm({
        ...EMPTY_FLIGHT_FIELDS,
        tripType: prefillRoute?.tripType ?? 'oneway',
        fromCode: prefillRoute?.fromCode ?? 'BGW',
        toCode: prefillRoute?.toCode ?? 'MHD',
        departDate: prefillRoute?.departDate ?? '',
        returnDate: prefillRoute?.tripType === 'roundtrip' ? prefillRoute.returnDate : '',
      });
      setBulkRaw('');
      setBulkTripType(prefillRoute?.tripType ?? 'oneway');
    }
  }, [open, initialFlight, initialMode, prefillRoute]);

  const bulkParsed = useMemo(
    () => parseBulkFlights(bulkRaw, bulkTripType),
    [bulkRaw, bulkTripType]
  );

  if (!open) return null;

  const setField = <K extends keyof FlightFields>(key: K, value: FlightFields[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmitSingle = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    const from = form.fromCode.trim().toUpperCase();
    const to = form.toCode.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to)) {
      setFormError(t('كود المطار يجب أن يتكون من 3 أحرف إنجليزية.', 'Airport IATA codes must be 3 uppercase letters.'));
      return;
    }
    if (from === to) {
      setFormError(t('لا يمكن أن يكون مطار المغادرة والوصول متطابقين.', 'Origin and destination cannot be the same.'));
      return;
    }
    if (!form.airline.trim()) {
      setFormError(t('يرجى إدخال اسم شركة الطيران.', 'Please enter the airline name.'));
      return;
    }
    await onSaveSingle({
      ...form,
      fromCode: from,
      toCode: to,
      airline: form.airline.trim(),
      flightNumber: form.flightNumber.trim(),
      returnDate: form.tripType === 'roundtrip' ? form.returnDate : '',
      returnTime: form.tripType === 'roundtrip' ? form.returnTime : '',
    });
  };

  const handleSubmitBulk = async () => {
    setFormError('');
    if (bulkParsed.valid.length === 0) {
      setFormError(t('يرجى لصق سطر واحد صحيح على الأقل.', 'Please paste at least one valid flight row.'));
      return;
    }
    await onSaveBulk(bulkParsed.valid.slice(0, 80));
  };

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 outline-none transition focus:border-[#5479ac] dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:border-sky-400';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl dark:bg-[#101c30]">
        {/* Header */}
        <div
          className="flex items-center justify-between gap-3 px-5 py-4 text-white"
          style={{ backgroundColor: branding.primaryColor }}
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
              <Plane className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold">
                {initialFlight
                  ? t('تعديل رحلة طيران', 'Edit Flight')
                  : t('إضافة رحلات طيران داخل البرنامج', 'Add Flights In-App')}
              </h2>
              <p className="text-[11px] text-white/75">
                {t('تظهر فوراً عند البحث لجميع المسافرين والشركات.', 'Appears instantly in search for all travelers and partners.')}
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

        {/* Mode Switcher (only when adding new) */}
        {!initialFlight ? (
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-2.5 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="inline-flex rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMode('single');
                  setFormError('');
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                  mode === 'single'
                    ? 'bg-white text-[#082653] shadow-xs dark:bg-[#101c30] dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t('إضافة رحلة واحدة', 'Single Flight')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('bulk');
                  setFormError('');
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                  mode === 'bulk'
                    ? 'bg-white text-[#082653] shadow-xs dark:bg-[#101c30] dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <ClipboardPaste className="h-3.5 w-3.5" />
                <span>{t('استيراد سريع من جدول / Excel', 'Bulk Paste Import')}</span>
              </button>
            </div>
          </div>
        ) : null}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {formError ? (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              {formError}
            </div>
          ) : null}

          {mode === 'single' ? (
            <form id="flight-single-form" onSubmit={handleSubmitSingle} className="space-y-4">
              {/* Trip Type */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-300">
                  {t('نوع الرحلة', 'Trip Type')}
                </label>
                <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                  {(['oneway', 'roundtrip'] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setField('tripType', type)}
                      className={`cursor-pointer rounded-lg px-4 py-1.5 text-xs font-bold transition ${
                        form.tripType === type
                          ? 'brand-primary-bg text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {type === 'oneway' ? t('ذهاب فقط', 'One-Way') : t('ذهاب وعودة', 'Round-Trip')}
                    </button>
                  ))}
                </div>
              </div>

              {/* From / To */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    {t('من (كود المطار)', 'From (Airport)')} *
                  </label>
                  <select
                    value={form.fromCode}
                    onChange={(e) => setField('fromCode', e.target.value)}
                    className={inputClass}
                  >
                    {AIRPORTS.map((a) => (
                      <option key={a.code} value={a.code}>
                        {a.code} — {isEn ? a.cityEn : a.cityAr}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    {t('إلى (كود المطار)', 'To (Airport)')} *
                  </label>
                  <select
                    value={form.toCode}
                    onChange={(e) => setField('toCode', e.target.value)}
                    className={inputClass}
                  >
                    {AIRPORTS.map((a) => (
                      <option key={a.code} value={a.code}>
                        {a.code} — {isEn ? a.cityEn : a.cityAr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Airline / Flight Number */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    {t('شركة الطيران', 'Airline')} *
                  </label>
                  <input
                    type="text"
                    list="airline-presets-list"
                    required
                    value={form.airline}
                    onChange={(e) => setField('airline', e.target.value)}
                    placeholder={t('مثلاً: Mahan Air أو Iraqi Airways', 'e.g., Mahan Air')}
                    className={inputClass}
                  />
                  <datalist id="airline-presets-list">
                    {AIRLINE_PRESETS.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    {t('رقم الرحلة', 'Flight Number')}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={form.flightNumber}
                    onChange={(e) => setField('flightNumber', e.target.value)}
                    placeholder="W5 1190"
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Departure Date & Times */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    {t('تاريخ الذهاب', 'Departure Date')}
                  </label>
                  <input
                    type="date"
                    dir="ltr"
                    value={form.departDate}
                    onChange={(e) => setField('departDate', e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    {t('وقت الإقلاع', 'Departure Time')}
                  </label>
                  <input
                    type="time"
                    dir="ltr"
                    value={form.departTime}
                    onChange={(e) => setField('departTime', e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    {t('وقت الوصول', 'Arrival Time')}
                  </label>
                  <input
                    type="time"
                    dir="ltr"
                    value={form.arrivalTime}
                    onChange={(e) => setField('arrivalTime', e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Return Date & Time */}
              {form.tripType === 'roundtrip' ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                      {t('تاريخ العودة', 'Return Date')}
                    </label>
                    <input
                      type="date"
                      dir="ltr"
                      min={form.departDate || undefined}
                      value={form.returnDate}
                      onChange={(e) => setField('returnDate', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                      {t('وقت العودة', 'Return Time')}
                    </label>
                    <input
                      type="time"
                      dir="ltr"
                      value={form.returnTime}
                      onChange={(e) => setField('returnTime', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
              ) : null}

              {/* Details */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    {t('التوقف', 'Stops')}
                  </label>
                  <input
                    type="text"
                    value={form.stops}
                    onChange={(e) => setField('stops', e.target.value)}
                    placeholder={t('مباشر', 'Direct')}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    {t('الأمتعة', 'Baggage')}
                  </label>
                  <input
                    type="text"
                    value={form.baggage}
                    onChange={(e) => setField('baggage', e.target.value)}
                    placeholder={t('30 كغم', '30kg')}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    {t('الدرجة', 'Class')}
                  </label>
                  <input
                    type="text"
                    value={form.cabinClass}
                    onChange={(e) => setField('cabinClass', e.target.value)}
                    placeholder={t('اقتصادية', 'Economy')}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    {t('المقاعد المتبقية', 'Seats Left')}
                  </label>
                  <input
                    type="text"
                    value={form.seatsLeft}
                    onChange={(e) => setField('seatsLeft', e.target.value)}
                    placeholder="9"
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Role-Isolated Prices */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-900/50">
                <div className="mb-2.5 text-xs font-extrabold text-[#082653] dark:text-sky-300">
                  {t('الأسعار (مفصولة حسب الصلاحية)', 'Prices (Role-Isolated)')}
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-rose-700 dark:text-rose-400">
                      {t('التكلفة (للإدارة فقط)', 'Admin Cost (Hidden)')}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={form.adminCost}
                      onChange={(e) => setField('adminCost', e.target.value)}
                      placeholder="$150"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-sky-700 dark:text-sky-400">
                      {t('سعر الشركات (B2B)', 'Company Price')}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={form.companyPrice}
                      onChange={(e) => setField('companyPrice', e.target.value)}
                      placeholder="$165"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                      {t('سعر المسافر', 'Traveler Price')}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={form.travelerPrice}
                      onChange={(e) => setField('travelerPrice', e.target.value)}
                      placeholder="$185"
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                  {t('ملاحظات (اختياري)', 'Notes (Optional)')}
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setField('notes', e.target.value)}
                  placeholder={t('مثلاً: غير مسترد / يشمل وجبة...', 'e.g., Non-refundable / Meal included...')}
                  className={inputClass}
                />
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-6 text-slate-600 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300">
                <div className="mb-1 font-extrabold text-[#082653] dark:text-sky-300">
                  {t('الصق الرحلات من Excel أو Loloua مباشرة (سطر لكل رحلة):', 'Paste rows from Excel or a sheet (one flight per line):')}
                </div>
                <div dir="ltr" className="overflow-x-auto rounded-lg bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  FROM, TO, AIRLINE, FLIGHT_NO, DATE, DEP_TIME, ARR_TIME, BAGGAGE, COST, COMPANY_PRICE, TRAVELER_PRICE, RETURN_DATE, RETURN_TIME, SEATS
                </div>
                <button
                  type="button"
                  onClick={() => setBulkRaw(SAMPLE_BULK)}
                  className="mt-2 cursor-pointer text-[11px] font-bold text-sky-700 underline-offset-4 hover:underline dark:text-sky-400"
                >
                  {t('إدراج مثال للتجربة', 'Insert sample rows')}
                </button>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {t('النوع الافتراضي:', 'Default type:')}
                </span>
                {(['oneway', 'roundtrip'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setBulkTripType(type)}
                    className={`cursor-pointer rounded-lg border px-3 py-1 text-xs font-bold transition ${
                      bulkTripType === type
                        ? 'brand-primary-bg border-transparent text-white'
                        : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {type === 'oneway' ? t('ذهاب فقط', 'One-Way') : t('ذهاب وعودة', 'Round-Trip')}
                  </button>
                ))}
              </div>

              <textarea
                rows={6}
                dir="ltr"
                value={bulkRaw}
                onChange={(e) => setBulkRaw(e.target.value)}
                placeholder={SAMPLE_BULK}
                className={`${inputClass} font-mono text-xs`}
              />

              {bulkRaw.trim() ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
                    <span className="text-emerald-700 dark:text-emerald-400">
                      {t(`رحلات جاهزة للإضافة: ${bulkParsed.valid.length}`, `Ready to import: ${bulkParsed.valid.length}`)}
                    </span>
                    {bulkParsed.errors.length > 0 ? (
                      <span className="text-rose-600 dark:text-rose-400">
                        {t(`أسطر بها خطأ: ${bulkParsed.errors.length}`, `Rows with errors: ${bulkParsed.errors.length}`)}
                      </span>
                    ) : null}
                  </div>
                  {bulkParsed.valid.length > 0 ? (
                    <div className="max-h-40 overflow-auto rounded-xl border border-slate-200 dark:border-slate-700">
                      <table className="w-full text-start text-[11px]">
                        <thead className="bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          <tr>
                            <th className="px-2.5 py-1.5 text-start">{t('المسار', 'Route')}</th>
                            <th className="px-2.5 py-1.5 text-start">{t('الناقل', 'Airline')}</th>
                            <th className="px-2.5 py-1.5 text-start">{t('التاريخ', 'Date')}</th>
                            <th className="px-2.5 py-1.5 text-start">{t('شركات', 'B2B')}</th>
                            <th className="px-2.5 py-1.5 text-start">{t('مسافر', 'Retail')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {bulkParsed.valid.slice(0, 15).map((item, i) => (
                            <tr key={i} className="text-slate-700 dark:text-slate-200">
                              <td dir="ltr" className="px-2.5 py-1.5 font-mono font-bold">
                                {item.fromCode} → {item.toCode}
                                {!AIRPORT_BY_CODE[item.fromCode] || !AIRPORT_BY_CODE[item.toCode] ? ' *' : ''}
                              </td>
                              <td className="px-2.5 py-1.5">{item.airline}</td>
                              <td dir="ltr" className="px-2.5 py-1.5">{item.departDate}</td>
                              <td dir="ltr" className="px-2.5 py-1.5 font-bold">{item.companyPrice || '—'}</td>
                              <td dir="ltr" className="px-2.5 py-1.5 font-bold">{item.travelerPrice || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                  {bulkParsed.errors.map((err) => (
                    <div key={err.line} className="rounded-lg bg-rose-50 px-3 py-1.5 text-[11px] text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                      {t(`سطر ${err.line}: ${err.reason}`, `Line ${err.line}: ${err.reason}`)}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900/60">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {t('إلغاء', 'Cancel')}
          </button>
          {mode === 'single' ? (
            <button
              type="submit"
              form="flight-single-form"
              disabled={saving}
              className="brand-primary-bg inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? t('جارٍ الحفظ...', 'Saving...') : t('حفظ الرحلة', 'Save Flight')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmitBulk}
              disabled={saving || bulkParsed.valid.length === 0}
              className="brand-primary-bg inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-50"
            >
              <ClipboardPaste className="h-4 w-4" />
              <span>
                {saving
                  ? t('جارٍ الاستيراد...', 'Importing...')
                  : t(`استيراد ${bulkParsed.valid.length} رحلة`, `Import ${bulkParsed.valid.length} flights`)}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
