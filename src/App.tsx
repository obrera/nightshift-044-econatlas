import { useEffect, useMemo, useState } from 'react';
import { exportWatchlist, importWatchlist, loadWatchlist, saveWatchlist } from './lib/storage';
import { fetchCountries, fetchIndicatorSeries, searchIndicators } from './lib/worldBank';
import type { Country, Indicator, IndicatorPoint, WatchlistItem } from './types';

const DEFAULT_INDICATOR: Indicator = {
  id: 'NY.GDP.PCAP.CD',
  name: 'GDP per capita (current US$)',
};

const DEFAULT_COUNTRIES = ['USA', 'CHN', 'DEU'];
const DEFAULT_RANGE: [number, number] = [2010, 2023];

function formatValue(value: number | null) {
  if (value === null) {
    return 'n/a';
  }

  return new Intl.NumberFormat('en-US', {
    notation: value >= 1_000_000 ? 'compact' : 'standard',
    maximumFractionDigits: value >= 100 ? 0 : 2,
  }).format(value);
}

function linePath(points: Array<{ x: number; y: number }>) {
  return points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');
}

function TrendChart({
  points,
  compareMode = false,
}: {
  points: IndicatorPoint[];
  compareMode?: boolean;
}) {
  if (!points.length) {
    return (
      <div className="flex h-72 items-center justify-center rounded-3xl border border-slate-800 bg-slate-900/70 text-sm text-slate-400">
        No data for the current selection.
      </div>
    );
  }

  const width = 640;
  const height = 280;
  const padding = 24;
  const values = points.map((point) => point.value ?? 0);
  const years = points.map((point) => Number(point.date));
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const minYear = Math.min(...years);
  const maxYear = Math.max(...years);
  const grouped = points.reduce<Record<string, IndicatorPoint[]>>((accumulator, point) => {
    const key = point.country.id;
    accumulator[key] = [...(accumulator[key] ?? []), point];
    return accumulator;
  }, {});
  const palette = ['#22d3ee', '#f59e0b', '#f472b6'];

  return (
    <div className="rounded-3xl border border-cyan-400/15 bg-slate-900/90 p-4 shadow-glow">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-72 w-full">
        <rect width={width} height={height} rx="18" fill="transparent" />
        {[0, 1, 2, 3].map((step) => {
          const y = padding + ((height - padding * 2) / 3) * step;
          return <line key={step} x1={padding} x2={width - padding} y1={y} y2={y} stroke="#1e293b" />;
        })}
        {Object.values(grouped).map((series, index) => {
          const mapped = series.map((point) => {
            const x =
              padding +
              ((Number(point.date) - minYear) / Math.max(maxYear - minYear, 1)) * (width - padding * 2);
            const y =
              height -
              padding -
              (((point.value ?? minValue) - minValue) / Math.max(maxValue - minValue, 1)) * (height - padding * 2);
            return { x, y };
          });
          return (
            <g key={series[0]?.country.id ?? index}>
              <path
                d={linePath(mapped)}
                fill="none"
                stroke={palette[index % palette.length]}
                strokeWidth="3"
                strokeLinecap="round"
              />
              {mapped.map((point, pointIndex) => (
                <circle
                  key={`${series[pointIndex]?.country.id}-${series[pointIndex]?.date}`}
                  cx={point.x}
                  cy={point.y}
                  r="3.5"
                  fill={palette[index % palette.length]}
                />
              ))}
            </g>
          );
        })}
      </svg>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
        <span>
          {minYear} to {maxYear}
        </span>
        <span>
          {formatValue(minValue)} to {formatValue(maxValue)}
        </span>
        {compareMode && (
          <div className="flex flex-wrap gap-3">
            {Object.values(grouped).map((series, index) => (
              <span key={series[0]?.country.id} className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: palette[index % palette.length] }} />
                {series[0]?.country.value}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
      <p className="text-xs uppercase tracking-[0.24em] text-slate-500">{label}</p>
      <p className="mt-2 text-xl font-semibold text-white">{value}</p>
    </div>
  );
}

export default function App() {
  const [countries, setCountries] = useState<Country[]>([]);
  const [indicatorQuery, setIndicatorQuery] = useState('');
  const [indicatorOptions, setIndicatorOptions] = useState<Indicator[]>([DEFAULT_INDICATOR]);
  const [selectedIndicator, setSelectedIndicator] = useState<Indicator>(DEFAULT_INDICATOR);
  const [selectedCountry, setSelectedCountry] = useState('USA');
  const [compareCountries, setCompareCountries] = useState<string[]>(DEFAULT_COUNTRIES);
  const [yearStart, setYearStart] = useState(DEFAULT_RANGE[0]);
  const [yearEnd, setYearEnd] = useState(DEFAULT_RANGE[1]);
  const [explorerPoints, setExplorerPoints] = useState<IndicatorPoint[]>([]);
  const [comparisonPoints, setComparisonPoints] = useState<IndicatorPoint[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>(() => loadWatchlist());
  const [noteDraft, setNoteDraft] = useState('');
  const [status, setStatus] = useState('Loading World Bank metadata...');

  useEffect(() => {
    fetchCountries()
      .then((countryRows) => {
        const sorted = countryRows.sort((left, right) => left.name.localeCompare(right.name));
        setCountries(sorted);
      })
      .catch(() => setStatus('Could not load country list from the World Bank API.'));
  }, []);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      searchIndicators(indicatorQuery)
        .then((results) => {
          if (results.length) {
            setIndicatorOptions(results);
          }
        })
        .catch(() => setStatus('Indicator search is currently unavailable.'));
    }, 300);

    return () => window.clearTimeout(handle);
  }, [indicatorQuery]);

  useEffect(() => {
    saveWatchlist(watchlist);
  }, [watchlist]);

  useEffect(() => {
    setStatus('Refreshing explorer trend...');
    fetchIndicatorSeries(selectedIndicator.id, [selectedCountry], yearStart, yearEnd)
      .then((series) => {
        setExplorerPoints(series);
        setStatus('Live World Bank data loaded.');
      })
      .catch(() => setStatus('Trend data request failed.'));
  }, [selectedCountry, selectedIndicator, yearEnd, yearStart]);

  useEffect(() => {
    fetchIndicatorSeries(selectedIndicator.id, compareCountries, yearStart, yearEnd)
      .then((series) => setComparisonPoints(series))
      .catch(() => setStatus('Comparison data request failed.'));
  }, [compareCountries, selectedIndicator, yearEnd, yearStart]);

  const selectedCountryName = countries.find((country) => country.id === selectedCountry)?.name ?? selectedCountry;

  const latestExplorerPoint = useMemo(
    () => [...explorerPoints].sort((left, right) => Number(right.date) - Number(left.date))[0],
    [explorerPoints],
  );

  const comparisonLeaders = useMemo(() => {
    const byCountry = comparisonPoints.reduce<Record<string, IndicatorPoint>>((accumulator, point) => {
      const current = accumulator[point.country.id];
      if (!current || Number(point.date) > Number(current.date)) {
        accumulator[point.country.id] = point;
      }
      return accumulator;
    }, {});

    return Object.values(byCountry).sort((left, right) => (right.value ?? 0) - (left.value ?? 0));
  }, [comparisonPoints]);

  const addCurrentViewToWatchlist = () => {
    const nextItem: WatchlistItem = {
      id: crypto.randomUUID(),
      indicatorId: selectedIndicator.id,
      indicatorName: selectedIndicator.name,
      countries: compareCountries,
      yearStart,
      yearEnd,
      note: noteDraft,
      createdAt: new Date().toISOString(),
    };
    setWatchlist((current) => [nextItem, ...current]);
    setNoteDraft('');
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(34,211,238,0.18),_transparent_34%),linear-gradient(180deg,#020617_0%,#020617_45%,#0f172a_100%)] text-ink">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <header className="rounded-[2rem] border border-cyan-300/10 bg-slate-900/80 p-6 shadow-glow backdrop-blur">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-4">
              <p className="text-xs uppercase tracking-[0.4em] text-cyan-300/70">Nightshift Build 044</p>
              <div>
                <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">EconAtlas</h1>
                <p className="mt-3 max-w-2xl text-sm text-slate-300 sm:text-base">
                  Explore World Bank indicators, compare up to three economies side by side, and keep a reusable
                  dashboard of the views that matter.
                </p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <StatCard label="Status" value={status} />
              <StatCard label="Current country" value={selectedCountryName} />
              <StatCard
                label="Latest point"
                value={
                  latestExplorerPoint
                    ? `${latestExplorerPoint.date}: ${formatValue(latestExplorerPoint.value)}`
                    : 'Awaiting data'
                }
              />
            </div>
          </div>
        </header>

        <main className="mt-6 grid gap-6 xl:grid-cols-[1.3fr_0.7fr]">
          <section className="space-y-6">
            <div className="rounded-[2rem] border border-slate-800 bg-slate-900/75 p-5 shadow-glow">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.35em] text-cyan-300/70">Capability 1</p>
                  <h2 className="mt-2 text-2xl font-semibold text-white">Indicator Explorer</h2>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="text-sm">
                    <span className="mb-1 block text-slate-400">Indicator search</span>
                    <input
                      value={indicatorQuery}
                      onChange={(event) => setIndicatorQuery(event.target.value)}
                      placeholder="GDP, inflation, CO2..."
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none ring-0 placeholder:text-slate-500 focus:border-cyan-400"
                    />
                  </label>
                  <label className="text-sm">
                    <span className="mb-1 block text-slate-400">Indicator</span>
                    <select
                      value={selectedIndicator.id}
                      onChange={(event) => {
                        const next = indicatorOptions.find((indicator) => indicator.id === event.target.value);
                        if (next) {
                          setSelectedIndicator(next);
                        }
                      }}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white focus:border-cyan-400"
                    >
                      {indicatorOptions.map((indicator) => (
                        <option key={indicator.id} value={indicator.id}>
                          {indicator.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-sm">
                    <span className="mb-1 block text-slate-400">Country</span>
                    <select
                      value={selectedCountry}
                      onChange={(event) => setSelectedCountry(event.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white focus:border-cyan-400"
                    >
                      {countries.map((country) => (
                        <option key={country.id} value={country.id}>
                          {country.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-sm">
                      <span className="mb-1 block text-slate-400">Start</span>
                      <input
                        type="number"
                        min="1960"
                        max={yearEnd}
                        value={yearStart}
                        onChange={(event) => setYearStart(Number(event.target.value))}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white focus:border-cyan-400"
                      />
                    </label>
                    <label className="text-sm">
                      <span className="mb-1 block text-slate-400">End</span>
                      <input
                        type="number"
                        min={yearStart}
                        max="2024"
                        value={yearEnd}
                        onChange={(event) => setYearEnd(Number(event.target.value))}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white focus:border-cyan-400"
                      />
                    </label>
                  </div>
                </div>
              </div>
              <p className="mt-4 max-w-3xl text-sm text-slate-400">{selectedIndicator.sourceNote ?? selectedIndicator.name}</p>
              <div className="mt-5">
                <TrendChart points={explorerPoints} />
              </div>
            </div>

            <div className="rounded-[2rem] border border-slate-800 bg-slate-900/75 p-5 shadow-glow">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.35em] text-amber-300/70">Capability 2</p>
                  <h2 className="mt-2 text-2xl font-semibold text-white">Country Comparison</h2>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {[0, 1, 2].map((index) => (
                    <label key={index} className="text-sm">
                      <span className="mb-1 block text-slate-400">Country {index + 1}</span>
                      <select
                        value={compareCountries[index] ?? ''}
                        onChange={(event) => {
                          setCompareCountries((current) => {
                            const next = [...current];
                            next[index] = event.target.value;
                            return Array.from(new Set(next.filter(Boolean))).slice(0, 3);
                          });
                        }}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white focus:border-amber-400"
                      >
                        {countries.map((country) => (
                          <option key={country.id} value={country.id}>
                            {country.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </div>
              <div className="mt-5">
                <TrendChart points={comparisonPoints} compareMode />
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                {comparisonLeaders.map((point, index) => (
                  <div key={point.country.id} className="rounded-2xl border border-slate-800 bg-slate-950/80 p-4">
                    <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Rank {index + 1}</p>
                    <h3 className="mt-2 text-lg font-semibold text-white">{point.country.value}</h3>
                    <p className="mt-1 text-sm text-slate-400">
                      {point.date}: {formatValue(point.value)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <aside className="space-y-6">
            <section className="rounded-[2rem] border border-slate-800 bg-slate-900/75 p-5 shadow-glow">
              <p className="text-xs uppercase tracking-[0.35em] text-emerald-300/70">Capability 3</p>
              <h2 className="mt-2 text-2xl font-semibold text-white">Persistent Dashboard</h2>
              <p className="mt-3 text-sm text-slate-400">
                Save any comparison view with notes, then export or import the dashboard as JSON.
              </p>
              <textarea
                value={noteDraft}
                onChange={(event) => setNoteDraft(event.target.value)}
                rows={4}
                placeholder="Add context about why this metric matters..."
                className="mt-4 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400"
              />
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  onClick={addCurrentViewToWatchlist}
                  className="rounded-full bg-emerald-400 px-4 py-2 text-sm font-medium text-slate-950 transition hover:bg-emerald-300"
                >
                  Save current view
                </button>
                <button
                  onClick={() => exportWatchlist(watchlist)}
                  className="rounded-full border border-slate-700 px-4 py-2 text-sm text-slate-200 transition hover:border-cyan-400 hover:text-cyan-200"
                >
                  Export JSON
                </button>
                <label className="rounded-full border border-slate-700 px-4 py-2 text-sm text-slate-200 transition hover:border-cyan-400 hover:text-cyan-200">
                  Import JSON
                  <input
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={async (event) => {
                      const file = event.target.files?.[0];
                      if (!file) {
                        return;
                      }
                      try {
                        const imported = await importWatchlist(file);
                        setWatchlist(imported);
                      } catch {
                        setStatus('Watchlist import failed. Use a valid JSON export from EconAtlas.');
                      }
                    }}
                  />
                </label>
              </div>
            </section>

            <section className="rounded-[2rem] border border-slate-800 bg-slate-900/75 p-5 shadow-glow">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-white">Watchlist</h3>
                <span className="text-sm text-slate-400">{watchlist.length} saved</span>
              </div>
              <div className="mt-4 space-y-3">
                {watchlist.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-slate-700 p-4 text-sm text-slate-400">
                    No saved views yet.
                  </div>
                )}
                {watchlist.map((item) => (
                  <article key={item.id} className="rounded-2xl border border-slate-800 bg-slate-950/80 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="font-medium text-white">{item.indicatorName}</h4>
                        <p className="mt-1 text-xs uppercase tracking-[0.2em] text-slate-500">
                          {item.countries.join(' / ')} | {item.yearStart}-{item.yearEnd}
                        </p>
                      </div>
                      <button
                        onClick={() => setWatchlist((current) => current.filter((entry) => entry.id !== item.id))}
                        className="text-sm text-slate-500 hover:text-rose-300"
                      >
                        Remove
                      </button>
                    </div>
                    <p className="mt-3 text-sm text-slate-300">{item.note || 'No note added.'}</p>
                  </article>
                ))}
              </div>
            </section>
          </aside>
        </main>
      </div>
    </div>
  );
}
