export type SignalType = 'VOC' | 'WVF';
export type ReferenceGroup = 'control' | 'infected';

export type ManifestView = 'OnBody' | 'Exploded' | 'Removed';

export type ComponentStatus =
  | 'structural'
  | 'conceptual_sensor'
  | 'reusable_module'
  | 'future_placeholder'
  | 'research_data_channel'
  | 'context_anatomy';

export interface ManifestEntry {
  name: string;
  base_component: string;
  view: ManifestView;
  label: string;
  status: ComponentStatus;
  function: string;
}

export interface HealthResponse {
  status: string;
  service: string;
  models: string[];
  database: string;
}

export interface SignalScenarioOptions {
  groups: ReferenceGroup[];
  days: number[];
  cases: Record<ReferenceGroup, string[]>;
}

export interface ScenariosResponse {
  dataset: string;
  available_signals: SignalType[];
  options: Record<SignalType, SignalScenarioOptions>;
  notes?: string[];
}

export interface ProbabilityMap {
  control: number;
  infected: number;
}

export interface HistoricalPrediction {
  signal: SignalType;
  day: number;
  input_value: number;
  prediction: ReferenceGroup;
  probability: ProbabilityMap;
  evaluation_method: string;
  prediction_source: string;
  limitations: string[];
}

export interface ObservationResponse {
  signal: SignalType;
  group: ReferenceGroup;
  series_id: string;
  day: number;
  normalized_value: number;
  measurement: string;
  unit: string;
  dataset_reference: ReferenceGroup;
  prediction: HistoricalPrediction | null;
  prediction_status: 'available' | 'unavailable_for_this_day' | string;
}

export interface InferenceModelInfo {
  algorithm: string;
  training_samples: number;
  dataset: string;
}

export interface InferenceResponse {
  signal: SignalType;
  day: number;
  input_value: number;
  prediction: ReferenceGroup;
  probability: ProbabilityMap;
  model_info: InferenceModelInfo;
  limitations: string[];
}

export interface HistoryItem {
  id: string;
  created_at: string;
  mode: string;
  signal: SignalType;
  day: number;
  input_value: number;
  series_id: string | null;
  reference_group: string | null;
  prediction: ReferenceGroup;
  probability: ProbabilityMap;
}

export interface HistoryResponse {
  count: number;
  items: HistoryItem[];
}

export interface ClearHistoryResponse {
  status: string;
  deleted_records: number;
}
