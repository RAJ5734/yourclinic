import { useEffect, useRef, useState } from 'react';
import { buildWhatsAppUrl } from '../data/clinicData';
import type {
  AppointmentItem,
  MedicineInstruction,
  MedicineReminder,
  RemindersTab,
} from '../types/clinic';
import type { NotificationPermissionState } from '../utils/notifications';
import { formatTime12Hour, getPeriodFromTime, isValidTime24 } from '../utils/storage';

interface RemindersScreenProps {
  medicines: MedicineReminder[];
  appointments: AppointmentItem[];
  notificationPermission: NotificationPermissionState;
  onEnableNotifications: () => void;
  onTestNotification: () => void;
  onToggleMedicine: (id: string) => void;
  onAddMedicine: (reminder: MedicineReminder) => void;
  onDeleteMedicine: (id: string) => void;
  onResetDay: () => void;
  onAddAppointment: (appointment: AppointmentItem) => void;
  onDeleteAppointment: (id: string) => void;
  onRescheduleAppointment: (id: string, newDate: string, newSlot: string) => void;
}

function getPeriodIcon(period: MedicineReminder['period'], taken: boolean) {
  if (period === 'morning') {
    return {
      icon: 'wb_twilight',
      boxClass: taken
        ? 'bg-secondary-container/60 text-secondary'
        : 'bg-surface-container text-primary',
    };
  }
  if (period === 'day') {
    return {
      icon: 'sunny',
      boxClass: taken
        ? 'bg-secondary-container/60 text-secondary'
        : 'bg-warning-container text-on-warning-container',
    };
  }
  return {
    icon: 'bedtime',
    boxClass: taken
      ? 'bg-secondary-container/60 text-secondary'
      : 'bg-surface-container text-primary',
  };
}

export function RemindersScreen({
  medicines,
  appointments,
  notificationPermission,
  onEnableNotifications,
  onTestNotification,
  onToggleMedicine,
  onAddMedicine,
  onDeleteMedicine,
  onResetDay,
  onAddAppointment,
  onDeleteAppointment,
  onRescheduleAppointment,
}: RemindersScreenProps) {
  const [activeTab, setActiveTab] = useState<RemindersTab>('medicines');
  const [medName, setMedName] = useState('');
  const [medTime, setMedTime] = useState('21:00');
  const [medNote, setMedNote] = useState<MedicineInstruction>('After Meal');
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');
  const successTimerRef = useRef<number | null>(null);

  const [apptTitle, setApptTitle] = useState('');
  const [apptDate, setApptDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [apptSlot, setApptSlot] = useState('Morning OPD (9:00 AM – 11:00 AM)');
  const [apptNote, setApptNote] = useState('');
  const [apptError, setApptError] = useState('');
  const [apptSuccess, setApptSuccess] = useState('');
  const apptSuccessTimerRef = useRef<number | null>(null);

  const [reschedulingApptId, setReschedulingApptId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [rescheduleSlot, setRescheduleSlot] = useState('Morning OPD (9:00 AM – 11:00 AM)');

  useEffect(() => {
    return () => {
      if (successTimerRef.current) window.clearTimeout(successTimerRef.current);
      if (apptSuccessTimerRef.current) window.clearTimeout(apptSuccessTimerRef.current);
    };
  }, []);

  const takenCount = medicines.filter((m) => m.taken).length;

  const handleSaveAppointment = (e: React.FormEvent) => {
    e.preventDefault();
    setApptError('');
    setApptSuccess('');

    const titleTrimmed = apptTitle.trim();
    if (!titleTrimmed) {
      setApptError('Please enter an appointment title.');
      return;
    }
    if (!apptDate) {
      setApptError('Please select an appointment date.');
      return;
    }

    const parsedDate = new Date(apptDate);
    const dateFormatted = Number.isNaN(parsedDate.getTime())
      ? apptDate
      : parsedDate.toLocaleDateString('en-IN', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        });

    const dateTimeLabel = `${dateFormatted} • ${apptSlot}`;
    const noteTrimmed = apptNote.trim() || 'SS Clinic Consultation';
    const isEvening = apptSlot.toLowerCase().includes('evening') || apptSlot.toLowerCase().includes('5:00');
    const shift = isEvening ? 'evening' : 'morning';

    const newAppt: AppointmentItem = {
      id: `appt-${Date.now()}`,
      title: titleTrimmed,
      doctor: 'Dr. Sudhir Kumar Yadav, MD • SS Clinic',
      badge: 'Reminder',
      dateTimeLabel,
      note: noteTrimmed,
      appointmentDate: apptDate,
      shift,
    };

    onAddAppointment(newAppt);
    setApptTitle('');
    setApptNote('');
    setApptSuccess(`Added reminder for ${titleTrimmed}.`);
    if (apptSuccessTimerRef.current) window.clearTimeout(apptSuccessTimerRef.current);
    apptSuccessTimerRef.current = window.setTimeout(() => setApptSuccess(''), 3000);
  };

  const handleSaveReminder = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    const trimmed = medName.trim();
    if (!trimmed) {
      setFormError('Please enter a medicine name and dose.');
      return;
    }
    if (!isValidTime24(medTime)) {
      setFormError('Please choose a valid reminder time.');
      return;
    }

    const newReminder: MedicineReminder = {
      id: `med-${Date.now()}`,
      name: trimmed,
      time24: medTime,
      displayTime: formatTime12Hour(medTime),
      instruction: medNote,
      taken: false,
      period: getPeriodFromTime(medTime),
    };

    onAddMedicine(newReminder);
    setMedName('');
    setFormSuccess(`Added ${trimmed} at ${newReminder.displayTime}.`);
    if (successTimerRef.current) window.clearTimeout(successTimerRef.current);
    successTimerRef.current = window.setTimeout(() => setFormSuccess(''), 3000);
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Segmented Tabs */}
      <div
        role="tablist"
        aria-label="Reminder categories"
        className="grid grid-cols-2 gap-gutter-xs p-gutter-xs rounded-lg bg-surface-container max-w-[460px] w-full"
      >
        <button
          role="tab"
          type="button"
          id="tab-medicines"
          aria-selected={activeTab === 'medicines'}
          aria-controls="panel-medicines"
          onClick={() => setActiveTab('medicines')}
          className={`min-h-[44px] rounded-md font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ${
            activeTab === 'medicines'
              ? 'bg-surface-container-lowest text-primary shadow-sm'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          Medicines
        </button>

        <button
          role="tab"
          type="button"
          id="tab-appointments"
          aria-selected={activeTab === 'appointments'}
          aria-controls="panel-appointments"
          onClick={() => setActiveTab('appointments')}
          className={`min-h-[44px] rounded-md font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ${
            activeTab === 'appointments'
              ? 'bg-surface-container-lowest text-primary shadow-sm'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          Appointments
        </button>
      </div>

      {/* Browser / Device Notification Control */}
      <article className="bg-surface-container-lowest rounded-lg p-gutter-md border border-outline-variant/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm min-w-0">
          <div className="w-10 h-10 rounded-md bg-surface-container text-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {notificationPermission === 'granted' ? 'notifications_active' : 'notifications'}
            </span>
          </div>
          <div className="min-w-0">
            <p className="font-title text-title-md text-on-surface">
              {notificationPermission === 'granted'
                ? 'Device Alerts Enabled'
                : notificationPermission === 'denied'
                  ? 'Notifications Blocked'
                  : notificationPermission === 'unsupported'
                    ? 'In-App Alerts Active'
                    : 'Enable Reminder Alerts'}
            </p>
            <p className="font-body text-label-sm text-on-surface-variant">
              {notificationPermission === 'granted'
                ? 'Alerts fire at scheduled medicine times while the app is open.'
                : notificationPermission === 'denied'
                  ? 'Allow notifications in your browser settings to get alerts.'
                  : notificationPermission === 'unsupported'
                    ? 'Reminders show as banners inside the app at due times.'
                    : 'Get notified in your browser when a medicine dose is due.'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-gutter-xs shrink-0">
          {notificationPermission === 'default' && (
            <button
              type="button"
              onClick={onEnableNotifications}
              className="min-h-[40px] px-gutter-md rounded-md bg-primary text-on-primary font-label text-label-sm hover:bg-primary-container transition-colors duration-state-change whitespace-nowrap"
            >
              Enable Alerts
            </button>
          )}
          {notificationPermission === 'granted' && (
            <button
              type="button"
              onClick={onTestNotification}
              className="min-h-[40px] px-gutter-md rounded-md bg-surface-container-low text-primary border border-outline-variant font-label text-label-sm hover:bg-surface-container transition-colors duration-state-change whitespace-nowrap"
            >
              Test Alert
            </button>
          )}
        </div>
      </article>

      {/* Medicines Panel */}
      {activeTab === 'medicines' && (
        <div
          role="tabpanel"
          id="panel-medicines"
          aria-labelledby="tab-medicines"
          className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start"
        >
          <section className="lg:col-span-7 flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="font-headline text-title-lg text-on-surface">Today&apos;s Schedule</h2>
              <div className="flex items-center gap-gutter-xs">
                <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm whitespace-nowrap tabular-nums">
                  {medicines.length} Daily {medicines.length === 1 ? 'Dose' : 'Doses'} • {takenCount} Taken
                </span>
                {takenCount > 0 && (
                  <button
                    type="button"
                    onClick={onResetDay}
                    className="min-h-[36px] px-2.5 rounded-md text-primary hover:bg-surface-container-low font-label text-label-sm whitespace-nowrap transition-colors duration-state-change"
                  >
                    Reset Day
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              {medicines.map((med) => {
                const { icon, boxClass } = getPeriodIcon(med.period, med.taken);
                const isEveningUntaken = med.period === 'evening' && !med.taken;
                return (
                  <article
                    key={med.id}
                    className="bg-surface-container-lowest rounded-lg p-gutter-md border border-outline-variant/40 flex items-center justify-between gap-gutter-md"
                  >
                    <div className="flex items-center gap-gutter-md min-w-0">
                      <div
                        className={`w-11 h-11 rounded-md flex items-center justify-center shrink-0 ${boxClass}`}
                      >
                        <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                          {icon}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-title text-title-md text-on-surface truncate">
                          {med.name}
                        </h3>
                        <p className="font-body text-body-md text-on-surface-variant tabular-nums truncate">
                          {med.displayTime} • {med.instruction}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-gutter-xs shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleMedicine(med.id)}
                        aria-pressed={med.taken}
                        className={`min-h-[44px] px-gutter-md rounded-full font-label text-label-md inline-flex items-center gap-gutter-xs whitespace-nowrap transition-colors duration-state-change ${
                          med.taken
                            ? 'bg-secondary-container text-on-secondary-container'
                            : isEveningUntaken
                              ? 'bg-surface-container-low text-primary border border-outline-variant'
                              : 'bg-primary text-on-primary'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          {med.taken ? 'check_circle' : isEveningUntaken ? 'schedule' : 'done'}
                        </span>
                        <span>
                          {med.taken ? 'Taken' : isEveningUntaken ? med.displayTime : 'Mark'}
                        </span>
                      </button>

                      {!med.isDefault && (
                        <button
                          type="button"
                          onClick={() => onDeleteMedicine(med.id)}
                          aria-label={`Remove ${med.name}`}
                          className="w-9 h-9 rounded-full inline-flex items-center justify-center text-outline hover:text-error hover:bg-error-container/40 transition-colors duration-state-change"
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            delete
                          </span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Add Medicine Reminder Form */}
          <form
            onSubmit={handleSaveReminder}
            noValidate
            className="lg:col-span-5 bg-surface-container-lowest rounded-xl p-gutter-lg border border-outline-variant/50 flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-title-lg text-on-surface">Add Medicine Reminder</h2>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">
                Medicine Name &amp; Dose
              </span>
              <input
                type="text"
                maxLength={80}
                value={medName}
                onChange={(e) => {
                  setMedName(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="e.g. Atorvastatin 10mg"
                className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-lg text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
              />
            </label>

            <div className="grid grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Time</span>
                <input
                  type="time"
                  value={medTime}
                  onChange={(e) => {
                    setMedTime(e.target.value);
                    if (formError) setFormError('');
                  }}
                  className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-mono text-body-lg text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Instruction</span>
                <select
                  value={medNote}
                  onChange={(e) => setMedNote(e.target.value as MedicineInstruction)}
                  className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-sm py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
                >
                  <option value="After Meal">After Meal</option>
                  <option value="Before Meal">Before Meal</option>
                  <option value="Empty Stomach">Empty Stomach</option>
                  <option value="After Breakfast">After Breakfast</option>
                  <option value="After Dinner">After Dinner</option>
                  <option value="Bedtime">Bedtime</option>
                </select>
              </label>
            </div>

            {formError && (
              <p role="alert" className="font-body text-body-md text-error">
                {formError}
              </p>
            )}
            {formSuccess && (
              <p role="status" className="font-label text-label-md text-secondary">
                {formSuccess}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex items-center justify-center min-h-[48px] px-gutter-xl py-gutter-md rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change"
            >
              Save Reminder
            </button>
          </form>
        </div>
      )}

      {/* Appointments Panel */}
      {activeTab === 'appointments' && (
        <div
          role="tabpanel"
          id="panel-appointments"
          aria-labelledby="tab-appointments"
          className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start"
        >
          <section className="lg:col-span-7 flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-title-lg text-on-surface">Scheduled Appointments</h2>
            {appointments.length === 0 ? (
              <div className="bg-surface-container-lowest rounded-lg p-gutter-lg border border-outline-variant/40 text-center py-8">
                <p className="font-body text-body-md text-on-surface-variant">
                  No appointment reminders added yet. Add your upcoming clinic visit using the form on the right.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-gutter-md">
                {appointments.map((appt) => (
                  <article
                    key={appt.id}
                    className="bg-surface-container-lowest rounded-xl p-gutter-lg shadow-sm border border-outline-variant/40 flex flex-col justify-between gap-gutter-md"
                  >
                    <div className="flex flex-col gap-gutter-md">
                      <header className="flex items-start justify-between gap-gutter-sm">
                        <div>
                          <h2 className="font-headline text-title-lg text-on-surface">{appt.title}</h2>
                          <p className="font-body text-body-md text-on-surface-variant">{appt.doctor}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <span
                            className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm whitespace-nowrap ${
                              appt.badge === 'Requested'
                                ? 'bg-secondary-container text-on-secondary-container'
                                : 'bg-warning-container text-on-warning-container'
                            }`}
                          >
                            {appt.badge}
                          </span>
                          {!appt.isDefault && (
                            <button
                              type="button"
                              onClick={() => onDeleteAppointment(appt.id)}
                              aria-label={`Remove ${appt.title}`}
                              className="w-8 h-8 rounded-full inline-flex items-center justify-center text-outline hover:text-error hover:bg-error-container/40 transition-colors duration-state-change"
                            >
                              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                                delete
                              </span>
                            </button>
                          )}
                        </div>
                      </header>

                      <div className="bg-surface-container-low rounded-md p-gutter-md flex items-center gap-gutter-sm">
                        <span className="material-symbols-outlined text-primary text-[22px] shrink-0" aria-hidden="true">
                          event
                        </span>
                        <div>
                          <p className="font-title text-title-md text-on-surface tabular-nums">
                            {appt.dateTimeLabel}
                          </p>
                          <p className="font-body text-body-md text-on-surface-variant">{appt.note}</p>
                        </div>
                      </div>
                    </div>

                    <footer>
                      {(() => {
                        const todayKey = new Date().toISOString().split('T')[0];
                        const isPast = appt.appointmentDate && appt.appointmentDate < todayKey;
                        const isRescheduling = reschedulingApptId === appt.id;

                        if (isPast) {
                          if (isRescheduling) {
                            return (
                              <div className="flex flex-col gap-3 pt-3 border-t border-outline-variant/30">
                                <p className="font-title text-title-sm text-on-surface">Reschedule Appointment</p>
                                <label className="flex flex-col gap-1">
                                  <span className="font-label text-label-xs text-on-surface-variant">New Date</span>
                                  <input
                                    type="date"
                                    value={rescheduleDate}
                                    onChange={(e) => setRescheduleDate(e.target.value)}
                                    className="min-h-[40px] w-full rounded-md bg-surface-container-low border border-outline-variant px-3 py-1 font-body text-body-md text-on-surface outline-none tabular-nums"
                                  />
                                </label>
                                <label className="flex flex-col gap-1">
                                  <span className="font-label text-label-xs text-on-surface-variant">New Slot</span>
                                  <select
                                    value={rescheduleSlot}
                                    onChange={(e) => setRescheduleSlot(e.target.value)}
                                    className="min-h-[40px] w-full rounded-md bg-surface-container-low border border-outline-variant px-2 py-1 font-body text-body-sm text-on-surface outline-none"
                                  >
                                    <option value="Morning OPD (9:00 AM – 11:00 AM)">Morning OPD (9:00 AM – 11:00 AM)</option>
                                    <option value="Evening OPD (5:00 PM – 7:00 PM)">Evening OPD (5:00 PM – 7:00 PM)</option>
                                  </select>
                                </label>
                                <div className="grid grid-cols-2 gap-2 mt-1">
                                  <button
                                    type="button"
                                    onClick={() => setReschedulingApptId(null)}
                                    className="min-h-[40px] rounded-md bg-surface-container text-on-surface font-label text-label-sm hover:bg-surface-container-low transition-colors"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onRescheduleAppointment(appt.id, rescheduleDate, rescheduleSlot);
                                      setReschedulingApptId(null);
                                    }}
                                    className="min-h-[40px] rounded-md bg-primary text-on-primary font-label text-label-sm hover:bg-primary-container transition-colors shadow-sm"
                                  >
                                    Confirm
                                  </button>
                                </div>
                              </div>
                            );
                          }

                          return (
                            <div className="flex flex-col gap-2 pt-2 border-t border-outline-variant/30">
                              <p className="font-label text-label-sm text-error font-medium">
                                Past appointment date. Please mark as Done or Reschedule.
                              </p>
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => onDeleteAppointment(appt.id)}
                                  className="min-h-[44px] rounded-md bg-error text-on-error font-label text-label-md hover:bg-error/90 transition-colors inline-flex items-center justify-center gap-1 shadow-sm"
                                >
                                  <span className="material-symbols-outlined text-[18px]">done</span>
                                  <span>Done</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReschedulingApptId(appt.id);
                                    setRescheduleDate(todayKey);
                                  }}
                                  className="min-h-[44px] rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors inline-flex items-center justify-center gap-1 shadow-sm"
                                >
                                  <span className="material-symbols-outlined text-[18px]">event_repeat</span>
                                  <span>Reschedule</span>
                                </button>
                              </div>
                            </div>
                          );
                        }
                        return (
                          <a
                            href={buildWhatsAppUrl(
                              `Namaste SS Clinic, I would like to reschedule my ${appt.title} appointment currently scheduled for ${appt.dateTimeLabel}.`,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full inline-flex items-center justify-center gap-gutter-sm min-h-[48px] px-gutter-lg py-gutter-md rounded-md bg-whatsapp text-on-whatsapp font-label text-label-lg hover:opacity-95 transition-opacity duration-state-change"
                          >
                            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                              chat
                            </span>
                            <span>Reschedule on WhatsApp</span>
                          </a>
                        );
                      })()}
                    </footer>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Add Appointment Reminder Form */}
          <form
            onSubmit={handleSaveAppointment}
            noValidate
            className="lg:col-span-5 bg-surface-container-lowest rounded-xl p-gutter-lg border border-outline-variant/50 flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-title-lg text-on-surface">Add Appointment Reminder</h2>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Appointment Title</span>
              <input
                type="text"
                maxLength={80}
                value={apptTitle}
                onChange={(e) => {
                  setApptTitle(e.target.value);
                  if (apptError) setApptError('');
                }}
                placeholder="e.g. Diabetes Follow-up Checkup"
                className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-lg text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Appointment Date</span>
              <input
                type="date"
                value={apptDate}
                onChange={(e) => {
                  setApptDate(e.target.value);
                  if (apptError) setApptError('');
                }}
                className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-lg text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none tabular-nums"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">OPD Slot &amp; Time</span>
              <select
                value={apptSlot}
                onChange={(e) => setApptSlot(e.target.value)}
                className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-sm py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
              >
                <option value="Morning OPD (9:00 AM – 11:00 AM)">Morning OPD (9:00 AM – 11:00 AM)</option>
                <option value="Evening OPD (5:00 PM – 7:00 PM)">Evening OPD (5:00 PM – 7:00 PM)</option>
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Note / Instructions</span>
              <input
                type="text"
                maxLength={120}
                value={apptNote}
                onChange={(e) => {
                  setApptNote(e.target.value);
                  if (apptError) setApptError('');
                }}
                placeholder="e.g. Bring fasting sugar &amp; BP log"
                className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-lg text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
              />
            </label>

            {apptError && (
              <p role="alert" className="font-body text-body-md text-error">
                {apptError}
              </p>
            )}
            {apptSuccess && (
              <p role="status" className="font-label text-label-md text-secondary">
                {apptSuccess}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex items-center justify-center min-h-[48px] px-gutter-xl py-gutter-md rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change"
            >
              Save Appointment Reminder
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
