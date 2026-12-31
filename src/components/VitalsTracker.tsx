import { useEffect, useMemo, useRef, useState } from 'react';
import { CLINIC_INFO, DEFAULT_BP_TREND_BASE } from '../data/clinicData';
import type { BPReading, StatusBadgeInfo, SugarReading, SugarTiming, VitalsTab } from '../types/clinic';
import { classifyBP, classifySugar, formatNowTimestamp } from '../utils/storage';
import { TrendChart } from './TrendChart';

interface VitalsTrackerProps {
  activeTab: VitalsTab;
  onTabChange: (tab: VitalsTab) => void;
  bpHistory: BPReading[];
  sugarHistory: SugarReading[];
  onAddBP: (reading: BPReading) => void;
  onDeleteBP: (id: string) => void;
  onAddSugar: (reading: SugarReading) => void;
  onDeleteSugar: (id: string) => void;
}

function getBadgeClasses(tone: StatusBadgeInfo['tone']): string {
  if (tone === 'error') return 'bg-error-container text-on-error-container';
  if (tone === 'warning') return 'bg-warning-container text-on-warning-container';
  return 'bg-secondary-container text-on-secondary-container';
}

export function VitalsTracker({
  activeTab,
  onTabChange,
  bpHistory,
  sugarHistory,
  onAddBP,
  onDeleteBP,
  onAddSugar,
  onDeleteSugar,
}: VitalsTrackerProps) {
  const [vitalsViewMode, setVitalsViewMode] = useState<'graph' | 'trend'>('graph');
  const [timeRange, setTimeRange] = useState<'day' | 'week' | 'month' | 'year'>('week');
  const [isTimeDropdownOpen, setIsTimeDropdownOpen] = useState(false);

  const [bpSys, setBpSys] = useState('');
  const [bpDia, setBpDia] = useState('');
  const [bpNote, setBpNote] = useState('Resting');
  const [bpError, setBpError] = useState('');
  const [bpSuccess, setBpSuccess] = useState('');

  const [sugarVal, setSugarVal] = useState('');
  const [sugarTiming, setSugarTiming] = useState<SugarTiming>('Fasting');
  const [sugarError, setSugarError] = useState('');
  const [sugarSuccess, setSugarSuccess] = useState('');

  const bpTimerRef = useRef<number | null>(null);
  const sugarTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (bpTimerRef.current) window.clearTimeout(bpTimerRef.current);
      if (sugarTimerRef.current) window.clearTimeout(sugarTimerRef.current);
    };
  }, []);

  const latestBP = bpHistory[0];
  const latestSugar = sugarHistory[0];
  const latestBPStatus = latestBP ? classifyBP(latestBP.sys, latestBP.dia) : null;
  const latestSugarStatus = latestSugar ? classifySugar(latestSugar.val, latestSugar.timing) : null;

  const filteredBpHistory = useMemo(() => {
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const weekMs = 7 * dayMs;
    const monthMs = 30 * dayMs;
    const yearMs = 365 * dayMs;

    return bpHistory.filter((item) => {
      const age = now - (item.createdAt || now);
      if (timeRange === 'day') return age <= dayMs;
      if (timeRange === 'week') return age <= weekMs;
      if (timeRange === 'month') return age <= monthMs;
      return age <= yearMs;
    });
  }, [bpHistory, timeRange]);

  const filteredSugarHistory = useMemo(() => {
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const weekMs = 7 * dayMs;
    const monthMs = 30 * dayMs;
    const yearMs = 365 * dayMs;

    return sugarHistory.filter((item) => {
      const age = now - (item.createdAt || now);
      if (timeRange === 'day') return age <= dayMs;
      if (timeRange === 'week') return age <= weekMs;
      if (timeRange === 'month') return age <= monthMs;
      return age <= yearMs;
    });
  }, [sugarHistory, timeRange]);

  const bpTrendPoints = useMemo(() => {
    const source = filteredBpHistory.length > 0 ? filteredBpHistory : bpHistory;
    const count = timeRange === 'day' ? 12 : timeRange === 'week' ? 7 : timeRange === 'month' ? 30 : 50;
    const recentReversed = [...source].slice(0, count).reverse();
    if (recentReversed.length >= 2) {
      return recentReversed.map((r) => ({ value: r.sys, label: r.timestamp }));
    }
    const baseSlice = DEFAULT_BP_TREND_BASE.slice(0, Math.max(0, 7 - recentReversed.length)).map((v, i) => ({
      value: v,
      label: `Day ${i + 1}`,
    }));
    return [
      ...baseSlice,
      ...recentReversed.map((r) => ({ value: r.sys, label: r.timestamp })),
    ];
  }, [filteredBpHistory, bpHistory, timeRange]);

  const sugarTrendPoints = useMemo(() => {
    const source = filteredSugarHistory.length > 0 ? filteredSugarHistory : sugarHistory;
    const count = timeRange === 'day' ? 12 : timeRange === 'week' ? 7 : timeRange === 'month' ? 30 : 50;
    const recentReversed = [...source].slice(0, count).reverse();
    if (recentReversed.length >= 2) {
      return recentReversed.map((r) => ({ value: r.val, label: `${r.timestamp} (${r.timing})` }));
    }
    const seed = [
      { value: 118, label: '3 days ago' },
      { value: 132, label: '2 days ago' },
    ];
    return [
      ...seed.slice(0, Math.max(0, 4 - recentReversed.length)),
      ...recentReversed.map((r) => ({ value: r.val, label: `${r.timestamp} (${r.timing})` })),
    ];
  }, [filteredSugarHistory, sugarHistory, timeRange]);

  const handleSaveBP = (e: React.FormEvent) => {
    e.preventDefault();
    setBpError('');
    setBpSuccess('');

    const sys = Number(bpSys.trim());
    const dia = Number(bpDia.trim());
    if (!bpSys.trim() || !bpDia.trim() || !Number.isFinite(sys) || !Number.isFinite(dia)) {
      setBpError('Please enter both upper and lower blood pressure values.');
      return;
    }
    if (!Number.isInteger(sys) || !Number.isInteger(dia)) {
      setBpError('Please enter whole numbers for blood pressure readings.');
      return;
    }
    if (sys < 60 || sys > 260 || dia < 40 || dia > 160) {
      setBpError('Please enter realistic values (Upper 60–260, Lower 40–160 mmHg).');
      return;
    }
    if (dia >= sys) {
      setBpError('Upper (systolic) number must be higher than lower (diastolic).');
      return;
    }

    onAddBP({
      id: `bp-${Date.now()}`,
      sys,
      dia,
      note: bpNote,
      timestamp: formatNowTimestamp(),
      createdAt: Date.now(),
    });
    setBpSys('');
    setBpDia('');
    setBpSuccess(`Saved ${sys}/${dia} mmHg (${bpNote}) to your phone.`);
    if (bpTimerRef.current) window.clearTimeout(bpTimerRef.current);
    bpTimerRef.current = window.setTimeout(() => setBpSuccess(''), 3000);
  };

  const shareVitalsUrl = useMemo(() => {
    const bpLines = bpHistory
      .slice(0, 3)
      .map((r) => `${r.sys}/${r.dia} mmHg (${r.timestamp})`)
      .join(', ');
    const sugarLines = sugarHistory
      .slice(0, 3)
      .map((r) => `${r.val} mg/dL ${r.timing} (${r.timestamp})`)
      .join(', ');
    const msg = `Namaste Dr. Sudhir Kumar Yadav, here are my recent SS Clinic Care readings.\nBP: ${bpLines}.\nBlood Sugar: ${sugarLines}.`;
    return `https://wa.me/${CLINIC_INFO.whatsappNumber}?text=${encodeURIComponent(msg)}`;
  }, [bpHistory, sugarHistory]);

  const handleSaveSugar = (e: React.FormEvent) => {
    e.preventDefault();
    setSugarError('');
    setSugarSuccess('');

    const val = Number(sugarVal.trim());
    if (!sugarVal.trim() || !Number.isFinite(val)) {
      setSugarError('Please enter your blood sugar reading in mg/dL.');
      return;
    }
    if (!Number.isInteger(val)) {
      setSugarError('Please enter a whole number for blood sugar.');
      return;
    }
    if (val < 30 || val > 600) {
      setSugarError('Please enter a realistic value between 30 and 600 mg/dL.');
      return;
    }

    onAddSugar({
      id: `sugar-${Date.now()}`,
      val,
      timing: sugarTiming,
      timestamp: formatNowTimestamp(),
      createdAt: Date.now(),
    });
    setSugarVal('');
    setSugarSuccess(`Saved ${val} mg/dL (${sugarTiming}) to your phone.`);
    if (sugarTimerRef.current) window.clearTimeout(sugarTimerRef.current);
    sugarTimerRef.current = window.setTimeout(() => setSugarSuccess(''), 3000);
  };

  const timeRangeLabel =
    timeRange === 'day' ? 'Per Day' :
    timeRange === 'week' ? 'Per Week' :
    timeRange === 'month' ? 'Per Month' : 'Per Year';

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Separate View Switcher: Graph View vs Trend Summary */}
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-xl bg-surface-container border border-outline-variant/40">
        <button
          type="button"
          onClick={() => setVitalsViewMode('graph')}
          className={`min-h-[44px] rounded-lg font-label text-label-md inline-flex items-center justify-center gap-2 transition-colors ${
            vitalsViewMode === 'graph'
              ? 'bg-primary text-on-primary shadow-sm'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            show_chart
          </span>
          <span>Graph View</span>
        </button>
        <button
          type="button"
          onClick={() => setVitalsViewMode('trend')}
          className={`min-h-[44px] rounded-lg font-label text-label-md inline-flex items-center justify-center gap-2 transition-colors ${
            vitalsViewMode === 'trend'
              ? 'bg-primary text-on-primary shadow-sm'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            trending_up
          </span>
          <span>Trend Summary</span>
        </button>
      </div>

      {/* Segmented Tabs: Blood Pressure vs Blood Sugar */}
      <div
        role="tablist"
        aria-label="Vitals tracker views"
        className="grid grid-cols-2 gap-gutter-xs p-gutter-xs rounded-lg bg-surface-container max-w-[460px] w-full"
      >
        <button
          role="tab"
          type="button"
          id="tab-bp"
          aria-selected={activeTab === 'bp'}
          aria-controls="panel-bp"
          onClick={() => onTabChange('bp')}
          className={`min-h-[48px] rounded-md font-label text-label-lg inline-flex items-center justify-center gap-gutter-xs whitespace-nowrap transition-colors duration-state-change ${
            activeTab === 'bp'
              ? 'bg-primary text-on-primary'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            favorite
          </span>
          <span>Blood Pressure</span>
        </button>

        <button
          role="tab"
          type="button"
          id="tab-sugar"
          aria-selected={activeTab === 'sugar'}
          aria-controls="panel-sugar"
          onClick={() => onTabChange('sugar')}
          className={`min-h-[48px] rounded-md font-label text-label-lg inline-flex items-center justify-center gap-gutter-xs whitespace-nowrap transition-colors duration-state-change ${
            activeTab === 'sugar'
              ? 'bg-secondary text-on-secondary'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            water_drop
          </span>
          <span>Blood Sugar</span>
        </button>
      </div>

      {/* Blood Pressure Panel */}
      {activeTab === 'bp' && (
        <div
          role="tabpanel"
          id="panel-bp"
          aria-labelledby="tab-bp"
          className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start"
        >
          <div className="lg:col-span-6 flex flex-col gap-gutter-lg">
            {/* Graph View vs Trend Summary View */}
            {vitalsViewMode === 'graph' ? (
              <article className="bg-surface-container-lowest rounded-lg p-gutter-lg shadow-sm border border-outline-variant/40 flex flex-col gap-gutter-md">
                <header className="flex items-center justify-between gap-gutter-sm">
                  <div>
                    <p className="font-label text-label-md text-on-surface-variant">
                      Latest BP Reading
                    </p>
                    <p className="font-mono text-display-md-mobile text-on-surface tabular-nums mt-1">
                      {latestBP ? `${latestBP.sys}/${latestBP.dia}` : 'No reading yet'}
                    </p>
                  </div>
                  {/* Custom Pill Dropdown matching reference UI */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setIsTimeDropdownOpen(!isTimeDropdownOpen)}
                      className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-1.5 rounded-full bg-surface-container-low border border-outline-variant/60 font-label text-label-md text-on-surface hover:bg-surface-container transition-colors shadow-sm"
                    >
                      <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                        calendar_today
                      </span>
                      <span>{timeRangeLabel}</span>
                      <span className="material-symbols-outlined text-[18px] text-on-surface-variant" aria-hidden="true">
                        expand_more
                      </span>
                    </button>

                    {isTimeDropdownOpen && (
                      <>
                        <div
                          className="fixed inset-0 z-20"
                          onClick={() => setIsTimeDropdownOpen(false)}
                        />
                        <div className="absolute right-0 mt-2 w-40 bg-surface-container-lowest rounded-xl shadow-lg border border-outline-variant/40 py-1.5 z-30 flex flex-col">
                          {(['day', 'week', 'month', 'year'] as const).map((range) => {
                            const active = timeRange === range;
                            return (
                              <button
                                key={range}
                                type="button"
                                onClick={() => {
                                  setTimeRange(range);
                                  setIsTimeDropdownOpen(false);
                                }}
                                className={`px-4 py-2 text-left font-label text-label-md transition-colors ${
                                  active
                                    ? 'bg-primary text-on-primary font-bold'
                                    : 'text-on-surface hover:bg-surface-container-low'
                                }`}
                              >
                                Per {range.charAt(0).toUpperCase() + range.slice(1)}
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                </header>

                <TrendChart
                  title={`Systolic Trend (Per ${timeRange})`}
                  points={bpTrendPoints}
                  referenceValue={120}
                  referenceLabel="Target 120"
                  unit="mmHg"
                  lineColor="#006A61"
                />
              </article>
            ) : (
              <article className="bg-surface-container-lowest rounded-lg p-gutter-lg shadow-sm border border-outline-variant/40 flex flex-col gap-gutter-md">
                <header className="flex items-center justify-between gap-gutter-sm">
                  <div>
                    <p className="font-label text-label-md text-on-surface-variant">
                      Trend Summary Analysis
                    </p>
                    <h3 className="font-headline text-headline-md text-on-surface mt-1">
                      Blood Pressure Overview
                    </h3>
                  </div>
                  <span className="material-symbols-outlined text-primary text-[28px]" aria-hidden="true">
                    trending_up
                  </span>
                </header>
                <div className="bg-surface-container-low rounded-md p-4 flex flex-col gap-3">
                  <div className="flex justify-between items-center">
                    <span className="font-body text-body-md text-on-surface-variant">Total Readings Logged:</span>
                    <span className="font-mono text-title-md text-on-surface">{bpHistory.length}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="font-body text-body-md text-on-surface-variant">Latest Status:</span>
                    <span className="font-label text-label-md text-primary">{latestBPStatus ? latestBPStatus.label : 'N/A'}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="font-body text-body-md text-on-surface-variant">Recommended Target:</span>
                    <span className="font-mono text-label-md text-on-surface">&lt; 120 / 80 mmHg</span>
                  </div>
                </div>
                <p className="font-body text-body-md text-on-surface-variant text-pretty">
                  Regular monitoring helps Dr. Sudhir Yadav evaluate your cardiovascular health and adjust medications effectively.
                </p>
              </article>
            )}

            {/* Log New BP Reading */}
            <form
              onSubmit={handleSaveBP}
              noValidate
              className="bg-surface-container-lowest rounded-xl p-gutter-lg border border-outline-variant/50 flex flex-col gap-gutter-md"
            >
              <h2 className="font-headline text-title-lg text-on-surface">Log Blood Pressure</h2>
              <div className="grid grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Upper (Systolic)
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={60}
                    max={260}
                    step={1}
                    value={bpSys}
                    onChange={(e) => {
                      setBpSys(e.target.value);
                      if (bpError) setBpError('');
                    }}
                    placeholder="120"
                    className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-mono text-body-lg text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">
                    Lower (Diastolic)
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={40}
                    max={160}
                    step={1}
                    value={bpDia}
                    onChange={(e) => {
                      setBpDia(e.target.value);
                      if (bpError) setBpError('');
                    }}
                    placeholder="80"
                    className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-mono text-body-lg text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none tabular-nums"
                  />
                </label>
              </div>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Context Note</span>
                <select
                  value={bpNote}
                  onChange={(e) => setBpNote(e.target.value)}
                  className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-sm py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
                >
                  <option value="Resting">Resting (Sitting quietly)</option>
                  <option value="Morning">Morning (Before medicine)</option>
                  <option value="Evening">Evening</option>
                  <option value="After Walk">After Walk</option>
                </select>
              </label>
              {bpError && (
                <p role="alert" className="font-body text-body-md text-error">
                  {bpError}
                </p>
              )}
              {bpSuccess && (
                <p role="status" className="font-label text-label-md text-secondary">
                  {bpSuccess}
                </p>
              )}
              <button
                type="submit"
                className="inline-flex items-center justify-center min-h-[48px] px-gutter-xl py-gutter-md rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change"
              >
                Save BP Reading
              </button>
            </form>
          </div>

          {/* BP History List */}
          <section className="lg:col-span-6 flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-title-lg text-on-surface">Recent BP History ({timeRange})</h2>
            <div className="flex flex-col gap-gutter-sm">
              {filteredBpHistory.length === 0 ? (
                <div className="bg-surface-container-lowest rounded-lg p-gutter-lg border border-outline-variant/40 text-center py-6">
                  <p className="font-body text-body-md text-on-surface-variant">
                    No blood pressure readings found for this time range.
                  </p>
                </div>
              ) : (
                filteredBpHistory.map((item) => {
                  const status = classifyBP(item.sys, item.dia);
                  return (
                    <div
                      key={item.id}
                      className="bg-surface-container-lowest rounded-lg p-gutter-md border border-outline-variant/40 flex items-center justify-between gap-gutter-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-title-md text-on-surface tabular-nums">
                          {item.sys}/{item.dia} mmHg
                        </p>
                        <p className="font-body text-body-md text-on-surface-variant truncate">
                          {item.timestamp}
                          {item.note ? ` • ${item.note}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-gutter-xs shrink-0">
                        <span
                          className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm whitespace-nowrap ${getBadgeClasses(
                            status.tone,
                          )}`}
                        >
                          {status.shortLabel}
                        </span>
                        {!item.isDefault && (
                          <button
                            type="button"
                            onClick={() => onDeleteBP(item.id)}
                            aria-label={`Delete BP reading ${item.sys}/${item.dia}`}
                            className="w-9 h-9 rounded-full inline-flex items-center justify-center text-outline hover:text-error hover:bg-error-container/40 transition-colors duration-state-change"
                          >
                            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                              delete
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <a
              href={shareVitalsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center justify-center gap-gutter-sm min-h-[48px] px-gutter-lg py-gutter-md rounded-md bg-whatsapp text-on-whatsapp font-label text-label-lg hover:opacity-95 transition-opacity duration-state-change"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                chat
              </span>
              <span>Share Log on WhatsApp</span>
            </a>
          </section>
        </div>
      )}

      {/* Blood Sugar Panel */}
      {activeTab === 'sugar' && (
        <div
          role="tabpanel"
          id="panel-sugar"
          aria-labelledby="tab-sugar"
          className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start"
        >
          <div className="lg:col-span-6 flex flex-col gap-gutter-lg">
            {/* Graph View vs Trend Summary View for Sugar */}
            {vitalsViewMode === 'graph' ? (
              <article className="bg-surface-container-lowest rounded-xl p-gutter-lg shadow-sm border border-outline-variant/40 flex flex-col gap-gutter-md">
                <header className="flex items-center justify-between gap-gutter-sm">
                  <div>
                    <p className="font-label text-label-md text-on-surface-variant">
                      Latest Blood Sugar
                    </p>
                    <p className="font-mono text-display-md-mobile text-on-surface tabular-nums mt-1">
                      {latestSugar ? latestSugar.val : 'No reading yet'}
                    </p>
                  </div>
                  {/* Custom Pill Dropdown matching reference UI */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setIsTimeDropdownOpen(!isTimeDropdownOpen)}
                      className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-1.5 rounded-full bg-surface-container-low border border-outline-variant/60 font-label text-label-md text-on-surface hover:bg-surface-container transition-colors shadow-sm"
                    >
                      <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
                        calendar_today
                      </span>
                      <span>{timeRangeLabel}</span>
                      <span className="material-symbols-outlined text-[18px] text-on-surface-variant" aria-hidden="true">
                        expand_more
                      </span>
                    </button>

                    {isTimeDropdownOpen && (
                      <>
                        <div
                          className="fixed inset-0 z-20"
                          onClick={() => setIsTimeDropdownOpen(false)}
                        />
                        <div className="absolute right-0 mt-2 w-40 bg-surface-container-lowest rounded-xl shadow-lg border border-outline-variant/40 py-1.5 z-30 flex flex-col">
                          {(['day', 'week', 'month', 'year'] as const).map((range) => {
                            const active = timeRange === range;
                            return (
                              <button
                                key={range}
                                type="button"
                                onClick={() => {
                                  setTimeRange(range);
                                  setIsTimeDropdownOpen(false);
                                }}
                                className={`px-4 py-2 text-left font-label text-label-md transition-colors ${
                                  active
                                    ? 'bg-secondary text-on-secondary font-bold'
                                    : 'text-on-surface hover:bg-surface-container-low'
                                }`}
                              >
                                Per {range.charAt(0).toUpperCase() + range.slice(1)}
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                </header>

                <TrendChart
                  title={`Blood Sugar Trend (Per ${timeRange})`}
                  points={sugarTrendPoints}
                  referenceValue={140}
                  referenceLabel="Target 140"
                  unit="mg/dL"
                  lineColor="#00355F"
                />
              </article>
            ) : (
              <article className="bg-surface-container-lowest rounded-xl p-gutter-lg shadow-sm border border-outline-variant/40 flex flex-col gap-gutter-md">
                <header className="flex items-center justify-between gap-gutter-sm">
                  <div>
                    <p className="font-label text-label-md text-on-surface-variant">
                      Trend Summary Analysis
                    </p>
                    <h3 className="font-headline text-headline-md text-on-surface mt-1">
                      Blood Sugar Overview
                    </h3>
                  </div>
                  <span className="material-symbols-outlined text-secondary text-[28px]" aria-hidden="true">
                    trending_up
                  </span>
                </header>
                <div className="bg-surface-container-low rounded-md p-4 flex flex-col gap-3">
                  <div className="flex justify-between items-center">
                    <span className="font-body text-body-md text-on-surface-variant">Total Readings Logged:</span>
                    <span className="font-mono text-title-md text-on-surface">{sugarHistory.length}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="font-body text-body-md text-on-surface-variant">Latest Status:</span>
                    <span className="font-label text-label-md text-secondary">{latestSugarStatus ? latestSugarStatus.label : 'N/A'}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="font-body text-body-md text-on-surface-variant">Recommended Target:</span>
                    <span className="font-mono text-label-md text-on-surface">&lt; 140 mg/dL (PP)</span>
                  </div>
                </div>
                <p className="font-body text-body-md text-on-surface-variant text-pretty">
                  Consistent blood sugar tracking helps maintain healthy glycemic control for diabetes management.
                </p>
              </article>
            )}

            {/* Log New Blood Sugar */}
            <form
              onSubmit={handleSaveSugar}
              noValidate
              className="bg-surface-container-lowest rounded-xl p-gutter-lg border border-outline-variant/50 flex flex-col gap-gutter-md"
            >
              <h2 className="font-headline text-title-lg text-on-surface">Log Blood Sugar</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">Sugar Level (mg/dL)</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={30}
                    max={600}
                    step={1}
                    value={sugarVal}
                    onChange={(e) => {
                      setSugarVal(e.target.value);
                      if (sugarError) setSugarError('');
                    }}
                    placeholder="e.g. 115"
                    className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-mono text-body-lg text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none tabular-nums"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">Timing / State</span>
                  <select
                    value={sugarTiming}
                    onChange={(e) => setSugarTiming(e.target.value as SugarTiming)}
                    className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-sm py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
                  >
                    <option value="Fasting">Fasting</option>
                    <option value="Before Meal">Before Meal</option>
                    <option value="After Meal (PP)">After Meal (PP)</option>
                    <option value="Random">Random</option>
                  </select>
                </label>
              </div>

              {sugarError && (
                <p role="alert" className="font-body text-body-md text-error">
                  {sugarError}
                </p>
              )}
              {sugarSuccess && (
                <p role="status" className="font-label text-label-md text-secondary">
                  {sugarSuccess}
                </p>
              )}

              <button
                type="submit"
                className="inline-flex items-center justify-center min-h-[48px] px-gutter-xl py-gutter-md rounded-md bg-secondary text-on-secondary font-label text-label-lg hover:opacity-95 transition-opacity duration-state-change"
              >
                Save Blood Sugar Reading
              </button>
            </form>
          </div>

          {/* Blood Sugar History List */}
          <section className="lg:col-span-6 flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-title-lg text-on-surface">Recent Blood Sugar History ({timeRange})</h2>
            <div className="flex flex-col gap-gutter-sm">
              {filteredSugarHistory.length === 0 ? (
                <div className="bg-surface-container-lowest rounded-lg p-gutter-lg border border-outline-variant/40 text-center py-6">
                  <p className="font-body text-body-md text-on-surface-variant">
                    No blood sugar readings found for this time range.
                  </p>
                </div>
              ) : (
                filteredSugarHistory.map((item) => {
                  const status = classifySugar(item.val, item.timing);
                  return (
                    <div
                      key={item.id}
                      className="bg-surface-container-lowest rounded-lg p-gutter-md border border-outline-variant/40 flex items-center justify-between gap-gutter-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-title-md text-on-surface tabular-nums">
                          {item.val} mg/dL
                        </p>
                        <p className="font-body text-body-md text-on-surface-variant truncate">
                          {item.timing} • {item.timestamp}
                        </p>
                      </div>
                      <div className="flex items-center gap-gutter-xs shrink-0">
                        <span
                          className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm whitespace-nowrap ${getBadgeClasses(
                            status.tone,
                          )}`}
                        >
                          {status.shortLabel}
                        </span>
                        {!item.isDefault && (
                          <button
                            type="button"
                            onClick={() => onDeleteSugar(item.id)}
                            aria-label={`Delete sugar reading ${item.val}`}
                            className="w-9 h-9 rounded-full inline-flex items-center justify-center text-outline hover:text-error hover:bg-error-container/40 transition-colors duration-state-change"
                          >
                            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                              delete
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <a
              href={shareVitalsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center justify-center gap-gutter-sm min-h-[48px] px-gutter-lg py-gutter-md rounded-md bg-whatsapp text-on-whatsapp font-label text-label-lg hover:opacity-95 transition-opacity duration-state-change"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                chat
              </span>
              <span>Share Log on WhatsApp</span>
            </a>
          </section>
        </div>
      )}
    </div>
  );
}
