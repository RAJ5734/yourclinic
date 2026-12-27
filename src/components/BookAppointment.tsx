import { useEffect, useRef, useState } from 'react';
import { buildWhatsAppUrl, CLINIC_INFO, CLINIC_SLOTS, VISIT_REASONS } from '../data/clinicData';
import type { AppointmentItem, VisitReason } from '../types/clinic';
import { loadPatientProfile, savePatientProfile } from '../utils/storage';
import { ClinicImage } from './ClinicImage';

interface BookAppointmentProps {
  initialReason?: VisitReason;
  onSaveAppointment: (appointment: AppointmentItem) => void;
}

function normalizePhoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function BookAppointment({
  initialReason = 'Diabetes Care',
  onSaveAppointment,
}: BookAppointmentProps) {
  const [name, setName] = useState(() => loadPatientProfile().name);
  const [age, setAge] = useState(() => loadPatientProfile().age);
  const [phone, setPhone] = useState(() => loadPatientProfile().phone);
  const [selectedSlot, setSelectedSlot] = useState(CLINIC_SLOTS[0].value);
  const [reason, setReason] = useState<VisitReason>(initialReason);
  const [customReason, setCustomReason] = useState('');
  const [copied, setCopied] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [formError, setFormError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const lastSubmitRef = useRef<number>(0);
  const copyTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setReason(initialReason);
  }, [initialReason]);

  useEffect(() => {
    savePatientProfile({ name, age, phone });
  }, [name, age, phone]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const trimmedName = name.trim();
  const trimmedAge = age.trim();
  const phoneDigits = normalizePhoneDigits(phone);

  const safeName = trimmedName || 'Patient';
  const safeAge = trimmedAge || '--';
  const safePhone = phoneDigits.length === 10 ? phoneDigits : phone.trim() || '--';

  const effectiveReason = reason === 'Other' && customReason.trim() ? `Other (${customReason.trim()})` : reason;
  const message = `Namaste SS Clinic, I would like to book an appointment with Dr. Sudhir Kumar Yadav for ${safeName} (Age ${safeAge}) in ${selectedSlot} for ${effectiveReason}. Phone: ${safePhone}.`;
  const whatsappUrl = buildWhatsAppUrl(message);

  const handleCopyMessage = async () => {
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    try {
      await navigator.clipboard.writeText(message);
      setCopied('copied');
    } catch {
      setCopied('failed');
    }
    copyTimerRef.current = window.setTimeout(() => setCopied('idle'), 2500);
  };

  const validateFields = (): string | null => {
    if (!trimmedName || trimmedName.length < 2) {
      return 'Please enter the patient full name.';
    }
    const ageNum = Number(trimmedAge);
    if (!trimmedAge || !Number.isInteger(ageNum) || ageNum < 1 || ageNum > 120) {
      return 'Please enter a valid age between 1 and 120 years.';
    }
    if (!/^[6-9]\d{9}$/.test(phoneDigits)) {
      return 'Please enter a valid 10-digit Indian mobile number.';
    }
    return null;
  };

  const handleSendClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const error = validateFields();
    if (error) {
      e.preventDefault();
      setFormError(error);
      setSavedNotice(false);
      return;
    }

    setFormError('');
    const now = Date.now();
    if (now - lastSubmitRef.current > 2000) {
      lastSubmitRef.current = now;
      const apptTitle = reason === 'Other' && customReason.trim() ? `Other: ${customReason.trim()}` : reason;
      const isEveningSlot = selectedSlot.toLowerCase().includes('evening') || selectedSlot.toLowerCase().includes('5:00');
      const shift = isEveningSlot ? 'evening' : 'morning';
      const todayStr = new Date().toISOString().split('T')[0];

      const newAppt: AppointmentItem = {
        id: `appt-${now}`,
        title: apptTitle,
        doctor: `${CLINIC_INFO.doctorName} • SS Clinic`,
        badge: 'Requested',
        dateTimeLabel: selectedSlot,
        note: `Patient: ${trimmedName} (Age ${trimmedAge}) • Phone: ${phoneDigits}`,
        reason,
        patientName: trimmedName,
        appointmentDate: todayStr,
        shift,
      };
      onSaveAppointment(newAppt);
    }

    setSavedNotice(true);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setSavedNotice(false), 5000);
  };

  return (
    <div className="flex flex-col gap-gutter-xl max-w-[640px] w-full mx-auto lg:mx-0">
      {/* Doctor Quick Confirmation Banner */}
      <div className="bg-surface-container-low rounded-lg p-gutter-md flex items-center gap-gutter-md border border-outline-variant/40">
        <ClinicImage
          src={CLINIC_INFO.doctorPhotoUrl}
          alt={CLINIC_INFO.doctorName}
          fallbackIcon="person"
          className="w-12 h-12 rounded-full object-cover object-top shrink-0"
        />
        <div>
          <p className="font-title text-title-md text-on-surface">Fast WhatsApp Booking</p>
          <p className="font-body text-body-md text-on-surface-variant">
            No account needed. Send your visit details directly to SS Clinic reception.
          </p>
        </div>
      </div>

      {/* Patient & Visit Details */}
      <form
        onSubmit={(e) => e.preventDefault()}
        className="flex flex-col gap-gutter-lg"
        noValidate
      >
        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface">Patient Full Name</span>
          <input
            type="text"
            maxLength={80}
            autoComplete="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (formError) setFormError('');
            }}
            placeholder="Enter patient name"
            className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-lg text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
          />
        </label>

        <div className="grid grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Age (Years)</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={120}
              step={1}
              value={age}
              onChange={(e) => {
                setAge(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="e.g. 54"
              className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-lg text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none tabular-nums"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Mobile Number</span>
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={15}
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="10-digit number"
              className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-lg text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none tabular-nums"
            />
          </label>
        </div>

        {/* Preferred Slot */}
        <fieldset className="flex flex-col gap-gutter-sm">
          <legend className="font-label text-label-md text-on-surface mb-1">
            Preferred Clinic Slot
          </legend>
          <div className="grid grid-cols-2 gap-gutter-sm">
            {CLINIC_SLOTS.map((slot) => {
              const active = selectedSlot === slot.value;
              return (
                <button
                  key={slot.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedSlot(slot.value)}
                  className={`min-h-[52px] px-gutter-md py-gutter-sm rounded-md text-left flex flex-col justify-center transition-colors duration-state-change ${
                    active
                      ? 'border-2 border-primary bg-surface-container-low text-primary'
                      : 'border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low/50'
                  }`}
                >
                  <span className="font-label text-label-md">{slot.title}</span>
                  <span className="font-body text-label-sm text-on-surface-variant tabular-nums">
                    {slot.hours}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Visit Reason */}
        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface">Reason for Visit</span>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value as VisitReason)}
            className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-lg text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
          >
            {VISIT_REASONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        {reason === 'Other' && (
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Please Specify Other Reason / Query</span>
            <input
              type="text"
              maxLength={100}
              value={customReason}
              onChange={(e) => {
                setCustomReason(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="e.g. Skin allergy, joint pain, etc."
              className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-lg text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
            />
          </label>
        )}

        {/* Live WhatsApp Message Preview */}
        <article className="bg-whatsapp-container/35 rounded-lg p-gutter-md border border-whatsapp/30 flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-gutter-xs text-on-whatsapp-container">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                chat
              </span>
              <span className="font-label text-label-md">WhatsApp Message Preview</span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyMessage()}
              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-sm text-on-whatsapp-container hover:bg-whatsapp-container/70 font-label text-label-sm transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                {copied === 'copied' ? 'check' : 'content_copy'}
              </span>
              <span>{copied === 'copied' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <p className="font-body text-body-md text-on-surface text-pretty">{message}</p>
          {copied === 'failed' && (
            <p className="font-body text-label-sm text-warning">
              Could not copy automatically. Long-press the preview message above to copy it.
            </p>
          )}
        </article>

        {formError && (
          <p role="alert" className="font-label text-label-md text-error">
            {formError}
          </p>
        )}

        {savedNotice && (
          <div
            role="status"
            className="rounded-md bg-secondary-container/70 text-on-secondary-container px-gutter-md py-gutter-sm font-label text-label-md flex items-center gap-gutter-xs"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              check_circle
            </span>
            <span>Opening WhatsApp and saved this request under your Appointments tab.</span>
          </div>
        )}

        {/* Primary & Secondary CTAs */}
        <div className="flex flex-col gap-gutter-sm pt-gutter-xs">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleSendClick}
            className="inline-flex items-center justify-center gap-gutter-sm min-h-[52px] px-gutter-lg py-gutter-md rounded-md bg-whatsapp text-on-whatsapp font-label text-label-lg hover:opacity-95 transition-opacity duration-state-change"
          >
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              send
            </span>
            <span>Send Request on WhatsApp</span>
          </a>

          <a
            href={CLINIC_INFO.phoneHref}
            className="inline-flex items-center justify-center gap-gutter-sm min-h-[48px] px-gutter-lg py-gutter-md rounded-md bg-surface-container-lowest border border-outline-variant text-primary font-label text-label-lg hover:bg-surface-container-low transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              call
            </span>
            <span>Call Clinic Reception Instead</span>
          </a>
        </div>
      </form>
    </div>
  );
}
