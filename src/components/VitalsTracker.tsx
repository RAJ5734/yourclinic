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

  const bpTrendPoints = useMemo(() => {
    const recentReversed = [...bpHistory].slice(0, 7).reverse();
    if (recentReversed.length >= 7) {
      return recentReversed.map((r) => ({ value: r.sys, label: r.timestamp }));
    }
    const baseSlice = DEFAULT_BP_TREND_BASE.slice(0, 7 - recentReversed.length).map((v, i) => ({
      value: v,
      label: `Day ${i + 1}`,
    }));
    return [
      ...baseSlice,
      ...recentReversed.map((r) => ({ value: r.sys, label: r.timestamp })),
    ];
  }, [bpHistory]);

  const sugarTrendPoints = useMemo(() => {
    const recentReversed = [...sugarHistory].slice(0, 7).reverse();
    if (recentReversed.length >= 3) {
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
  }, [sugarHistory]);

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

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Segmented Tabs */}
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
            {/* Latest BP Summary Card */}
            <article className="bg-surface-container-lowest rounded-lg p-gutter-lg shadow-sm border border-outline-variant/40 flex flex-col gap-gutter-md">
              <header className="flex items-center justify-between gap-gutter-sm">
                <div>
                  <p className="font-label text-label-md text-on-surface-variant">
                    Latest BP Reading
                  </p>
                  <p className="font-mono text-display-md-mobile text-on-surface tabular-nums mt-1">
                    {latestBP ? `${latestBP.sys}/${latestBP.dia}` : 'No reading yet'}
                    {latestBP && (
                      <span className="font-body text-body-md text-on-surface-variant font-normal">
                        {' '}mmHg
                      </span>
                    )}
                  </p>
                </div>
                {latestBPStatus && (
                  <span
                    role="status"
                    className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm whitespace-nowrap shrink-0 ${getBadgeClasses(
                      latestBPStatus.tone,
                    )}`}
                  >
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      {latestBPStatus.icon}
                    </span>
                    <span>{latestBPStatus.label}</span>
                  </span>
                )}
              </header>

              <TrendChart
                title="7-Day Systolic Trend"
                points={bpTrendPoints}
                referenceValue={120}
                referenceLabel="Target 120"
                unit="mmHg"
                lineColor="#006A61"
              />
            </article>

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
            <h2 className="font-headline text-title-lg text-on-surface">Recent BP History</h2>
            <div className="flex flex-col gap-gutter-sm">
              {bpHistory.length === 0 ? (
                <div className="bg-surface-container-lowest rounded-lg p-gutter-lg border border-outline-variant/40 text-center py-6">
                  <p className="font-body text-body-md text-on-surface-variant">
                    No blood pressure readings logged yet. Add your first reading above.
                  </p>
                </div>
              ) : (
                bpHistory.map((item) => {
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
            {/* Latest Sugar Summary */}
            <article className="bg-surface-container-lowest rounded-xl p-gutter-lg shadow-sm border border-outline-variant/40 flex flex-col gap-gutter-md">
              <header className="flex items-center justify-between gap-gutter-sm">
                <div>
                  <p className="font-label text-label-md text-on-surface-variant">
                    Latest Blood Sugar
                  </p>
                  <p className="font-mono text-display-md-mobile text-on-surface tabular-nums mt-1">
                    {latestSugar ? latestSugar.val : 'No reading yet'}
                    {latestSugar && (
                      <span className="font-body text-body-md text-on-surface-variant font-normal">
                        {' '}mg/dL
                      </span>
                    )}
                  </p>
                </div>
                {latestSugarStatus && (
                  <span
                    role="status"
                    className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm whitespace-nowrap shrink-0 ${getBadgeClasses(
                      latestSugarStatus.tone,
                    )}`}
                  >
                    {latestSugar.timing} • {latestSugarStatus.shortLabel}
                  </span>
                )}
              </header>

              <TrendChart
                title="Recent Blood Sugar Trend"
                points={sugarTrendPoints}
                referenceValue={126}
                referenceLabel="Fasting <126"
                unit="mg/dL"
                lineColor="#00355F"
              />
            </article>

            {/* Log New Blood Sugar */}
            <form
              onSubmit={handleSaveSugar}
              noValidate
              className="bg-surface-container-lowest rounded-xl p-gutter-lg border border-outline-variant/50 flex flex-col gap-gutter-md"
            >
              <h2 className="font-headline text-title-lg text-on-surface">Log Blood Sugar</h2>
              <div className="grid grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">Sugar (mg/dL)</span>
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
                    placeholder="110"
                    className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-gutter-md py-gutter-sm font-mono text-body-lg text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-on-surface">Meal Timing</span>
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
                Save Sugar Reading
              </button>
            </form>
          </div>

          {/* Sugar History List */}
          <section className="lg:col-span-6 flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-title-lg text-on-surface">Recent Sugar History</h2>
            <div className="flex flex-col gap-gutter-sm">
              {sugarHistory.length === 0 ? (
                <div className="bg-surface-container-lowest rounded-lg p-gutter-lg border border-outline-variant/40 text-center py-6">
                  <p className="font-body text-body-md text-on-surface-variant">
                    No blood sugar readings logged yet. Add your first reading above.
                  </p>
                </div>
              ) : (
                sugarHistory.map((item) => {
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
                          {item.timestamp} • {item.timing}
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
                            aria-label={`Delete sugar reading ${item.val} mg/dL`}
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
