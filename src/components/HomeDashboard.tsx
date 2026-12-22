import { buildWhatsAppUrl, CLINIC_INFO, CLINIC_SERVICES } from '../data/clinicData';
import type {
  BPReading,
  MedicineReminder,
  SugarReading,
  VisitReason,
  VitalsTab,
} from '../types/clinic';
import { classifyBP, classifySugar } from '../utils/storage';
import { ClinicImage } from './ClinicImage';

interface HomeDashboardProps {
  bpHistory: BPReading[];
  sugarHistory: SugarReading[];
  nextMedicine: MedicineReminder | null;
  onBookAppointment: (reason?: VisitReason) => void;
  onOpenVitals: (tab?: VitalsTab) => void;
  onOpenReminders: () => void;
}

function getStatusTextClass(tone: 'secondary' | 'warning' | 'error'): string {
  if (tone === 'error') return 'text-error';
  if (tone === 'warning') return 'text-warning';
  return 'text-secondary';
}

export function HomeDashboard({
  bpHistory,
  sugarHistory,
  nextMedicine,
  onBookAppointment,
  onOpenVitals,
  onOpenReminders,
}: HomeDashboardProps) {
  const latestBP = bpHistory[0];
  const latestSugar = sugarHistory[0];
  const bpStatus = latestBP ? classifyBP(latestBP.sys, latestBP.dia) : null;
  const sugarStatus = latestSugar ? classifySugar(latestSugar.val, latestSugar.timing) : null;

  return (
    <div className="flex flex-col gap-section">
      {/* Top 2-column area on desktop: Doctor Hero + Health Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-section items-stretch">
        {/* Doctor Profile Hero Card */}
        <article className="lg:col-span-7 h-full bg-surface-container-lowest rounded-xl p-gutter-lg lg:p-6 shadow-sm border border-outline-variant/40 flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-md">
            <header className="flex items-center gap-gutter-md">
              <ClinicImage
                src={CLINIC_INFO.doctorPhotoUrl}
                alt={CLINIC_INFO.doctorName}
                fallbackIcon="person"
                className="w-20 h-20 lg:w-24 lg:h-24 rounded-xl object-cover object-top border border-outline-variant/40 shrink-0"
              />
              <div className="flex flex-col gap-gutter-xs min-w-0">
                <span
                  role="status"
                  className="self-start inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    verified
                  </span>
                  <span>{CLINIC_INFO.locationBadge}</span>
                </span>
                <h2 className="font-headline text-headline-md text-on-surface text-balance">
                  {CLINIC_INFO.doctorName}
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  {CLINIC_INFO.doctorRole}
                </p>
              </div>
            </header>

            <div className="bg-surface-container-low rounded-md p-gutter-md flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-primary text-[20px] shrink-0" aria-hidden="true">
                  schedule
                </span>
                <div>
                  <p className="font-label text-label-md text-on-surface">{CLINIC_INFO.opdLabel}</p>
                  <p className="font-body text-body-md text-on-surface-variant tabular-nums">
                    {CLINIC_INFO.opdHours}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <footer className="grid grid-cols-1 gap-gutter-xs">
            <a
              href={buildWhatsAppUrl(
                `Namaste SS Clinic, I would like to book an appointment with ${CLINIC_INFO.doctorName}.`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-gutter-sm min-h-[48px] px-gutter-lg py-gutter-md rounded-md bg-whatsapp text-on-whatsapp font-label text-label-lg hover:opacity-95 transition-opacity duration-state-change"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                chat
              </span>
              <span>Book Appointment on WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={() => onBookAppointment()}
              className="min-h-[36px] text-primary font-label text-label-sm hover:underline"
            >
              Or fill patient details first
            </button>
          </footer>
        </article>

        {/* Today's Health Snapshot */}
        <section aria-labelledby="vitals-heading" className="lg:col-span-5 flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 id="vitals-heading" className="font-headline text-title-lg text-on-surface">
              Your Health Today
            </h2>
            <button
              type="button"
              onClick={() => onOpenVitals('bp')}
              className="font-label text-label-md text-primary hover:underline whitespace-nowrap shrink-0"
            >
              View History
            </button>
          </div>

          <div className="grid grid-cols-2 gap-gutter-md items-stretch flex-1">
            <button
              type="button"
              onClick={() => onOpenVitals('bp')}
              className="h-full text-left bg-surface-container-lowest rounded-lg p-gutter-md shadow-sm border border-outline-variant/40 flex flex-col justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors duration-state-change"
            >
              <div className="w-full flex items-center justify-between gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface-variant">
                  Blood Pressure
                </span>
                <span className="material-symbols-outlined text-secondary text-[20px] shrink-0" aria-hidden="true">
                  favorite
                </span>
              </div>
              <div>
                <p className="font-mono text-mono-lg text-on-surface tabular-nums">
                  {latestBP ? `${latestBP.sys}/${latestBP.dia}` : 'No reading'}
                </p>
                <p className={`font-body text-label-sm ${latestBP && bpStatus ? getStatusTextClass(bpStatus.tone) : 'text-on-surface-variant'}`}>
                  {latestBP && bpStatus ? `mmHg • ${bpStatus.shortLabel}` : 'Tap to log reading'}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onOpenVitals('sugar')}
              className="h-full text-left bg-surface-container-lowest rounded-lg p-gutter-md shadow-sm border border-outline-variant/40 flex flex-col justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors duration-state-change"
            >
              <div className="w-full flex items-center justify-between gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface-variant">
                  Blood Sugar
                </span>
                <span className="material-symbols-outlined text-primary text-[20px] shrink-0" aria-hidden="true">
                  water_drop
                </span>
              </div>
              <div>
                <p className="font-mono text-mono-lg text-on-surface tabular-nums">
                  {latestSugar ? latestSugar.val : 'No reading'}
                </p>
                <p className={`font-body text-label-sm ${latestSugar && sugarStatus ? getStatusTextClass(sugarStatus.tone) : 'text-on-surface-variant'}`}>
                  {latestSugar && sugarStatus ? `mg/dL • ${latestSugar.timing === 'After Meal (PP)' ? 'PP' : latestSugar.timing}` : 'Tap to log reading'}
                </p>
              </div>
            </button>
          </div>

          {/* Next Medicine Reminder Strip */}
          <button
            type="button"
            onClick={onOpenReminders}
            className="w-full text-left bg-surface-container-lowest rounded-lg p-gutter-md border border-outline-variant/50 hover:bg-surface-container-low transition-colors duration-state-change flex items-center justify-between gap-gutter-md"
          >
            <div className="flex items-center gap-gutter-md min-w-0">
              <div
                className={`w-11 h-11 rounded-md flex items-center justify-center shrink-0 ${
                  nextMedicine
                    ? 'bg-warning-container text-on-warning-container'
                    : 'bg-secondary-container text-on-secondary-container'
                }`}
              >
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                  {nextMedicine ? 'medication' : 'check_circle'}
                </span>
              </div>
              <div className="min-w-0">
                <p className="font-title text-title-md text-on-surface truncate">
                  {nextMedicine ? nextMedicine.name : 'All Doses Taken Today'}
                </p>
                <p className="font-body text-body-md text-on-surface-variant truncate tabular-nums">
                  {nextMedicine
                    ? `Due at ${nextMedicine.displayTime} • ${nextMedicine.instruction}`
                    : 'Great job staying on schedule'}
                </p>
              </div>
            </div>
            <span className="material-symbols-outlined text-on-surface-variant text-[22px] shrink-0" aria-hidden="true">
              chevron_right
            </span>
          </button>
        </section>
      </div>

      {/* Clinic Services */}
      <section aria-labelledby="services-heading" className="flex flex-col gap-gutter-md">
        <h2 id="services-heading" className="font-headline text-title-lg text-on-surface">
          Clinic Services
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
          {CLINIC_SERVICES.map((service) => (
            <button
              key={service.id}
              type="button"
              onClick={() => onBookAppointment(service.reason)}
              className="h-full text-left bg-surface-container-lowest rounded-lg p-gutter-md border border-outline-variant/50 hover:bg-surface-container-low transition-colors duration-state-change flex flex-col gap-gutter-sm"
            >
              <div
                className={`w-10 h-10 rounded-md flex items-center justify-center shrink-0 ${
                  service.tone === 'primary'
                    ? 'bg-surface-container text-primary'
                    : 'bg-secondary-container/50 text-secondary'
                }`}
              >
                {service.icon === 'endocrine' ? (
                  <svg
                    viewBox="0 0 24 24"
                    className="w-[22px] h-[22px]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 7v10" />
                    <path d="M12 11c-1.8-2.5-5.5-2.8-6.5-.5-.9 2-.3 5.3 1.9 6.3 2 .9 3.6-.8 4.6-2.3" />
                    <path d="M12 11c1.8-2.5 5.5-2.8 6.5-.5.9 2 .3 5.3-1.9 6.3-2 .9-3.6-.8-4.6-2.3" />
                  </svg>
                ) : (
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                    {service.icon}
                  </span>
                )}
              </div>
              <div>
                <h3 className="font-title text-title-md text-on-surface">{service.title}</h3>
                <p className="font-body text-body-md text-on-surface-variant">{service.subtitle}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Visit SS Clinic, Bareilly */}
      <section aria-labelledby="clinic-contact-heading" className="flex flex-col gap-gutter-md">
        <h2 id="clinic-contact-heading" className="font-headline text-title-lg text-on-surface">
          Visit SS Clinic, Bareilly
        </h2>
        <article className="bg-surface-container-lowest rounded-xl p-gutter-lg shadow-sm border border-outline-variant/40 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-md">
          <div className="flex items-start gap-gutter-md">
            <div className="w-11 h-11 rounded-md bg-surface-container text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                location_on
              </span>
            </div>
            <div>
              <h3 className="font-title text-title-md text-on-surface">
                {CLINIC_INFO.branchTitle}
              </h3>
              <p className="font-body text-body-md text-on-surface-variant text-pretty">
                {CLINIC_INFO.address}
              </p>
              <p className="font-mono text-mono-md text-primary mt-1 tabular-nums">
                {CLINIC_INFO.phoneDisplay}
              </p>
            </div>
          </div>

          <footer className="grid grid-cols-2 gap-gutter-sm lg:shrink-0 lg:min-w-[300px]">
            <a
              href={CLINIC_INFO.phoneHref}
              className="inline-flex items-center justify-center gap-gutter-xs min-h-[48px] px-gutter-md py-gutter-sm rounded-md bg-surface-container-lowest border border-outline-variant text-primary font-label text-label-lg hover:bg-surface-container-low transition-colors duration-state-change whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                call
              </span>
              <span>Call Clinic</span>
            </a>

            <a
              href={CLINIC_INFO.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-gutter-xs min-h-[48px] px-gutter-md py-gutter-sm rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                directions
              </span>
              <span>Google Maps</span>
            </a>
          </footer>
        </article>
      </section>

      {/* Local Data Reassurance */}
      <p className="font-body text-label-sm text-on-surface-variant text-center text-balance pb-gutter-sm">
        No login required • Your health records stay privately on your phone
      </p>
    </div>
  );
}
