export type CropType =
  | 'Selada'
  | 'Pakcoy'
  | 'Bayam'
  | 'Kangkung'
  | 'Tomat'
  | 'Cabai Rawit'
  | 'Wortel'
  | 'Brokoli';

export type OrganicStatus = 'Organik' | 'Masa konversi';
export type SoilStatus = 'Baik' | 'Perlu perhatian' | 'Kritis';
export type PestRisk = 'Rendah' | 'Sedang' | 'Tinggi';
export type ComplianceStatus = 'Sesuai' | 'Perlu cek' | 'Tidak sesuai';
export type ActivityType =
  | 'Olah Tanah'
  | 'Penanaman'
  | 'Pemupukan'
  | 'Pengendalian OPT'
  | 'Penyiraman'
  | 'Panen';

export interface AuthUser {
  email: string;
  name: string;
  role: string;
}

export interface AuthSession {
  token: string;
  user: AuthUser;
}

export interface FarmInfo {
  name: string;
  location: string;
  elevation_m: number;
}

export interface RecItem {
  priority: 'Tinggi' | 'Sedang' | 'Rendah';
  title: string;
  detail: string;
}

export interface Block {
  id: number;
  code: string;
  crop: CropType;
  area_m2: number;
  planted_on: string;
  organic_status: OrganicStatus;
  conversion_started_on: string | null;
  conversion_month: number | null;
  age_days: number;
  map_x: number | null;
  map_y: number | null;
  map_w: number | null;
  map_h: number | null;
  soil_moisture: number;
  soil_temp: number;
  air_temp: number;
  air_humidity: number;
  ph: number;
  ec: number;
  n: number;
  p: number;
  k: number;
  leaf_wetness_h: number;
  rain_7d: number;
  reading_at: string;
  soil_status: SoilStatus;
  soil_conf: number;
  pest_risk: PestRisk;
  pest_conf: number;
  pest_kind: string;
  pest_threat: string;
  predicted_yield_kg: number;
  harvest_in_days: number;
  is_anomaly: boolean;
  anomaly_kind: '' | 'sensor' | 'kondisi';
  anomaly_note: string;
  analyzed_at: string;
  recommendations: {
    fertilizer: RecItem[];
    irrigation: RecItem[];
    pest: RecItem[];
  };
}

export interface BlockPayload {
  code: string;
  crop: CropType;
  area_m2: number;
  planted_on: string;
  organic_status: OrganicStatus;
  conversion_started_on?: string | null;
  map_x?: number | null;
  map_y?: number | null;
  map_w?: number | null;
  map_h?: number | null;
}

export interface SensorReading {
  id: number;
  block_id: number;
  recorded_at: string;
  soil_moisture: number;
  soil_temp: number;
  air_temp: number;
  air_humidity: number;
  ph: number;
  ec: number;
  n: number;
  p: number;
  k: number;
  leaf_wetness_h: number;
  rain_7d: number;
}

export interface ReadingPayload {
  recorded_at?: string;
  soil_moisture: number;
  soil_temp: number;
  air_temp: number;
  air_humidity: number;
  ph: number;
  ec: number;
  n: number;
  p: number;
  k: number;
  leaf_wetness_h: number;
  rain_7d: number;
}

export interface CompostTask {
  priority: 'Tinggi' | 'Sedang' | 'Rendah';
  title: string;
  reason: string;
}

export interface CompostPile {
  id: number;
  code: string;
  materials: string;
  started_on: string;
  volume_m3: number;
  last_turned_on: string;
  core_temp: number;
  moisture: number;
  cn_ratio: number;
  age_days: number;
  days_since_turn: number;
  stage: string;
  tasks: CompostTask[];
}

export interface CompostReading {
  id: number;
  pile_id: number;
  recorded_on: string;
  core_temp: number;
  moisture: number;
  turned: boolean;
}

export interface TaskItem {
  priority: 'Tinggi' | 'Sedang' | 'Rendah';
  target: string;
  block_code: string;
  title: string;
  reason: string;
  kind: 'sensor' | 'soil' | 'pest' | 'irrigation' | 'compost';
}

export interface OverviewSummary {
  total_blocks: number;
  need_action_count: number;
  highest_pest_block: string;
  highest_pest_risk: PestRisk;
  ready_compost_code: string;
  ready_compost_volume_m3: number;
  harvest_14d_kg: number;
  last_reading_at: string;
}

export interface OverviewData {
  farm: FarmInfo;
  summary: OverviewSummary;
  blocks: Block[];
  piles: CompostPile[];
  tasks: TaskItem[];
  cache_status: 'HIT' | 'MISS';
}

export interface ActivityLog {
  id: number;
  date: string;
  block_id: number | null;
  block_code: string | null;
  block_crop: string | null;
  activity_type: ActivityType;
  input_name: string;
  quantity: number;
  unit: string;
  notes: string;
  compliance: ComplianceStatus;
  compliance_reason: string;
}

export interface LogPayload {
  date: string;
  block_id: number | null;
  activity_type: ActivityType;
  input_name: string;
  quantity: number;
  unit: string;
  notes: string;
}

export interface SustainabilityRow {
  indikator: string;
  nilai: number;
  satuan: string;
  dasar: string;
}

export interface ReportData {
  farm: FarmInfo;
  month: string;
  available_months: string[];
  generated_at: string;
  summary: OverviewSummary;
  harvest_by_crop: { crop: string; kg: number }[];
  total_harvest_kg: number;
  compliance_counts: Record<ComplianceStatus, number>;
  flagged_logs: ActivityLog[];
  blocks: Block[];
  open_tasks: TaskItem[];
  sustainability: SustainabilityRow[];
  efficiency_summary: {
    total_model_size_kb: number;
    avg_latency_ms: number;
    avg_energy_mwh: number;
    avg_co2_mg: number;
    gzip_reduction_pct: number;
    cache_hit_rate_pct: number;
  };
  verification_note: string;
}

export interface EfficiencyData {
  models: {
    key: string;
    name: string;
    algorithm: string;
    size_kb: number;
    train_time_ms: number;
    metric_label: string;
  }[];
  total_model_size_kb: number;
  total_train_time_ms: number;
  dataset_samples: number;
  compression: string;
  inference: {
    total_inferences: number;
    avg_latency_ms: number;
    avg_energy_mwh: number;
    avg_co2_mg: number;
    total_energy_mwh: number;
    total_co2_mg: number;
    cpu_watts: number;
    grid_co2_kg_per_kwh: number;
    assumption_note: string;
  };
  transfer: {
    endpoint: string;
    raw_bytes: number;
    gzip_bytes: number;
    reduction_pct: number;
  };
  cache: {
    total_requests: number;
    cache_hits: number;
    hit_rate_pct: number;
  };
  comparison_illustrative: {
    label: string;
    device: string;
    latency_ms: number;
    model_size: string;
    energy_mwh: number;
    co2_mg: number;
    note: string;
  }[];
  design_decisions: string[];
}

export interface AiPredictPayload {
  location_name: string;
  crop: CropType;
  area_m2: number;
  soil_moisture: number;
  soil_temp: number;
  air_temp: number;
  air_humidity: number;
  ph: number;
  ec: number;
  n: number;
  p: number;
  k: number;
  leaf_wetness_h: number;
  rain_7d: number;
}

export interface AiPredictResult {
  location_name: string;
  crop: CropType;
  area_m2: number;
  soil_status: SoilStatus;
  soil_conf: number;
  soil_probs: Record<SoilStatus, number>;
  pest_risk: PestRisk;
  pest_conf: number;
  pest_probs: Record<PestRisk, number>;
  pest_threat: string;
  predicted_yield_kg: number;
  is_anomaly: boolean;
  anomaly_kind: '' | 'sensor' | 'kondisi';
  anomaly_note: string;
  latency_ms: number;
  energy_mwh: number;
  co2_mg: number;
  summary_text: string;
  factors: string[];
  recommendations: {
    fertilizer: RecItem[];
    irrigation: RecItem[];
    pest: RecItem[];
  };
}
