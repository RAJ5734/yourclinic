import type {
  AppointmentItem,
  BPReading,
  ClinicService,
  HealthVideo,
  MedicineReminder,
  SugarReading,
  VisitReason,
} from '../types/clinic';

export const CLINIC_INFO = {
  appName: 'SS Clinic Care',
  tagline: 'Your Health, In Your Hands',
  doctorName: 'Dr. Sudhir Kumar Yadav, MD',
  doctorShort: 'Dr. S. K. Yadav',
  doctorRole: 'Consultant Physician & Diabetologist',
  locationBadge: 'Bareilly • Open Today',
  opdLabel: 'Mon – Sat OPD Hours',
  opdHours: '9:00 AM – 11:00 AM • 5:00 PM – 7:00 PM',
  branchTitle: 'SS Clinic (Expert Care in Diabetes, thyroid and Internal Medicine)',
  address: 'Near Bajrang Dhaba, Pilibhit Bypass Road, Bareilly, UP 243006',
  phoneDisplay: '+91 73005 17682',
  phoneHref: 'tel:+917300517682',
  whatsappNumber: '917300517682',
  youtubeHandle: '@drsudhirmd',
  youtubeChannelId: 'UCMsozPcxr6FY8Bt6KAph6Zw',
  youtubeUrl: 'https://www.youtube.com/@drsudhirmd',
  youtubeSubscribeUrl: 'https://www.youtube.com/@drsudhirmd?sub_confirmation=1',
  mapsUrl: 'https://share.google/FK3NGx8h5QuVv5Hvb',
  logoUrl: '/Clinic_logo.jpeg',
  doctorPhotoUrl: '/doctor.jpeg',
  clinicPhotoUrl: '/Clinic_logo.jpeg',
};

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${CLINIC_INFO.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export const CLINIC_SERVICES: ClinicService[] = [
  {
    id: 'diabetes',
    title: 'Diabetes Care',
    subtitle: 'Type 1 Diabetes, Type 2 Diabetes, Gestational Diabetes Care',
    reason: 'Diabetes Care',
    icon: 'glucose',
    tone: 'primary',
  },
  {
    id: 'thyroid',
    title: 'Thyroid Care',
    subtitle: 'TSH & hormone balance',
    reason: 'Thyroid Management',
    icon: 'endocrine',
    tone: 'secondary',
  },
  {
    id: 'bp-heart',
    title: 'BP & Heart',
    subtitle: 'Blood Pressure, Echocardiography, ECG & Cardiac Risk Evaluation',
    reason: 'Hypertension & BP',
    icon: 'monitor_heart',
    tone: 'primary',
  },
  {
    id: 'general',
    title: 'Internal Medicine',
    subtitle: 'Adult Health, Complex Diseases & Comprehensive Care',
    reason: 'Internal Medicine',
    icon: 'medical_services',
    tone: 'secondary',
  },
];

export const VISIT_REASONS: { value: VisitReason; label: string }[] = [
  { value: 'Diabetes Care', label: 'Diabetes & Blood Sugar Follow-up' },
  { value: 'Thyroid Management', label: 'Thyroid Consultation' },
  { value: 'Hypertension & BP', label: 'Blood Pressure / Heart Checkup' },
  { value: 'Internal Medicine', label: 'General Fever / Illness' },
  { value: 'Other', label: 'Other Health Concern / Query' },
];

export const CLINIC_SLOTS = [
  {
    value: 'Morning (9 AM – 11 AM)',
    title: 'Morning OPD',
    hours: '9:00 AM – 11:00 AM',
  },
  {
    value: 'Evening (5 PM – 7 PM)',
    title: 'Evening OPD',
    hours: '5:00 PM – 7:00 PM',
  },
];

export const DEFAULT_BP_HISTORY: BPReading[] = [
  {
    id: 'bp-1',
    sys: 122,
    dia: 78,
    timestamp: 'Today, 8:15 AM',
    note: 'Resting',
    createdAt: 1766208900000,
    isDefault: true,
  },
  {
    id: 'bp-2',
    sys: 138,
    dia: 88,
    timestamp: 'Yesterday, 7:45 PM',
    createdAt: 1766163900000,
    isDefault: true,
  },
  {
    id: 'bp-3',
    sys: 124,
    dia: 80,
    timestamp: '18 Dec, 8:30 AM',
    createdAt: 1766037000000,
    isDefault: true,
  },
];

export const DEFAULT_BP_TREND_BASE = [126, 120, 130, 122, 124, 118, 122];

export const DEFAULT_SUGAR_HISTORY: SugarReading[] = [
  {
    id: 'sugar-1',
    val: 112,
    timing: 'Fasting',
    timestamp: 'Today, 7:30 AM',
    createdAt: 1766206200000,
    isDefault: true,
  },
  {
    id: 'sugar-2',
    val: 164,
    timing: 'After Meal (PP)',
    timestamp: 'Yesterday, 2:15 PM',
    createdAt: 1766144100000,
    isDefault: true,
  },
];

export const DEFAULT_MEDICINES: MedicineReminder[] = [
  {
    id: 'med-1',
    name: 'Thyronorm 50mcg',
    time24: '06:30',
    displayTime: '6:30 AM',
    instruction: 'Empty Stomach',
    taken: true,
    period: 'morning',
    isDefault: true,
  },
  {
    id: 'med-2',
    name: 'Metformin 500mg',
    time24: '08:30',
    displayTime: '8:30 AM',
    instruction: 'After Breakfast',
    taken: false,
    period: 'day',
    isDefault: true,
  },
  {
    id: 'med-3',
    name: 'Telma 40mg',
    time24: '21:30',
    displayTime: '9:30 PM',
    instruction: 'After Dinner',
    taken: false,
    period: 'evening',
    isDefault: true,
  },
];

export const DEFAULT_APPOINTMENTS: AppointmentItem[] = [
  {
    id: 'appt-1',
    title: 'Follow-up Visit',
    doctor: 'Dr. Sudhir Kumar Yadav, MD • SS Clinic',
    badge: 'In 5 Days',
    dateTimeLabel: 'Friday, 25 Dec • 11:00 AM',
    note: 'Bring fasting sugar & BP log',
    isDefault: true,
  },
];

export const HEALTH_VIDEOS: HealthVideo[] = [
  {
    id: 'syd2CLBtRLg',
    topic: 'diabetes',
    topicLabel: 'Diabetes',
    duration: '7:45',
    language: 'Hindi & English',
    publishedLabel: '6d ago',
    title: 'Stress से Diabetes? | Ayurveda vs Allopathic | Dr. Sudhir Yadav',
    description:
      'Understanding how stress affects blood sugar and comparing treatment approaches.',
    thumbnailUrl: 'https://i.ytimg.com/vi/syd2CLBtRLg/hqdefault.jpg',
    thumbnailAlt: 'Stress and Diabetes video by Dr. Sudhir Yadav',
    watchUrl: 'https://www.youtube.com/watch?v=syd2CLBtRLg',
    embedUrl: 'https://www.youtube-nocookie.com/embed/syd2CLBtRLg?rel=0',
    badgeTone: 'primary',
  },
  {
    id: 'iQwDmTcImGs',
    topic: 'diabetes',
    topicLabel: 'Diabetes',
    duration: '3:44',
    language: 'Hindi',
    publishedLabel: '2w ago',
    title: 'प्रेग्नेंसी में डायबिटीज? जानें सही जांच और रूटीन!',
    description:
      'Essential screening and daily routine tips for gestational diabetes care.',
    thumbnailUrl: 'https://i.ytimg.com/vi/iQwDmTcImGs/hqdefault.jpg',
    thumbnailAlt: 'Pregnancy diabetes video by Dr. Sudhir Yadav',
    watchUrl: 'https://www.youtube.com/watch?v=iQwDmTcImGs',
    embedUrl: 'https://www.youtube-nocookie.com/embed/iQwDmTcImGs?rel=0',
    badgeTone: 'primary',
  },
  {
    id: 'ZfvkkYAWSMA',
    topic: 'general',
    topicLabel: 'Health Care',
    duration: '5:42',
    language: 'Hindi & English',
    publishedLabel: '2mo ago',
    title: 'Dengue Home Management Step by Step | Diet, Platelets & Warning Signs',
    description:
      'Safe home care, hydration, diet guidance, and warning signs for dengue fever.',
    thumbnailUrl: 'https://i.ytimg.com/vi/ZfvkkYAWSMA/hqdefault.jpg',
    thumbnailAlt: 'Dengue home management video by Dr. Sudhir Yadav',
    watchUrl: 'https://www.youtube.com/watch?v=ZfvkkYAWSMA',
    embedUrl: 'https://www.youtube-nocookie.com/embed/ZfvkkYAWSMA?rel=0',
    badgeTone: 'secondary',
  },
  {
    id: 'dQw4w9WgXcQ', // Placeholder / additional educational video ID or valid ID
    topic: 'thyroid',
    topicLabel: 'Thyroid',
    duration: '6:15',
    language: 'Hindi',
    publishedLabel: '3mo ago',
    title: 'थायराइड में क्या खाएं और what to avoid? | Diet & TSH Control',
    description:
      'Dietary guidelines, lifestyle modifications, and tips for managing TSH levels effectively.',
    thumbnailUrl: 'https://i.ytimg.com/vi/syd2CLBtRLg/hqdefault.jpg',
    thumbnailAlt: 'Thyroid care video by Dr. Sudhir Yadav',
    watchUrl: 'https://www.youtube.com/watch?v=syd2CLBtRLg',
    embedUrl: 'https://www.youtube-nocookie.com/embed/syd2CLBtRLg?rel=0',
    badgeTone: 'secondary',
  },
  {
    id: 'iQwDmTcImGs',
    topic: 'general',
    topicLabel: 'Health Care',
    duration: '8:10',
    language: 'Hindi & English',
    publishedLabel: '4mo ago',
    title: 'High BP Control Tips | Blood Pressure & Heart Health Routine',
    description:
      'Daily habits, salt intake control, and monitoring tips for managing hypertension.',
    thumbnailUrl: 'https://i.ytimg.com/vi/iQwDmTcImGs/hqdefault.jpg',
    thumbnailAlt: 'Blood pressure control video by Dr. Sudhir Yadav',
    watchUrl: 'https://www.youtube.com/watch?v=iQwDmTcImGs',
    embedUrl: 'https://www.youtube-nocookie.com/embed/iQwDmTcImGs?rel=0',
    badgeTone: 'primary',
  },
];
