import { useEffect, useMemo, useState } from 'react';
import { AppShell } from './components/AppShell';
import { BookAppointment } from './components/BookAppointment';
import { HealthLibrary } from './components/HealthLibrary';
import { HomeDashboard } from './components/HomeDashboard';
import { RemindersScreen } from './components/RemindersScreen';
import { VitalsTracker } from './components/VitalsTracker';
import { CLINIC_INFO } from './data/clinicData';
import type {
  AppRoute,
  AppointmentItem,
  BPReading,
  MedicineReminder,
  SugarReading,
  VisitReason,
  VitalsTab,
} from './types/clinic';
import type { NotificationPermissionState } from './utils/notifications';
import {
  checkNotificationPermission,
  clearFiredAlertIds,
  getCurrentTime24,
  getNotificationPermission,
  getTodayDateKey,
  isNativePlatform,
  loadFiredAlertIds,
  requestNotificationPermission,
  saveFiredAlertIds,
  showBrowserNotification,
  syncNativeAppointmentSchedules,
  syncNativeMedicineSchedules,
} from './utils/notifications';
import {
  loadAppointments,
  loadBPHistory,
  loadMedicines,
  loadSugarHistory,
  saveAppointments,
  saveBPHistory,
  saveMedicines,
  saveSugarHistory,
} from './utils/storage';

const HEADER_META: Record<AppRoute, { title: string; subtitle: string }> = {
  home: {
    title: CLINIC_INFO.appName,
    subtitle: CLINIC_INFO.tagline,
  },
  vitals: {
    title: 'Vitals Tracker',
    subtitle: 'Saved locally on your phone',
  },
  reminders: {
    title: 'Reminders',
    subtitle: 'Medicines & Clinic Visits',
  },
  learn: {
    title: 'Health Library',
    subtitle: `Trusted Guides by ${CLINIC_INFO.doctorShort}`,
  },
  book: {
    title: 'Book Appointment',
    subtitle: `SS Clinic • ${CLINIC_INFO.doctorName}`,
  },
};

export default function App() {
  const [route, setRoute] = useState<AppRoute>('home');
  const [previousRoute, setPreviousRoute] = useState<AppRoute>('home');
  const [vitalsTab, setVitalsTab] = useState<VitalsTab>('bp');
  const [bookingReason, setBookingReason] = useState<VisitReason>('Diabetes Care');

  const [bpHistory, setBpHistory] = useState<BPReading[]>(() => loadBPHistory());
  const [sugarHistory, setSugarHistory] = useState<SugarReading[]>(() => loadSugarHistory());
  const [medicines, setMedicines] = useState<MedicineReminder[]>(() => loadMedicines());
  const [appointments, setAppointments] = useState<AppointmentItem[]>(() => loadAppointments());

  const [notificationPermission, setNotificationPermission] =
    useState<NotificationPermissionState>(() => getNotificationPermission());
  const [activeAlert, setActiveAlert] = useState<MedicineReminder | null>(null);

  // On native Android builds, read real Capacitor notification permission status on boot
  useEffect(() => {
    if (!isNativePlatform()) return;
    void checkNotificationPermission().then((status) => {
      setNotificationPermission(status);
    });
  }, []);

  // Keep native Android daily medicine and appointment alarms in sync whenever they change
  useEffect(() => {
    if (!isNativePlatform() || notificationPermission !== 'granted') return;
    void syncNativeMedicineSchedules(medicines);
    void syncNativeAppointmentSchedules(appointments);
  }, [medicines, appointments, notificationPermission]);

  // Check scheduled medicine & appointment reminders every 15 seconds while the app is open
  useEffect(() => {
    const checkDueReminders = () => {
      const nowTime = getCurrentTime24();
      const todayDateKey = getTodayDateKey();
      const fired = loadFiredAlertIds();
      let changed = false;

      for (const med of medicines) {
        if (med.taken) continue;
        if (med.time24 === nowTime && !fired.has(med.id)) {
          fired.add(med.id);
          changed = true;
          setActiveAlert(med);
          showBrowserNotification(
            `Medicine Reminder: ${med.name}`,
            `${med.displayTime} • ${med.instruction} — ${CLINIC_INFO.appName}`,
            med.id,
          );
        }
      }

      for (const appt of appointments) {
        const apptDateStr = appt.appointmentDate || todayDateKey;
        if (apptDateStr !== todayDateKey) continue;
        const isEvening = appt.shift === 'evening' || appt.dateTimeLabel.toLowerCase().includes('evening') || appt.dateTimeLabel.toLowerCase().includes('5:00');
        const targetTime = isEvening ? '16:00' : '08:00';
        const apptAlertId = `appt-alert-${appt.id}`;

        if (targetTime === nowTime && !fired.has(apptAlertId)) {
          fired.add(apptAlertId);
          changed = true;
          showBrowserNotification(
            `Appointment Reminder: ${appt.title}`,
            `${appt.dateTimeLabel} • ${appt.doctor} — ${CLINIC_INFO.appName}`,
            apptAlertId,
          );
        }
      }

      if (changed) {
        saveFiredAlertIds(fired);
      }
    };

    checkDueReminders();
    const intervalId = window.setInterval(checkDueReminders, 15000);
    return () => window.clearInterval(intervalId);
  }, [medicines, appointments]);

  const handleEnableNotifications = async () => {
    const result = await requestNotificationPermission();
    setNotificationPermission(result);
    if (result === 'granted') {
      if (isNativePlatform()) {
        await syncNativeMedicineSchedules(medicines);
        await syncNativeAppointmentSchedules(appointments);
      }
      showBrowserNotification(
        `${CLINIC_INFO.appName} Alerts Enabled`,
        'You will receive reminders when scheduled medicines and appointments are due.',
        'ss-clinic-enabled',
      );
    }
  };

  const handleTestNotification = () => {
    const sample = medicines.find((m) => !m.taken) || medicines[0];
    if (sample) {
      setActiveAlert(sample);
      showBrowserNotification(
        `Test Medicine Reminder: ${sample.name}`,
        `${sample.displayTime} • ${sample.instruction} — ${CLINIC_INFO.appName}`,
        'ss-clinic-test-med',
      );
    }
    const sampleAppt = appointments[0];
    if (sampleAppt) {
      showBrowserNotification(
        `Test Appointment Reminder: ${sampleAppt.title}`,
        `${sampleAppt.dateTimeLabel} • ${sampleAppt.doctor} — ${CLINIC_INFO.appName}`,
        'ss-clinic-test-appt',
      );
    }
  };

  const navigateTo = (next: AppRoute) => {
    if (next !== route) {
      if (route !== 'book') {
        setPreviousRoute(route);
      }
      setRoute(next);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const handleBookAppointment = (reason?: VisitReason) => {
    if (reason) {
      setBookingReason(reason);
    }
    navigateTo('book');
  };

  const handleOpenVitals = (tab: VitalsTab = 'bp') => {
    setVitalsTab(tab);
    navigateTo('vitals');
  };

  const handleAddBP = (reading: BPReading) => {
    setBpHistory((prev) => {
      const updated = [reading, ...prev];
      saveBPHistory(updated);
      return updated;
    });
  };

  const handleDeleteBP = (id: string) => {
    setBpHistory((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      if (updated.length === 0) return prev;
      saveBPHistory(updated);
      return updated;
    });
  };

  const handleAddSugar = (reading: SugarReading) => {
    setSugarHistory((prev) => {
      const updated = [reading, ...prev];
      saveSugarHistory(updated);
      return updated;
    });
  };

  const handleDeleteSugar = (id: string) => {
    setSugarHistory((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      if (updated.length === 0) return prev;
      saveSugarHistory(updated);
      return updated;
    });
  };

  const handleToggleMedicine = (id: string) => {
    setMedicines((prev) => {
      const updated = prev.map((item) =>
        item.id === id ? { ...item, taken: !item.taken } : item,
      );
      saveMedicines(updated);
      return updated;
    });
    if (activeAlert?.id === id) {
      setActiveAlert(null);
    }
  };

  const handleAddMedicine = (reminder: MedicineReminder) => {
    setMedicines((prev) => {
      const updated = [...prev, reminder].sort((a, b) => a.time24.localeCompare(b.time24));
      saveMedicines(updated);
      return updated;
    });
  };

  const handleResetMedicinesDay = () => {
    clearFiredAlertIds();
    setActiveAlert(null);
    setMedicines((prev) => {
      const updated = prev.map((item) => ({ ...item, taken: false }));
      saveMedicines(updated);
      return updated;
    });
  };

  const handleDeleteMedicine = (id: string) => {
    setMedicines((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      saveMedicines(updated);
      return updated;
    });
    if (activeAlert?.id === id) {
      setActiveAlert(null);
    }
  };

  const handleSaveAppointment = (appointment: AppointmentItem) => {
    setAppointments((prev) => {
      const updated = [appointment, ...prev];
      saveAppointments(updated);
      return updated;
    });
  };

  const handleDeleteAppointment = (id: string) => {
    setAppointments((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      saveAppointments(updated);
      return updated;
    });
  };

  const nextMedicine = useMemo(() => {
    return medicines.find((m) => !m.taken) || null;
  }, [medicines]);

  const header = HEADER_META[route];

  return (
    <AppShell
      route={route}
      headerTitle={header.title}
      headerSubtitle={header.subtitle}
      onNavigate={navigateTo}
      isTaskScreen={route === 'book'}
      onBack={() => navigateTo(previousRoute === 'book' ? 'home' : previousRoute)}
    >
      {/* Active Medicine Reminder Alert Banner */}
      {activeAlert && (
        <div
          role="alert"
          className="bg-warning-container text-on-warning-container rounded-lg p-gutter-md border border-warning/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm"
        >
          <div className="flex items-center gap-gutter-sm min-w-0">
            <span className="material-symbols-outlined text-[22px] shrink-0" aria-hidden="true">
              notifications_active
            </span>
            <div className="min-w-0">
              <p className="font-title text-title-md truncate">{activeAlert.name}</p>
              <p className="font-body text-label-sm tabular-nums truncate">
                Due at {activeAlert.displayTime} • {activeAlert.instruction}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-gutter-xs shrink-0">
            <button
              type="button"
              onClick={() => handleToggleMedicine(activeAlert.id)}
              className="min-h-[40px] px-gutter-md rounded-md bg-primary text-on-primary font-label text-label-sm hover:bg-primary-container transition-colors duration-state-change whitespace-nowrap"
            >
              Mark Taken
            </button>
            <button
              type="button"
              onClick={() => setActiveAlert(null)}
              className="min-h-[40px] px-3 rounded-md bg-surface-container-lowest/80 text-on-surface font-label text-label-sm hover:bg-surface-container-lowest transition-colors duration-state-change whitespace-nowrap"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {route === 'home' && (
        <HomeDashboard
          bpHistory={bpHistory}
          sugarHistory={sugarHistory}
          nextMedicine={nextMedicine}
          onBookAppointment={handleBookAppointment}
          onOpenVitals={handleOpenVitals}
          onOpenReminders={() => navigateTo('reminders')}
        />
      )}

      {route === 'vitals' && (
        <VitalsTracker
          activeTab={vitalsTab}
          onTabChange={setVitalsTab}
          bpHistory={bpHistory}
          sugarHistory={sugarHistory}
          onAddBP={handleAddBP}
          onDeleteBP={handleDeleteBP}
          onAddSugar={handleAddSugar}
          onDeleteSugar={handleDeleteSugar}
        />
      )}

      {route === 'reminders' && (
        <RemindersScreen
          medicines={medicines}
          appointments={appointments}
          notificationPermission={notificationPermission}
          onEnableNotifications={() => void handleEnableNotifications()}
          onTestNotification={handleTestNotification}
          onToggleMedicine={handleToggleMedicine}
          onAddMedicine={handleAddMedicine}
          onDeleteMedicine={handleDeleteMedicine}
          onResetDay={handleResetMedicinesDay}
          onAddAppointment={handleSaveAppointment}
          onDeleteAppointment={handleDeleteAppointment}
        />
      )}

      {route === 'learn' && <HealthLibrary />}

      {route === 'book' && (
        <BookAppointment
          initialReason={bookingReason}
          onSaveAppointment={handleSaveAppointment}
        />
      )}
    </AppShell>
  );
}
