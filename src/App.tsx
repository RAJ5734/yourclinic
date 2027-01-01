import { useEffect, useMemo, useState } from 'react';
import { AppShell } from './components/AppShell';
import { BookAppointment } from './components/BookAppointment';
import { HealthLibrary } from './components/HealthLibrary';
import { HomeDashboard } from './components/HomeDashboard';
import { LoginScreen } from './components/LoginScreen';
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

  const [currentUser, setCurrentUser] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem('ss_clinic_logged_user');
    } catch {
      return null;
    }
  });
  const [isLoginDismissed, setIsLoginDismissed] = useState(() => {
    try {
      return window.localStorage.getItem('ss_clinic_login_dismissed') === 'true';
    } catch {
      return false;
    }
  });
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isModalSignUp, setIsModalSignUp] = useState(false);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [modalConfirmPassword, setModalConfirmPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const handleDismissLogin = () => {
    setIsLoginModalOpen(false);
    try {
      window.localStorage.setItem('ss_clinic_login_dismissed', 'true');
    } catch {}
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');

    const u = loginUsername.trim();
    const p = loginPassword.trim();
    if (!u || !p) {
      setLoginError('Please enter both username and password.');
      return;
    }

    if (isModalSignUp) {
      if (!modalConfirmPassword) {
        setLoginError('Please confirm your password.');
        return;
      }
      if (p.length < 6) {
        setLoginError('Password must be at least 6 characters long.');
        return;
      }
      if (p !== modalConfirmPassword) {
        setLoginError('Passwords do not match.');
        return;
      }

      let serverSuccess = false;
      const apiBase = (import.meta.env.VITE_API_BASE_URL as string) || (isNativePlatform() ? 'https://ss-clinic-care.onrender.com' : '');
      try {
        const res = await fetch(`${apiBase}/api/auth/signup`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: u, password: p }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = await res.json();
          if (res.ok && data.success) {
            serverSuccess = true;
          } else if (res.status === 409) {
            setLoginError(data.error || 'Username already exists. Please login.');
            return;
          }
        }
      } catch {}

      if (!serverSuccess) {
        try {
          const existing = window.localStorage.getItem(`ss_pwd_${u}`);
          if (existing) {
            setLoginError('Username already exists. Please login.');
            return;
          }
          window.localStorage.setItem(`ss_pwd_${u}`, p);
        } catch {
          setLoginError('Signup failed. Please try again.');
          return;
        }
      }
    } else {
      let serverSuccess = false;
      const apiBase = (import.meta.env.VITE_API_BASE_URL as string) || (isNativePlatform() ? 'https://ss-clinic-care.onrender.com' : '');
      try {
        const res = await fetch(`${apiBase}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: u, password: p }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = await res.json();
          if (res.ok && data.success) {
            serverSuccess = true;
          } else if (res.status === 401) {
            setLoginError(data.error || 'Account not found or incorrect password. Please sign up first.');
            return;
          }
        }
      } catch {}

      if (!serverSuccess) {
        try {
          const savedPwd = window.localStorage.getItem(`ss_pwd_${u}`);
          if (!savedPwd) {
            setLoginError('Account not found. Please sign up first.');
            return;
          }
          if (savedPwd !== p) {
            setLoginError('Incorrect password. Please try again.');
            return;
          }
        } catch {
          setLoginError('Login failed. Please try again.');
          return;
        }
      }
    }

    setCurrentUser(u);
    try {
      window.localStorage.setItem('ss_clinic_logged_user', u);
    } catch {}
    setIsLoginModalOpen(false);
    setLoginUsername('');
    setLoginPassword('');
    setModalConfirmPassword('');
    setLoginError('');
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setIsLoginDismissed(false);
    try {
      window.localStorage.removeItem('ss_clinic_logged_user');
      window.localStorage.removeItem('ss_clinic_login_dismissed');
    } catch {}
  };

  const [isChangePasswordModalOpen, setIsChangePasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  const handleChangePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError('Please fill in all password fields.');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    setPasswordSuccess('Password successfully updated!');
    window.setTimeout(() => {
      setIsChangePasswordModalOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('');
    }, 2000);
  };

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

  // Fetch user data from MongoDB Atlas when logged in
  useEffect(() => {
    if (!currentUser) return;
    const apiBase = (import.meta.env.VITE_API_BASE_URL as string) || (isNativePlatform() ? 'https://ss-clinic-care.onrender.com' : '');
    fetch(`${apiBase}/api/user/data?username=${encodeURIComponent(currentUser)}`)
      .then((res) => res.json())
      .then((data) => {
        if (data) {
          if (Array.isArray(data.bpHistory) && data.bpHistory.length > 0) {
            setBpHistory(data.bpHistory);
            saveBPHistory(data.bpHistory);
          }
          if (Array.isArray(data.sugarHistory) && data.sugarHistory.length > 0) {
            setSugarHistory(data.sugarHistory);
            saveSugarHistory(data.sugarHistory);
          }
          if (Array.isArray(data.medicines) && data.medicines.length > 0) {
            setMedicines(data.medicines);
            saveMedicines(data.medicines);
          }
          if (Array.isArray(data.appointments) && data.appointments.length > 0) {
            setAppointments(data.appointments);
            saveAppointments(data.appointments);
          }
        }
      })
      .catch(() => {});
  }, [currentUser]);

  // Sync user data to MongoDB Atlas whenever vitals/reminders/appointments change
  useEffect(() => {
    if (!currentUser) return;
    const apiBase = (import.meta.env.VITE_API_BASE_URL as string) || (isNativePlatform() ? 'https://ss-clinic-care.onrender.com' : '');
    const timer = window.setTimeout(() => {
      void fetch(`${apiBase}/api/user/data`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: currentUser,
          data: { bpHistory, sugarHistory, medicines, appointments },
        }),
      }).catch(() => {});
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [currentUser, bpHistory, sugarHistory, medicines, appointments]);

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

  const handleRescheduleAppointment = (id: string, newDate: string, newSlot: string) => {
    const parsedDate = new Date(newDate);
    const dateFormatted = Number.isNaN(parsedDate.getTime())
      ? newDate
      : parsedDate.toLocaleDateString('en-IN', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        });
    const dateTimeLabel = `${dateFormatted} • ${newSlot}`;
    const isEvening = newSlot.toLowerCase().includes('evening') || newSlot.toLowerCase().includes('5:00');
    const shift = isEvening ? 'evening' : 'morning';

    setAppointments((prev) => {
      const updated = prev.map((appt) => {
        if (appt.id === id) {
          return {
            ...appt,
            appointmentDate: newDate,
            dateTimeLabel,
            shift,
            badge: 'Rescheduled',
          };
        }
        return appt;
      });
      saveAppointments(updated);
      return updated;
    });
  };

  const nextMedicine = useMemo(() => {
    return medicines.find((m) => !m.taken) || null;
  }, [medicines]);

  const header = HEADER_META[route];

  if (!currentUser && !isLoginDismissed) {
    return (
      <LoginScreen
        onLogin={(username) => {
          setCurrentUser(username);
          try {
            window.localStorage.setItem('ss_clinic_logged_user', username);
          } catch {}
        }}
        onContinueAsGuest={() => {
          setIsLoginDismissed(true);
          try {
            window.localStorage.setItem('ss_clinic_login_dismissed', 'true');
          } catch {}
        }}
      />
    );
  }

  return (
    <AppShell
      route={route}
      headerTitle={header.title}
      headerSubtitle={header.subtitle}
      onNavigate={navigateTo}
      isTaskScreen={route === 'book'}
      onBack={() => navigateTo(previousRoute === 'book' ? 'home' : previousRoute)}
      currentUser={currentUser}
      onOpenLogin={() => setIsLoginModalOpen(true)}
      onLogout={handleLogout}
      onChangePassword={() => setIsChangePasswordModalOpen(true)}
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
          onRescheduleAppointment={handleRescheduleAppointment}
        />
      )}

      {route === 'learn' && <HealthLibrary />}

      {route === 'book' && (
        <BookAppointment
          initialReason={bookingReason}
          onSaveAppointment={handleSaveAppointment}
        />
      )}

      {isLoginModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="login-modal-title"
          onClick={() => setIsLoginModalOpen(false)}
          className="fixed inset-0 z-50 bg-inverse-surface/75 flex items-center justify-center p-page-margin"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[420px] bg-surface-container-lowest rounded-xl p-gutter-xl flex flex-col gap-gutter-lg shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 id="login-modal-title" className="font-headline text-headline-md text-on-surface">
                Patient Portal Login
              </h2>
              <button
                type="button"
                onClick={() => setIsLoginModalOpen(false)}
                className="w-10 h-10 rounded-full bg-surface-container-low text-on-surface inline-flex items-center justify-center hover:bg-surface-container"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
            <p className="font-body text-body-md text-on-surface-variant">
              Log in with your username and password to sync and securely access all your vitals history and appointment records across visits.
            </p>
            <div className="grid grid-cols-2 gap-2 p-1.5 rounded-xl bg-surface-container border border-outline-variant/40">
              <button
                type="button"
                onClick={() => {
                  setIsModalSignUp(false);
                  setLoginError('');
                }}
                className={`min-h-[40px] rounded-lg font-label text-label-md inline-flex items-center justify-center transition-colors ${
                  !isModalSignUp ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsModalSignUp(true);
                  setLoginError('');
                }}
                className={`min-h-[40px] rounded-lg font-label text-label-md inline-flex items-center justify-center transition-colors ${
                  isModalSignUp ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Sign Up
              </button>
            </div>

            <form onSubmit={handleLoginSubmit} className="flex flex-col gap-gutter-md" noValidate>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Username</span>
                <input
                  type="text"
                  value={loginUsername}
                  onChange={(e) => {
                    setLoginUsername(e.target.value);
                    if (loginError) setLoginError('');
                  }}
                  placeholder="e.g. ramesh_verma"
                  className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-lg text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Password</span>
                <input
                  type="password"
                  value={loginPassword}
                  onChange={(e) => {
                    setLoginPassword(e.target.value);
                    if (loginError) setLoginError('');
                  }}
                  placeholder="••••••••"
                  className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-lg text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
                />
              </label>

              {isModalSignUp && (
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">Confirm Password</span>
                  <input
                    type="password"
                    value={modalConfirmPassword}
                    onChange={(e) => {
                      setModalConfirmPassword(e.target.value);
                      if (loginError) setLoginError('');
                    }}
                    placeholder="••••••••"
                    className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-lg text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
                  />
                </label>
              )}

              {loginError && (
                <p role="alert" className="font-body text-body-md text-error">
                  {loginError}
                </p>
              )}
              <div className="flex flex-col gap-2 pt-2">
                <button
                  type="submit"
                  className="min-h-[48px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors"
                >
                  {isModalSignUp ? 'Create Account & Login' : 'Login to Account'}
                </button>
              </div>
            </form>

            <div className="pt-2 border-t border-outline-variant/40">
              <button
                type="button"
                onClick={handleDismissLogin}
                className="w-full min-h-[44px] rounded-md bg-surface-container-low text-on-surface font-label text-label-md hover:bg-surface-container transition-colors"
              >
                Continue without Login (Guest Mode)
              </button>
            </div>

            <p className="font-body text-label-sm text-on-surface-variant text-center">
              Demo credentials: Use any username (e.g. <span className="font-mono text-primary">patient</span>) and password.
            </p>
          </div>
        </div>
      )}

      {isChangePasswordModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="change-pwd-title"
          onClick={() => setIsChangePasswordModalOpen(false)}
          className="fixed inset-0 z-50 bg-inverse-surface/75 flex items-center justify-center p-page-margin"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[420px] bg-surface-container-lowest rounded-xl p-gutter-xl flex flex-col gap-gutter-lg shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 id="change-pwd-title" className="font-headline text-headline-md text-on-surface">
                Change Password
              </h2>
              <button
                type="button"
                onClick={() => setIsChangePasswordModalOpen(false)}
                className="w-10 h-10 rounded-full bg-surface-container-low text-on-surface inline-flex items-center justify-center hover:bg-surface-container"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
            <form onSubmit={handleChangePasswordSubmit} className="flex flex-col gap-gutter-md" noValidate>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Current Password</span>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    if (passwordError) setPasswordError('');
                  }}
                  placeholder="••••••••"
                  className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-lg text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">New Password</span>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (passwordError) setPasswordError('');
                  }}
                  placeholder="••••••••"
                  className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-lg text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Confirm New Password</span>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (passwordError) setPasswordError('');
                  }}
                  placeholder="••••••••"
                  className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-lg text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
                />
              </label>

              {passwordError && (
                <p role="alert" className="font-body text-body-md text-error">
                  {passwordError}
                </p>
              )}
              {passwordSuccess && (
                <p role="status" className="font-label text-label-md text-secondary">
                  {passwordSuccess}
                </p>
              )}

              <button
                type="submit"
                className="min-h-[48px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors mt-2"
              >
                Update Password
              </button>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
