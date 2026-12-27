export type AppRoute = 'home' | 'vitals' | 'reminders' | 'learn' | 'book';

export type VitalsTab = 'bp' | 'sugar';
export type RemindersTab = 'medicines' | 'appointments';
export type SugarTiming = 'Fasting' | 'Before Meal' | 'After Meal (PP)' | 'Random';
export type MedicineInstruction = 'After Meal' | 'Before Meal' | 'Empty Stomach' | 'After Breakfast' | 'After Dinner' | 'Bedtime';
export type VideoTopic = 'all' | 'diabetes' | 'thyroid' | 'general';

export interface BPReading {
  id: string;
  sys: number;
  dia: number;
  timestamp: string;
  note?: string;
  createdAt: number;
  isDefault?: boolean;
}

export interface SugarReading {
  id: string;
  val: number;
  timing: SugarTiming;
  timestamp: string;
  createdAt: number;
  isDefault?: boolean;
}

export interface MedicineReminder {
  id: string;
  name: string;
  time24: string; // HH:mm
  displayTime: string;
  instruction: MedicineInstruction;
  taken: boolean;
  period: 'morning' | 'day' | 'evening';
  isDefault?: boolean;
}

export interface AppointmentItem {
  id: string;
  title: string;
  doctor: string;
  badge: string;
  dateTimeLabel: string;
  note: string;
  reason?: string;
  patientName?: string;
  isDefault?: boolean;
  appointmentDate?: string; // YYYY-MM-DD
  shift?: 'morning' | 'evening';
}

export interface HealthVideo {
  id: string;
  topic: Exclude<VideoTopic, 'all'>;
  topicLabel: string;
  duration: string | null;
  language: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  thumbnailAlt: string;
  watchUrl?: string;
  embedUrl?: string;
  publishedLabel?: string;
  keyPoints?: string[];
  badgeTone: 'primary' | 'secondary';
}

export type VisitReason =
  | 'Diabetes Care'
  | 'Thyroid Management'
  | 'Hypertension & BP'
  | 'Internal Medicine'
  | 'Other';

export interface ClinicService {
  id: string;
  title: string;
  subtitle: string;
  reason: VisitReason;
  icon: string;
  tone: 'primary' | 'secondary';
}

export interface StatusBadgeInfo {
  label: string;
  shortLabel: string;
  tone: 'secondary' | 'warning' | 'error';
  icon: string;
}
