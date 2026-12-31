import { useState, type ReactNode } from 'react';
import { buildWhatsAppUrl, CLINIC_INFO } from '../data/clinicData';
import type { AppRoute } from '../types/clinic';
import { ClinicImage } from './ClinicImage';

interface NavItem {
  route: Exclude<AppRoute, 'book'>;
  label: string;
  icon: string;
}

const NAV_ITEMS: NavItem[] = [
  { route: 'home', label: 'Home', icon: 'home' },
  { route: 'vitals', label: 'Vitals', icon: 'monitor_heart' },
  { route: 'reminders', label: 'Reminders', icon: 'medication' },
  { route: 'learn', label: 'Learn', icon: 'play_lesson' },
];

interface AppShellProps {
  route: AppRoute;
  headerTitle: string;
  headerSubtitle: string;
  onNavigate: (route: AppRoute) => void;
  onBack?: () => void;
  isTaskScreen?: boolean;
  currentUser?: string | null;
  onOpenLogin?: () => void;
  onLogout?: () => void;
  onChangePassword?: () => void;
  children: ReactNode;
}

export function AppShell({
  route,
  headerTitle,
  headerSubtitle,
  onNavigate,
  onBack,
  isTaskScreen = false,
  currentUser,
  onOpenLogin,
  onLogout,
  onChangePassword,
  children,
}: AppShellProps) {
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  return (
    <div className="min-h-screen w-full bg-surface text-on-surface lg:flex lg:justify-center">
      {/* Desktop Left Navigation Rail (expands gracefully on >= lg screens) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-72 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-surface-container-lowest border-r border-outline-variant/40 p-6 justify-between">
        <div className="flex flex-col gap-6">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-3 text-left group"
          >
            <ClinicImage
              src={CLINIC_INFO.logoUrl}
              alt="SS Clinic Logo"
              fallbackIcon="local_hospital"
              className="w-11 h-11 rounded-full object-cover border border-outline-variant/50 shrink-0"
            />
            <div className="min-w-0">
              <p className="font-headline text-title-lg text-primary leading-tight truncate">
                {CLINIC_INFO.appName}
              </p>
              <p className="font-body text-label-sm text-on-surface-variant truncate">
                {CLINIC_INFO.tagline}
              </p>
            </div>
          </button>

          <nav aria-label="Primary Navigation" className="flex flex-col gap-1.5">
            {NAV_ITEMS.map((item) => {
              const active = route === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onNavigate(item.route)}
                  className={`min-h-[48px] px-4 rounded-md flex items-center gap-3 font-label text-label-lg whitespace-nowrap shrink-0 transition-colors duration-state-change ${
                    active
                      ? 'bg-surface-container-low text-primary'
                      : 'text-on-surface-variant hover:bg-surface-container-low/70 hover:text-on-surface'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-[22px] ${
                      active ? 'material-symbols-filled' : ''
                    }`}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <a
            href={buildWhatsAppUrl(
              `Namaste SS Clinic, I would like to book an appointment with ${CLINIC_INFO.doctorName}.`,
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-md bg-whatsapp text-on-whatsapp font-label text-label-lg hover:opacity-95 transition-opacity duration-state-change whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              chat
            </span>
            <span>Book on WhatsApp</span>
          </a>
        </div>

        <div className="pt-6 border-t border-outline-variant/40 flex flex-col gap-3">
          {currentUser && onLogout ? (
            <div className="flex flex-col gap-2 bg-surface-container-low p-3 rounded-xl">
              <div className="flex items-center gap-2 min-w-0">
                <span className="material-symbols-outlined text-primary text-[20px]" aria-hidden="true">
                  account_circle
                </span>
                <span className="font-label text-label-md truncate">{currentUser}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                {onChangePassword && (
                  <button
                    type="button"
                    onClick={onChangePassword}
                    className="min-h-[36px] px-2 rounded-md bg-surface-container-lowest text-primary font-label text-label-sm hover:bg-surface-container transition-colors inline-flex items-center justify-center gap-1"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">lock</span>
                    <span>Password</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onLogout}
                  className="min-h-[36px] px-2 rounded-md bg-error-container/40 text-error font-label text-label-sm hover:bg-error-container transition-colors inline-flex items-center justify-center gap-1"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">logout</span>
                  <span>Logout</span>
                </button>
              </div>
            </div>
          ) : (
            onOpenLogin && (
              <button
                type="button"
                onClick={onOpenLogin}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  login
                </span>
                <span>Patient Portal Login</span>
              </button>
            )
          )}
          <div className="text-body-md text-on-surface-variant">
            <p className="font-title text-title-md text-on-surface">{CLINIC_INFO.doctorShort}</p>
            <p className="font-body text-label-sm mt-0.5">{CLINIC_INFO.opdHours}</p>
          </div>
          <a
            href={CLINIC_INFO.phoneHref}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-md bg-surface-container-low text-primary font-label text-label-md hover:bg-surface-container transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              call
            </span>
            <span className="tabular-nums">{CLINIC_INFO.phoneDisplay}</span>
          </a>
        </div>
      </aside>

      {/* Main Column (exact 430px mobile Stitch parity, expands cleanly on desktop) */}
      <div className="w-full max-w-[430px] md:max-w-[720px] lg:max-w-[960px] mx-auto lg:mx-0 min-h-screen bg-surface flex flex-col flex-1">
        {/* Top App Header */}
        <header className="sticky top-0 z-30 bg-surface-container-lowest border-b border-outline-variant/40 px-page-margin lg:px-8 py-gutter-md flex items-center justify-between gap-gutter-sm">
          {isTaskScreen ? (
            <div className="flex items-center gap-gutter-md min-w-0">
              <button
                type="button"
                onClick={onBack || (() => onNavigate('home'))}
                aria-label="Go back"
                className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-surface-container-low text-primary hover:bg-surface-container transition-colors duration-state-change shrink-0"
              >
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                  arrow_back
                </span>
              </button>
              <div className="min-w-0">
                <h1 className="font-headline text-headline-md text-on-surface leading-tight truncate">
                  {headerTitle}
                </h1>
                <p className="font-body text-label-sm text-on-surface-variant truncate">
                  {headerSubtitle}
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-gutter-md min-w-0">
                <ClinicImage
                  src={CLINIC_INFO.logoUrl}
                  alt="SS Clinic Logo"
                  fallbackIcon="local_hospital"
                  className="w-10 h-10 rounded-full object-cover border border-outline-variant/50 shrink-0 lg:hidden"
                />
                <div className="min-w-0">
                  <h1 className="font-headline text-title-lg lg:text-headline-md text-primary leading-tight truncate">
                    {headerTitle}
                  </h1>
                  <p className="font-body text-label-sm text-on-surface-variant truncate">
                    {headerSubtitle}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-gutter-sm">
                {currentUser && onLogout ? (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                      className="inline-flex items-center gap-1.5 bg-surface-container-low px-3 py-1.5 rounded-full border border-outline-variant/40 font-label text-label-sm text-on-surface hover:bg-surface-container transition-colors shadow-sm"
                    >
                      <span className="material-symbols-outlined text-primary text-[18px]" aria-hidden="true">
                        account_circle
                      </span>
                      <span className="truncate max-w-[90px]">{currentUser}</span>
                      <span className="material-symbols-outlined text-[16px] text-on-surface-variant" aria-hidden="true">
                        {isUserMenuOpen ? 'expand_less' : 'expand_more'}
                      </span>
                    </button>

                    {isUserMenuOpen && (
                      <>
                        <div
                          className="fixed inset-0 z-20"
                          onClick={() => setIsUserMenuOpen(false)}
                        />
                        <div className="absolute right-0 mt-2 w-48 bg-surface-container-lowest rounded-xl shadow-xl border border-outline-variant/40 py-1.5 z-30 flex flex-col">
                          {onChangePassword && (
                            <button
                              type="button"
                              onClick={() => {
                                setIsUserMenuOpen(false);
                                onChangePassword();
                              }}
                              className="px-4 py-2.5 text-left font-label text-label-md text-on-surface hover:bg-surface-container-low flex items-center gap-2 transition-colors"
                            >
                              <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                                lock
                              </span>
                              <span>Change Password</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setIsUserMenuOpen(false);
                              onLogout();
                            }}
                            className="px-4 py-2.5 text-left font-label text-label-md text-error hover:bg-error-container/30 flex items-center gap-2 transition-colors"
                          >
                            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                              logout
                            </span>
                            <span>Logout</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  onOpenLogin && (
                    <button
                      type="button"
                      onClick={onOpenLogin}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-primary text-on-primary font-label text-label-sm hover:bg-primary-container transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        login
                      </span>
                      <span>Login</span>
                    </button>
                  )
                )}
                <a
                  href={CLINIC_INFO.phoneHref}
                  aria-label="Call SS Clinic"
                  className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-surface-container-low text-primary hover:bg-surface-container transition-colors duration-state-change shrink-0"
                >
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                    call
                  </span>
                </a>
              </div>
            </>
          )}
        </header>

        {/* Scrollable Screen Content */}
        <main className="flex-1 px-page-margin lg:px-8 py-gutter-lg lg:py-6 flex flex-col gap-section">
          {children}
        </main>

        {/* Mobile/Tablet Bottom Navigation (Hidden on task screens and desktop >= lg) */}
        {!isTaskScreen && (
          <nav
            aria-label="Primary Navigation"
            className="lg:hidden sticky bottom-0 z-30 bg-surface-container-lowest border-t border-outline-variant/50 px-gutter-sm py-gutter-xs grid grid-cols-4 gap-gutter-xs"
          >
            {NAV_ITEMS.map((item) => {
              const active = route === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onNavigate(item.route)}
                  className={`min-h-[56px] rounded-md flex flex-col items-center justify-center gap-gutter-xs transition-colors duration-state-change ${
                    active
                      ? 'text-primary bg-surface-container-low'
                      : 'text-on-surface-variant hover:bg-surface-container-low'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-[24px] ${
                      active ? 'material-symbols-filled' : ''
                    }`}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span className="font-label text-label-sm">{item.label}</span>
                </button>
              );
            })}
          </nav>
        )}
      </div>
    </div>
  );
}
