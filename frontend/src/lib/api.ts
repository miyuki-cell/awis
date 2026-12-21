import type {
  ClearHistoryResponse,
  HealthResponse,
  HistoryResponse,
  InferenceResponse,
  ManifestEntry,
  ObservationResponse,
  ReferenceGroup,
  ScenariosResponse,
  SignalType,
} from '../types/awis';

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL?.trim() || 'http://localhost:8090'
).replace(/\/+$/, '');

export const GLB_URL = '/awis-assets/AWIS_1_0.glb';
export const MANIFEST_URL = '/awis-assets/AWIS_1_0_component_manifest.json';

export class ApiError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new ApiError(
      `Unable to reach backend at ${API_BASE_URL}. Confirm FastAPI is running on port 8090.`,
    );
  }

  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const payload = (await response.json()) as { detail?: unknown };
      if (typeof payload.detail === 'string') {
        detail = payload.detail;
      }
    } catch {
      // Keep default HTTP status message
    }
    throw new ApiError(detail, response.status);
  }

  return (await response.json()) as T;
}

export function fetchManifest(): Promise<ManifestEntry[]> {
  return requestJson<ManifestEntry[]>(MANIFEST_URL);
}

export function fetchHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>(`${API_BASE_URL}/health`);
}

export function fetchScenarios(): Promise<ScenariosResponse> {
  return requestJson<ScenariosResponse>(`${API_BASE_URL}/scenarios`);
}

export function fetchObservation(params: {
  signal: SignalType;
  group: ReferenceGroup;
  series_id: string;
  day: number;
}): Promise<ObservationResponse> {
  const query = new URLSearchParams({
    signal: params.signal,
    group: params.group,
    series_id: params.series_id,
    day: String(params.day),
  });
  return requestJson<ObservationResponse>(`${API_BASE_URL}/observation?${query.toString()}`);
}

export function runInference(params: {
  signal: SignalType;
  value: number;
}): Promise<InferenceResponse> {
  return requestJson<InferenceResponse>(`${API_BASE_URL}/inference`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params),
  });
}

export function fetchHistory(limit = 50): Promise<HistoryResponse> {
  const query = new URLSearchParams({ limit: String(limit) });
  return requestJson<HistoryResponse>(`${API_BASE_URL}/history?${query.toString()}`);
}

export function clearHistory(): Promise<ClearHistoryResponse> {
  return requestJson<ClearHistoryResponse>(`${API_BASE_URL}/history`, {
    method: 'DELETE',
  });
}
