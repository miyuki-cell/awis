import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Database, RefreshCw } from 'lucide-react';
import { fetchObservation, fetchScenarios } from '../lib/api';
import { formatNumber } from '../lib/metadata';
import type {
  ObservationResponse,
  ReferenceGroup,
  ScenariosResponse,
  SignalScenarioOptions,
  SignalType,
} from '../types/awis';
import { ProbabilityBars } from './ProbabilityBars';
import { SignalTrajectoryChart, type TrajectoryPoint } from './SignalTrajectoryChart';

interface SignalWorkbenchProps {
  signal: SignalType;
  title: string;
  options: SignalScenarioOptions;
}

function SignalWorkbench({ signal, title, options }: SignalWorkbenchProps) {
  const defaultGroup: ReferenceGroup = options.groups.includes('infected')
    ? 'infected'
    : options.groups[0];
  const [group, setGroup] = useState<ReferenceGroup>(defaultGroup);

  const availableSeries = useMemo(
    () => options.cases[group] ?? [],
    [options.cases, group],
  );

  const [seriesId, setSeriesId] = useState<string>(availableSeries[0] ?? '');
  const [day, setDay] = useState<number>(options.days.includes(3) ? 3 : options.days[0] ?? 0);

  const [observation, setObservation] = useState<ObservationResponse | null>(null);
  const [obsLoading, setObsLoading] = useState(false);
  const [obsError, setObsError] = useState<string | null>(null);

  const [trajectory, setTrajectory] = useState<TrajectoryPoint[]>([]);
  const [trajLoading, setTrajLoading] = useState(false);
  const trajectoryCacheRef = useRef<Map<string, TrajectoryPoint[]>>(new Map());

  // Reset seriesId when group changes
  useEffect(() => {
    if (!availableSeries.includes(seriesId)) {
      setSeriesId(availableSeries[0] ?? '');
    }
  }, [availableSeries, seriesId]);

  // Fetch active historical observation
  useEffect(() => {
    if (!seriesId) return;
    let cancelled = false;
    setObsLoading(true);
    setObsError(null);

    fetchObservation({ signal, group, series_id: seriesId, day })
      .then((data) => {
        if (!cancelled) {
          setObservation(data);
          setObsLoading(false);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setObsError(err.message);
          setObservation(null);
          setObsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [signal, group, seriesId, day]);

  // Fetch full trajectory (Days 0-30) independently for this signal & series
  useEffect(() => {
    if (!seriesId || options.days.length === 0) return;
    const cacheKey = `${signal}:${group}:${seriesId}`;
    const cached = trajectoryCacheRef.current.get(cacheKey);
    if (cached) {
      setTrajectory(cached);
      setTrajLoading(false);
      return;
    }

    let cancelled = false;
    setTrajLoading(true);

    Promise.all(
      options.days.map((d) =>
        fetchObservation({ signal, group, series_id: seriesId, day: d }).then((res) => ({
          day: res.day,
          value: res.normalized_value,
        })),
      ),
    )
      .then((pts) => {
        if (!cancelled) {
          trajectoryCacheRef.current.set(cacheKey, pts);
          setTrajectory(pts);
          setTrajLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTrajectory([]);
          setTrajLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [signal, group, seriesId, options.days]);

  const prediction = observation?.prediction ?? null;
  const labelMatches =
    prediction && observation ? prediction.prediction === observation.dataset_reference : null;

  return (
    <section className="signal-panel" aria-label={`${signal} Historical Observations`}>
      <div className="signal-panel-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className={`signal-code ${signal === 'WVF' ? 'wvf' : ''}`}>{signal}</span>
          <div>
            <div style={{ fontWeight: 700, fontSize: 13 }}>{title}</div>
            <div style={{ fontSize: 11, color: '#707068' }}>
              Independent series · Historical dataset (read-only)
            </div>
          </div>
        </div>
        <span className="tag">Unpaired Signal</span>
      </div>

      <div className="panel-body">
        <div className="controls-grid">
          <div>
            <label className="field-label" htmlFor={`${signal}-group`}>
              Dataset Reference Group
            </label>
            <select
              id={`${signal}-group`}
              className="select-input"
              value={group}
              onChange={(e) => setGroup(e.target.value as ReferenceGroup)}
            >
              {options.groups.map((g) => (
                <option key={g} value={g}>
                  {g} ({options.cases[g]?.length ?? 0} series)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor={`${signal}-series`}>
              Series Identifier (row index)
            </label>
            <select
              id={`${signal}-series`}
              className="select-input"
              value={seriesId}
              onChange={(e) => setSeriesId(e.target.value)}
            >
              {availableSeries.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="field-label" style={{ marginBottom: 0 }}>
              Observation Day (0–30)
            </span>
            <span className="mono" style={{ fontSize: 10.5, color: '#7a6000' }}>
              Day 3 = LOOCV prediction available
            </span>
          </div>
          <div className="day-picker" role="group" aria-label={`${signal} observation day`}>
            {options.days.map((d) => (
              <button
                key={d}
                type="button"
                className={`day-btn ${d === 3 ? 'day-model' : ''} ${d === day ? 'active' : ''}`}
                onClick={() => setDay(d)}
                title={d === 3 ? 'Day 3 (out-of-fold ML prediction available)' : `Day ${d}`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        <SignalTrajectoryChart
          signal={signal}
          points={trajectory}
          selectedDay={day}
          onSelectDay={setDay}
          loading={trajLoading}
        />

        {obsError && (
          <div className="callout callout-danger" style={{ marginBottom: 12 }}>
            <AlertCircle size={13} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            {obsError}
          </div>
        )}

        <div className="obs-readout-row">
          <div className="obs-cell">
            <div className="obs-cell-label">Normalized Value</div>
            <div className="obs-cell-value">
              {obsLoading ? '…' : observation ? formatNumber(observation.normalized_value, 5) : '—'}
            </div>
            <div className="obs-cell-sub">{observation?.unit ?? 'relative to Day 0'}</div>
          </div>
          <div className="obs-cell">
            <div className="obs-cell-label">Dataset Reference</div>
            <div style={{ marginTop: 5 }}>
              {observation ? (
                <span
                  className={`tag ${
                    observation.dataset_reference === 'infected' ? 'tag-infected' : 'tag-control'
                  }`}
                >
                  {observation.dataset_reference}
                </span>
              ) : (
                <span className="mono">—</span>
              )}
            </div>
            <div className="obs-cell-sub" style={{ marginTop: 4 }}>
              Label only, not ML input
            </div>
          </div>
          <div className="obs-cell">
            <div className="obs-cell-label">Measurement</div>
            <div style={{ fontSize: 12, fontWeight: 600, marginTop: 4 }}>
              {observation?.measurement ?? `${signal} flux`}
            </div>
            <div className="obs-cell-sub">Day {day} · {seriesId || '—'}</div>
          </div>
        </div>

        {/* Historical Prediction Block */}
        <div style={{ border: '1px solid #cbcBC4', background: '#fafaf7', padding: 12 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              flexWrap: 'wrap',
              marginBottom: 8,
            }}
          >
            <span className="panel-title" style={{ fontSize: 10.5 }}>
              Historical ML Prediction · Out-of-Fold
            </span>
            <span className="tag tag-accent">Historical Observation</span>
          </div>

          {observation?.prediction_status === 'available' && prediction ? (
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 12, color: '#4c4c46' }}>Model output:</span>
                  <span
                    className={`tag ${
                      prediction.prediction === 'infected' ? 'tag-infected' : 'tag-control'
                    }`}
                    style={{ fontSize: 11.5, padding: '3px 8px', fontWeight: 600 }}
                  >
                    {prediction.prediction}
                  </span>
                </div>
                {labelMatches !== null && (
                  <span className={`tag ${labelMatches ? 'tag-control' : 'tag-infected'}`}>
                    {labelMatches
                      ? 'Matches dataset label'
                      : 'Differs from dataset label (misclassified)'}
                  </span>
                )}
              </div>

              <ProbabilityBars probability={prediction.probability} />

              <div
                className="mono"
                style={{
                  marginTop: 10,
                  paddingTop: 8,
                  borderTop: '1px solid #e2e2dc',
                  fontSize: 10.5,
                  color: '#5c5c54',
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 6,
                }}
              >
                <span>Method: {prediction.evaluation_method}</span>
                <span>Source: {prediction.prediction_source}</span>
              </div>

              <ul className="limitations-list">
                {prediction.limitations.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ fontSize: 12, color: '#52524c' }}>
                Historical LOOCV predictions are available for <strong>Day 3</strong> only.
                Status: <span className="mono">{observation?.prediction_status ?? 'loading'}</span>
              </div>
              {options.days.includes(3) && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setDay(3)}
                >
                  Jump to Day 3
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function SimulationLab() {
  const [scenarios, setScenarios] = useState<ScenariosResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadScenarios = () => {
    setLoading(true);
    setError(null);
    fetchScenarios()
      .then((data) => {
        setScenarios(data);
        setLoading(false);
      })
      .catch((err: Error) => {
        setError(err.message);
        setLoading(false);
      });
  };

  useEffect(() => {
    loadScenarios();
  }, []);

  return (
    <div>
      <div className="section-header">
        <div>
          <h2 className="section-title">Historical Research Simulation Lab</h2>
          <p className="section-desc">
            Read-only observations from the{' '}
            <strong>{scenarios?.dataset ?? 'Northwestern mouse wound study'}</strong>. Calling{' '}
            <span className="mono">GET /observation</span> never creates inference history records.
          </p>
        </div>
        <button type="button" className="btn" onClick={loadScenarios} disabled={loading}>
          <RefreshCw size={13} />
          Reload Scenarios
        </button>
      </div>

      {error && (
        <div className="callout callout-danger" style={{ marginBottom: 14 }}>
          <strong>Backend unavailable:</strong> {error}
          <div className="mono" style={{ marginTop: 6, fontSize: 11 }}>
            Start API locally: .venv/bin/uvicorn backend.api:app --host 127.0.0.1 --port 8090
          </div>
        </div>
      )}

      {loading && !scenarios && (
        <div className="panel">
          <div className="panel-body" style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#52524c' }}>
            <Database size={16} />
            Loading scenario metadata from <span className="mono">GET /scenarios</span>…
          </div>
        </div>
      )}

      {scenarios && (
        <>
          <div className="dual-signal-grid">
            {scenarios.options.VOC && (
              <SignalWorkbench
                signal="VOC"
                title="Normalized VOC Flux"
                options={scenarios.options.VOC}
              />
            )}
            {scenarios.options.WVF && (
              <SignalWorkbench
                signal="WVF"
                title="Normalized Water Vapor Flux (WVF)"
                options={scenarios.options.WVF}
              />
            )}
          </div>

          <div className="notes-grid">
            <div className="panel">
              <div className="panel-header">
                <div className="panel-title">Dataset Pairing & Provenance Notes</div>
                <span className="mono" style={{ fontSize: 10.5, color: '#707068' }}>
                  GET /scenarios
                </span>
              </div>
              <div className="panel-body">
                <ul className="limitations-list" style={{ marginTop: 0, fontSize: 12, color: '#141411' }}>
                  {(scenarios.notes ?? [
                    'VOC and WVF series are not confirmed paired animal records.',
                    'Series IDs are temporary row-index identifiers.',
                    'control and infected are dataset reference labels, not ML input features.',
                  ]).map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
                <div style={{ marginTop: 8, fontSize: 11.5, color: '#52524c' }}>
                  Source publication: Northwestern wearable wound-sensor study (diabetic mouse
                  wounds, DOI: <span className="mono">10.1073/pnas.2613824123</span>).
                </div>
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <div className="panel-title">Initial Day 3 LOOCV Reference Summary</div>
                <span className="tag">reports/experiment.md</span>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Signal</th>
                      <th className="num">n</th>
                      <th className="num">Accuracy</th>
                      <th className="num">Balanced Acc.</th>
                      <th className="num">Correct</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="mono" style={{ fontWeight: 600 }}>VOC</td>
                      <td className="num">20</td>
                      <td className="num">90.00%</td>
                      <td className="num">93.33%</td>
                      <td className="num">18 / 20</td>
                    </tr>
                    <tr>
                      <td className="mono" style={{ fontWeight: 600 }}>WVF</td>
                      <td className="num">20</td>
                      <td className="num">100.00%</td>
                      <td className="num">100.00%</td>
                      <td className="num">20 / 20</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div style={{ padding: '8px 12px', fontSize: 11, color: '#52524c', background: '#fafaf7' }}>
                5 control and 15 infected mouse-wound series per signal. Day 3 was selected after
                exploratory examination; metrics may be optimistic and are not clinical performance.
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
