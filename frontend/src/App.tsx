import { useCallback, useEffect, useState } from 'react';
import { Activity, Box, FlaskConical, RefreshCw } from 'lucide-react';
import { AWISViewer } from './components/AWISViewer';
import { InferencePanel } from './components/InferencePanel';
import { SimulationLab } from './components/SimulationLab';
import { API_BASE_URL, fetchHealth, fetchManifest } from './lib/api';
import type { HealthResponse, ManifestEntry, ManifestView } from './types/awis';

type ActiveTab = 'model' | 'simulation' | 'inference';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('model');

  // Health state
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  // Manifest state (single source of truth for 3D model metadata)
  const [manifest, setManifest] = useState<ManifestEntry[]>([]);
  const [manifestError, setManifestError] = useState<string | null>(null);

  // 3D viewer state (preserved across tab switches)
  const [activeView, setActiveView] = useState<ManifestView>('OnBody');
  const [selectedComponentName, setSelectedComponentName] = useState<string | null>(
    'AWIS_VOC_Sensor_OnBody',
  );

  const checkBackendHealth = useCallback(() => {
    setCheckingHealth(true);
    fetchHealth()
      .then((res) => {
        setHealth(res);
        setHealthError(null);
        setCheckingHealth(false);
      })
      .catch((err: Error) => {
        setHealth(null);
        setHealthError(err.message);
        setCheckingHealth(false);
      });
  }, []);

  useEffect(() => {
    checkBackendHealth();
    fetchManifest()
      .then((entries) => {
        setManifest(entries);
        setManifestError(null);
        // Ensure initial selection exists in manifest
        if (entries.length > 0 && !entries.some((e) => e.name === 'AWIS_VOC_Sensor_OnBody')) {
          const firstOnBody = entries.find((e) => e.view === 'OnBody');
          setSelectedComponentName(firstOnBody ? firstOnBody.name : entries[0].name);
        }
      })
      .catch((err: Error) => {
        setManifestError(err.message);
      });
  }, [checkBackendHealth]);

  const conceptualCount = new Set(
    manifest.filter((m) => m.status === 'conceptual_sensor').map((m) => m.base_component),
  ).size;
  const onBodyCount = manifest.filter((m) => m.view === 'OnBody').length;
  const explodedCount = manifest.filter((m) => m.view === 'Exploded').length;
  const removedCount = manifest.filter((m) => m.view === 'Removed').length;

  return (
    <div className="app-shell">
      {/* Top Instrument Header */}
      <header className="top-header">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            A1
          </div>
          <div>
            <div className="brand-title">AWIS 1.0</div>
            <div className="brand-subtitle">Adaptive Wound-Monitoring Research Prototype</div>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="Primary Workspace">
          <button
            type="button"
            className={`nav-tab ${activeTab === 'model' ? 'active' : ''}`}
            onClick={() => setActiveTab('model')}
          >
            <Box size={14} />
            3D Model
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'simulation' ? 'active' : ''}`}
            onClick={() => setActiveTab('simulation')}
          >
            <Activity size={14} />
            Simulation Lab
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'inference' ? 'active' : ''}`}
            onClick={() => setActiveTab('inference')}
          >
            <FlaskConical size={14} />
            ML Inference
          </button>
        </nav>

        <div className="header-status-area">
          <div
            className={`health-chip ${health ? 'online' : 'offline'}`}
            title={health ? `${health.service} · ${health.database}` : healthError ?? 'Checking backend'}
          >
            <span className="health-dot" aria-hidden="true" />
            <span>
              {health
                ? `API ONLINE · ${health.models.join('/')}`
                : checkingHealth
                  ? 'CHECKING…'
                  : 'API OFFLINE'}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-icon"
            onClick={checkBackendHealth}
            disabled={checkingHealth}
            title={`Recheck GET ${API_BASE_URL}/health`}
            aria-label="Check backend health"
          >
            <RefreshCw size={13} />
          </button>
        </div>
      </header>

      {/* Persistent Experimental Disclaimer */}
      <div className="notice-bar" role="note">
        <span className="notice-bar-tag">Experimental</span>
        <span>
          Research prototype trained on <strong>Northwestern diabetic mouse wound data</strong> (n=20
          series per unpaired signal). <strong>Not clinically validated on human wounds</strong> and{' '}
          <strong>not a medical diagnosis</strong>. Forearm 3D visualization is illustrative only.
        </span>
      </div>

      {/* Main Content */}
      <main className="main-content">
        {activeTab === 'model' && (
          <>
            <AWISViewer
              manifest={manifest}
              manifestError={manifestError}
              activeView={activeView}
              onViewChange={setActiveView}
              selectedComponentName={selectedComponentName}
              onSelectComponent={setSelectedComponentName}
            />

            <section className="overview-strip" aria-label="System overview summary">
              <div className="stat-box">
                <div className="stat-label">Backend Health</div>
                <div className="stat-value" style={{ color: health ? '#145c5a' : '#a42c28' }}>
                  {health ? health.status.toUpperCase() : 'UNREACHABLE'}
                </div>
                <div className="stat-note">
                  {health
                    ? `${health.service} · ${health.database} · ${API_BASE_URL}`
                    : 'Run FastAPI on localhost:8090 for live data'}
                </div>
              </div>

              <div className="stat-box">
                <div className="stat-label">3D Manifest Coverage</div>
                <div className="stat-value">{manifest.length || '—'} entries</div>
                <div className="stat-note">
                  On-Body ({onBodyCount}) · Exploded ({explodedCount}) · Removed ({removedCount})
                </div>
              </div>

              <div className="stat-box">
                <div className="stat-label">Independent ML Signals</div>
                <div className="stat-value">{health ? health.models.join(' · ') : 'VOC · WVF'}</div>
                <div className="stat-note">
                  Evaluated separately; not confirmed paired animal records
                </div>
              </div>

              <div className="stat-box">
                <div className="stat-label">Sensor Elements (Manifest)</div>
                <div className="stat-value">{conceptualCount || '—'} conceptual</div>
                <div className="stat-note">
                  Temp, Moisture, pH, VOC — hardware not validated; WVF is a data channel
                </div>
              </div>
            </section>
          </>
        )}

        {activeTab === 'simulation' && <SimulationLab />}

        {activeTab === 'inference' && <InferencePanel />}
      </main>

      <footer className="app-footer">
        <span>
          AWIS 1.0 Local Demonstration · Model: StandardScaler + LogisticRegression (Day 3
          normalized ratio)
        </span>
        <span className="mono">API Base: {API_BASE_URL} · Local Only</span>
      </footer>
    </div>
  );
}
