import {
  DEFAULT_APPOINTMENTS,
  DEFAULT_BP_HISTORY,
  DEFAULT_MEDICINES,
  DEFAULT_SUGAR_HISTORY,
} from '../data/clinicData';
import type {
  AppointmentItem,
  BPReading,
  MedicineReminder,
  StatusBadgeInfo,
  SugarReading,
  SugarTiming,
} from '../types/clinic';

export const STORAGE_KEYS = {
  latestBp: 'ss_clinic_latest_bp',
  latestSugar: 'ss_clinic_latest_sugar',
  bpHistory: 'ss_clinic_bp_history',
  sugarHistory: 'ss_clinic_sugar_history',
  medicines: 'ss_clinic_medicines',
  appointments: 'ss_clinic_appointments',
  patientProfile: 'ss_clinic_patient_profile',
} as const;

export interface SavedPatientProfile {
  name: string;
  age: string;
  phone: string;
}

const TIME_24_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

function safeReadJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWriteJson(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function isValidBPReading(item: unknown): item is BPReading {
  if (!item || typeof item !== 'object') return false;
  const r = item as Record<string, unknown>;
  const sys = Number(r.sys);
  const dia = Number(r.dia);
  return (
    typeof r.id === 'string' &&
    typeof r.timestamp === 'string' &&
    Number.isFinite(sys) &&
    Number.isFinite(dia) &&
    sys >= 40 &&
    sys <= 300 &&
    dia >= 20 &&
    dia <= 200
  );
}

function isValidSugarReading(item: unknown): item is SugarReading {
  if (!item || typeof item !== 'object') return false;
  const r = item as Record<string, unknown>;
  const val = Number(r.val);
  const validTiming =
    r.timing === 'Fasting' ||
    r.timing === 'Before Meal' ||
    r.timing === 'After Meal (PP)' ||
    r.timing === 'Random';
  return (
    typeof r.id === 'string' &&
    typeof r.timestamp === 'string' &&
    validTiming &&
    Number.isFinite(val) &&
    val >= 20 &&
    val <= 700
  );
}

function isValidMedicine(item: unknown): item is MedicineReminder {
  if (!item || typeof item !== 'object') return false;
  const m = item as Record<string, unknown>;
  return (
    typeof m.id === 'string' &&
    typeof m.name === 'string' &&
    m.name.trim().length > 0 &&
    typeof m.time24 === 'string' &&
    TIME_24_RE.test(m.time24) &&
    typeof m.displayTime === 'string' &&
    typeof m.instruction === 'string' &&
    typeof m.taken === 'boolean' &&
    (m.period === 'morning' || m.period === 'day' || m.period === 'evening')
  );
}

function isValidAppointment(item: unknown): item is AppointmentItem {
  if (!item || typeof item !== 'object') return false;
  const a = item as Record<string, unknown>;
  return (
    typeof a.id === 'string' &&
    typeof a.title === 'string' &&
    typeof a.doctor === 'string' &&
    typeof a.badge === 'string' &&
    typeof a.dateTimeLabel === 'string' &&
    typeof a.note === 'string'
  );
}

export function isValidTime24(value: string): boolean {
  return TIME_24_RE.test(value);
}

export function loadBPHistory(): BPReading[] {
  const stored = safeReadJson<unknown>(STORAGE_KEYS.bpHistory);
  if (Array.isArray(stored)) {
    const valid = stored.filter(isValidBPReading).map((r) => ({
      ...r,
      sys: Number(r.sys),
      dia: Number(r.dia),
    }));
    if (valid.length > 0) {
      return valid;
    }
  }

  return [];
}

export function saveBPHistory(items: BPReading[]): boolean {
  const ok = safeWriteJson(STORAGE_KEYS.bpHistory, items);
  if (items.length > 0) {
    safeWriteJson(STORAGE_KEYS.latestBp, {
      sys: items[0].sys,
      dia: items[0].dia,
    });
  }
  return ok;
}

export function loadSugarHistory(): SugarReading[] {
  const stored = safeReadJson<unknown>(STORAGE_KEYS.sugarHistory);
  if (Array.isArray(stored)) {
    const valid = stored.filter(isValidSugarReading).map((r) => ({
      ...r,
      val: Number(r.val),
    }));
    if (valid.length > 0) {
      return valid;
    }
  }

  return [];
}

export function saveSugarHistory(items: SugarReading[]): boolean {
  const ok = safeWriteJson(STORAGE_KEYS.sugarHistory, items);
  if (items.length > 0) {
    safeWriteJson(STORAGE_KEYS.latestSugar, {
      val: items[0].val,
      timing: items[0].timing,
    });
  }
  return ok;
}

export function loadMedicines(): MedicineReminder[] {
  const stored = safeReadJson<unknown>(STORAGE_KEYS.medicines);
  if (Array.isArray(stored)) {
    const valid = stored.filter(isValidMedicine);
    if (valid.length > 0) {
      return [...valid].sort((a, b) => a.time24.localeCompare(b.time24));
    }
  }
  return [];
}

export function saveMedicines(items: MedicineReminder[]): boolean {
  return safeWriteJson(STORAGE_KEYS.medicines, items);
}

function getTodayDateKeyForStorage(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function loadAppointments(): AppointmentItem[] {
  const stored = safeReadJson<unknown>(STORAGE_KEYS.appointments);
  if (Array.isArray(stored)) {
    const valid = stored.filter(isValidAppointment);
    if (valid.length > 0) {
      const todayStr = getTodayDateKeyForStorage();
      return valid.map((appt) => {
        const date = appt.appointmentDate || todayStr;
        const isEvening = appt.shift === 'evening' || appt.dateTimeLabel.toLowerCase().includes('evening') || appt.dateTimeLabel.toLowerCase().includes('5:00');
        const shift = appt.shift || (isEvening ? 'evening' : 'morning');
        return {
          ...appt,
          appointmentDate: date,
          shift,
        };
      });
    }
  }
  const todayStr = getTodayDateKeyForStorage();
  return DEFAULT_APPOINTMENTS.map((appt, idx) => ({
    ...appt,
    appointmentDate: todayStr,
    shift: idx === 1 ? 'evening' : 'morning',
  }));
}

export function saveAppointments(items: AppointmentItem[]): boolean {
  return safeWriteJson(STORAGE_KEYS.appointments, items);
}

export function loadPatientProfile(): SavedPatientProfile {
  const stored = safeReadJson<Partial<SavedPatientProfile>>(STORAGE_KEYS.patientProfile);
  return {
    name: typeof stored?.name === 'string' ? stored.name : '',
    age: typeof stored?.age === 'string' ? stored.age : '',
    phone: typeof stored?.phone === 'string' ? stored.phone : '',
  };
}

export function savePatientProfile(profile: SavedPatientProfile): boolean {
  return safeWriteJson(STORAGE_KEYS.patientProfile, profile);
}

export function classifyBP(sys: number, dia: number): StatusBadgeInfo {
  if (sys < 90 || dia < 60) {
    return {
      label: 'Low',
      shortLabel: 'Low',
      tone: 'warning',
      icon: 'warning',
    };
  }
  if (sys >= 140 || dia >= 90) {
    return {
      label: 'Elevated',
      shortLabel: 'Elevated',
      tone: 'error',
      icon: 'error',
    };
  }
  if (sys >= 130 || dia >= 85) {
    return {
      label: 'Slightly High',
      shortLabel: 'Slightly High',
      tone: 'warning',
      icon: 'warning',
    };
  }
  return {
    label: 'Normal',
    shortLabel: 'Normal',
    tone: 'secondary',
    icon: 'check_circle',
  };
}

export function classifySugar(val: number, timing: SugarTiming): StatusBadgeInfo {
  if (val < 70) {
    return { label: 'Low', shortLabel: 'Low', tone: 'warning', icon: 'warning' };
  }
  if (timing === 'Fasting' || timing === 'Before Meal') {
    if (val >= 140) {
      return { label: 'Elevated', shortLabel: 'Elevated', tone: 'error', icon: 'error' };
    }
    if (val >= 126) {
      return { label: 'Monitor', shortLabel: 'Monitor', tone: 'warning', icon: 'warning' };
    }
    return { label: 'Normal', shortLabel: 'Normal', tone: 'secondary', icon: 'check_circle' };
  }

  // Post-meal / Random
  if (val >= 200) {
    return { label: 'Elevated', shortLabel: 'Elevated', tone: 'error', icon: 'error' };
  }
  if (val >= 150) {
    return { label: 'Monitor', shortLabel: 'Monitor', tone: 'warning', icon: 'warning' };
  }
  return { label: 'Normal', shortLabel: 'Normal', tone: 'secondary', icon: 'check_circle' };
}

export function formatTime12Hour(time24: string): string {
  if (!isValidTime24(time24)) return time24;
  const [rawH, rawM] = time24.split(':');
  const h = Number(rawH);
  const m = Number(rawM);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  const minPad = String(m).padStart(2, '0');
  return `${hour12}:${minPad} ${suffix}`;
}

export function getPeriodFromTime(time24: string): 'morning' | 'day' | 'evening' {
  const hour = Number(time24.split(':')[0]);
  if (hour < 8) return 'morning';
  if (hour < 17) return 'day';
  return 'evening';
}

export function formatNowTimestamp(): string {
  const now = new Date();
  const hours = now.getHours();
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `Today, ${h12}:${minutes} ${suffix}`;
}
