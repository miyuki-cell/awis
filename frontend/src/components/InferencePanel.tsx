import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  FlaskConical,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { clearHistory, fetchHistory, runInference } from '../lib/api';
import { formatNumber, formatPercent, formatUtcTimestamp } from '../lib/metadata';
import type {
  HistoryItem,
  InferenceResponse,
  SignalType,
} from '../types/awis';
import { ProbabilityBars } from './ProbabilityBars';

const SIGNAL_PRESETS: Record<SignalType, Array<{ label: string; value: string }>> = {
  VOC: [
    { label: '1.0 (baseline ratio)', value: '1.0' },
    { label: '2.0', value: '2.0' },
    { label: '2.5', value: '2.5' },
    { label: '3.2', value: '3.2' },
  ],
  WVF: [
    { label: '1.0 (baseline ratio)', value: '1.0' },
    { label: '1.8', value: '1.8' },
    { label: '2.5', value: '2.5' },
    { label: '3.0', value: '3.0' },
  ],
};

export function InferencePanel() {
  const [signal, setSignal] = useState<SignalType>('VOC');
  const [inputValue, setInputValue] = useState<string>('2.5');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<InferenceResponse | null>(null);

  const [historyItems, setHistoryItems] = useState<HistoryItem[]>([]);
  const [historyCount, setHistoryCount] = useState(0);
  const [historyLimit, setHistoryLimit] = useState(50);
  const [historyFilter, setHistoryFilter] = useState<'ALL' | SignalType>('ALL');
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearedBanner, setClearedBanner] = useState<string | null>(null);

  const loadHistory = (limit = historyLimit) => {
    setHistoryLoading(true);
    setHistoryError(null);
    fetchHistory(limit)
      .then((res) => {
        setHistoryItems(res.items);
        setHistoryCount(res.count);
        setHistoryLoading(false);
      })
      .catch((err: Error) => {
        setHistoryError(err.message);
        setHistoryLoading(false);
      });
  };

  useEffect(() => {
    loadHistory(historyLimit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [historyLimit]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setClearedBanner(null);

    const parsed = Number(inputValue);
    if (inputValue.trim() === '' || !Number.isFinite(parsed) || parsed < 0) {
      setSubmitError('Enter a finite, non-negative Day 3 normalized signal value.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await runInference({ signal, value: parsed });
      setResult(response);
      loadHistory(historyLimit);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Inference request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmClear = async () => {
    setClearing(true);
    setHistoryError(null);
    try {
      const res = await clearHistory();
      setConfirmClear(false);
      setClearedBanner(`Cleared ${res.deleted_records} stored inference record(s) from SQLite.`);
      loadHistory(historyLimit);
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'Could not clear history.');
    } finally {
      setClearing(false);
    }
  };

  const filteredHistory =
    historyFilter === 'ALL'
      ? historyItems
      : historyItems.filter((item) => item.signal === historyFilter);

  return (
    <div>
      <div className="section-header">
        <div>
          <h2 className="section-title">Manual ML Inference & History</h2>
          <p className="section-desc">
            Submit a new Day 3 normalized signal value (<span className="mono">POST /inference</span>)
            independently for VOC or WVF. Distinct from read-only historical dataset observations.
          </p>
        </div>
        <span className="tag tag-dark">MODE: new_input (persisted to SQLite)</span>
      </div>

      <div className="inference-layout">
        {/* Left: Inference Submission Form & Output */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <section className="panel" aria-label="Manual inference input form">
            <div className="panel-header">
              <div className="panel-title">
                <FlaskConical size={13} />
                New Input Inference
              </div>
              <span className="tag tag-accent">Day 3 Model</span>
            </div>

            <form className="panel-body" onSubmit={handleSubmit}>
              <div style={{ marginBottom: 12 }}>
                <span className="field-label">Select Independent Signal</span>
                <div className="signal-toggle" role="group" aria-label="Inference signal">
                  <button
                    type="button"
                    className={`signal-toggle-btn ${signal === 'VOC' ? 'active' : ''}`}
                    onClick={() => setSignal('VOC')}
                  >
                    VOC (Volatile Organic)
                  </button>
                  <button
                    type="button"
                    className={`signal-toggle-btn ${signal === 'WVF' ? 'active wvf' : ''}`}
                    onClick={() => setSignal('WVF')}
                  >
                    WVF (Water Vapor Flux)
                  </button>
                </div>
                <div style={{ fontSize: 11, color: '#707068', marginTop: 4 }}>
                  VOC and WVF models are trained separately and cannot be combined as paired input.
                </div>
              </div>

              <div style={{ marginBottom: 12 }}>
                <label className="field-label" htmlFor="inference-value-input">
                  Day 3 Normalized {signal} Value (relative to Day 0)
                </label>
                <input
                  id="inference-value-input"
                  className="text-input"
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="e.g. 2.5"
                />
                <div style={{ fontSize: 10.5, color: '#707068', marginTop: 5 }}>
                  Example test values (not clinical thresholds):
                </div>
                <div className="preset-row">
                  {SIGNAL_PRESETS[signal].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setInputValue(preset.value)}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="callout" style={{ marginBottom: 12 }}>
                Expects a <strong>normalized Day 3 ratio</strong> (value / Day 0 baseline), not a
                raw physical sensor reading. Successful submissions are saved to{' '}
                <span className="mono">SQLite</span> history.
              </div>

              {submitError && (
                <div className="callout callout-danger" style={{ marginBottom: 12 }}>
                  {submitError}
                </div>
              )}

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%', height: 36 }}
                disabled={submitting}
              >
                {submitting ? 'Running Inference…' : `Run ${signal} Inference`}
              </button>
            </form>
          </section>

          {/* Inference Result Card */}
          <section className="panel" aria-label="Inference result">
            <div className="panel-header">
              <div className="panel-title">Latest Manual Inference Output</div>
              {result && (
                <span className={`tag ${result.signal === 'WVF' ? 'status-data-channel' : 'tag-accent'}`}>
                  {result.signal} · Day {result.day}
                </span>
              )}
            </div>
            <div className="panel-body">
              {!result ? (
                <div className="inspector-detail-empty">
                  Submit a normalized Day 3 value above to run the full-dataset{' '}
                  <span className="mono">StandardScaler + LogisticRegression</span> model and view
                  probabilities and scientific limitations.
                </div>
              ) : (
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      marginBottom: 10,
                      paddingBottom: 10,
                      borderBottom: '1px solid #e2e2dc',
                    }}
                  >
                    <div>
                      <div className="field-label" style={{ marginBottom: 2 }}>
                        Model Classification
                      </div>
                      <span
                        className={`tag ${
                          result.prediction === 'infected' ? 'tag-infected' : 'tag-control'
                        }`}
                        style={{ fontSize: 13, padding: '4px 10px', fontWeight: 700 }}
                      >
                        {result.prediction}
                      </span>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="field-label" style={{ marginBottom: 2 }}>
                        Submitted Input
                      </div>
                      <div className="mono" style={{ fontSize: 16, fontWeight: 600 }}>
                        {formatNumber(result.input_value, 4)}
                      </div>
                    </div>
                  </div>

                  <ProbabilityBars probability={result.probability} />

                  <dl className="inspector-kv" style={{ margin: '12px 0 0' }}>
                    <dt>Algorithm</dt>
                    <dd className="mono" style={{ fontSize: 11 }}>
                      {result.model_info.algorithm}
                    </dd>
                    <dt>Samples</dt>
                    <dd className="mono">{result.model_info.training_samples} (all Day 3 series)</dd>
                    <dt>Dataset</dt>
                    <dd>{result.model_info.dataset}</dd>
                  </dl>

                  <div className="callout" style={{ marginTop: 12 }}>
                    <div style={{ fontWeight: 700, marginBottom: 3 }}>
                      Experimental Limitations (not a medical diagnosis)
                    </div>
                    <ul className="limitations-list" style={{ marginTop: 2 }}>
                      {result.limitations.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right: Persistent History Table */}
        <section className="panel" aria-label="Inference history">
          <div className="panel-header" style={{ flexWrap: 'wrap' }}>
            <div className="panel-title">
              Stored Inference History ({filteredHistory.length}
              {historyFilter !== 'ALL' ? ` of ${historyCount}` : ''})
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <select
                aria-label="Filter history by signal"
                className="select-input"
                style={{ width: 98, height: 26, fontSize: 11 }}
                value={historyFilter}
                onChange={(e) => setHistoryFilter(e.target.value as 'ALL' | SignalType)}
              >
                <option value="ALL">All signals</option>
                <option value="VOC">VOC only</option>
                <option value="WVF">WVF only</option>
              </select>

              <select
                aria-label="History limit"
                className="select-input"
                style={{ width: 88, height: 26, fontSize: 11 }}
                value={historyLimit}
                onChange={(e) => setHistoryLimit(Number(e.target.value))}
              >
                <option value={10}>Limit 10</option>
                <option value={25}>Limit 25</option>
                <option value={50}>Limit 50</option>
                <option value={100}>Limit 100</option>
                <option value={200}>Limit 200</option>
              </select>

              <button
                type="button"
                className="btn btn-sm"
                onClick={() => loadHistory(historyLimit)}
                disabled={historyLoading}
              >
                <RefreshCw size={12} />
                Refresh
              </button>

              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => {
                  setClearedBanner(null);
                  setConfirmClear(true);
                }}
                disabled={historyCount === 0 || confirmClear}
              >
                <Trash2 size={12} />
                Clear History
              </button>
            </div>
          </div>

          {confirmClear && (
            <div className="inline-confirm" role="alert">
              <AlertTriangle size={14} style={{ flexShrink: 0 }} />
              <span style={{ flex: 1 }}>
                Delete all {historyCount} record(s) from SQLite via{' '}
                <span className="mono">DELETE /history</span>? This endpoint has no authentication
                and cannot be undone.
              </span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setConfirmClear(false)}
                disabled={clearing}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={handleConfirmClear}
                disabled={clearing}
                style={{ fontWeight: 600 }}
              >
                {clearing ? 'Deleting…' : 'Confirm Delete'}
              </button>
            </div>
          )}

          {clearedBanner && (
            <div
              style={{
                padding: '8px 12px',
                background: '#fff8d1',
                borderBottom: '1px solid #d9be40',
                fontSize: 12,
              }}
            >
              {clearedBanner}
            </div>
          )}

          {historyError && (
            <div className="callout callout-danger" style={{ margin: 12 }}>
              {historyError}
            </div>
          )}

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp (UTC)</th>
                  <th>Source Mode</th>
                  <th>Signal</th>
                  <th className="num">Day</th>
                  <th className="num">Input Value</th>
                  <th>Prediction</th>
                  <th className="num">P(Control)</th>
                  <th className="num">P(Infected)</th>
                </tr>
              </thead>
              <tbody>
                {filteredHistory.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: 24, textAlign: 'center', color: '#707068' }}>
                      {historyLoading
                        ? 'Loading history from GET /history…'
                        : historyFilter !== 'ALL'
                          ? `No stored inference records for ${historyFilter}.`
                          : 'No manual inference records stored yet. Run an inference request to populate SQLite history.'}
                    </td>
                  </tr>
                ) : (
                  filteredHistory.map((item) => (
                    <tr key={item.id}>
                      <td className="mono" style={{ fontSize: 11 }}>
                        {formatUtcTimestamp(item.created_at)}
                      </td>
                      <td>
                        <span className="tag">{item.mode}</span>
                      </td>
                      <td>
                        <span
                          className={`tag ${
                            item.signal === 'WVF' ? 'status-data-channel' : 'tag-accent'
                          }`}
                        >
                          {item.signal}
                        </span>
                      </td>
                      <td className="num">{item.day}</td>
                      <td className="num">{formatNumber(item.input_value, 4)}</td>
                      <td>
                        <span
                          className={`tag ${
                            item.prediction === 'infected' ? 'tag-infected' : 'tag-control'
                          }`}
                        >
                          {item.prediction}
                        </span>
                      </td>
                      <td className="num">{formatPercent(item.probability.control)}</td>
                      <td className="num">{formatPercent(item.probability.infected)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div
            style={{
              padding: '9px 12px',
              background: '#fafaf7',
              borderTop: '1px solid #e2e2dc',
              fontSize: 11,
              color: '#5c5c54',
              display: 'flex',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <span>
              Probabilities shown are uncalibrated model outputs from experimental mouse-study data.
            </span>
            <span className="mono">SQLite · GET /history?limit={historyLimit}</span>
          </div>
        </section>
      </div>
    </div>
  );
}
