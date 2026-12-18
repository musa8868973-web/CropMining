export type FeatureKey =
  | "N"
  | "P"
  | "K"
  | "temperature"
  | "humidity"
  | "ph"
  | "rainfall";

export interface FeatureMeta {
  label: string;
  min: number;
  max: number;
  raw_min: number;
  raw_max: number;
  median: number;
  step: number;
}

export interface MetaResponse {
  features: Record<FeatureKey, FeatureMeta>;
  feature_order: FeatureKey[];
  crops: string[];
  profiles: Record<string, Record<FeatureKey, number>>;
}

export interface CropPrediction {
  crop: string;
  probability: number;
}

export interface ModelVote {
  model: string;
  top1: string;
  top3: CropPrediction[];
  agrees_with_final: boolean;
}

export interface PredictResponse {
  top_crops: CropPrediction[];
  low_confidence: boolean;
  out_of_range: string[];
  model_predictions: ModelVote[];
}

export interface TestSample {
  id: number;
  true_crop: string;
  N: number;
  P: number;
  K: number;
  temperature: number;
  humidity: number;
  ph: number;
  rainfall: number;
}

export interface SamplesResponse {
  samples: TestSample[];
  count: number;
}

export interface CsvPredictionRow {
  row: number;
  inputs: Record<FeatureKey, number>;
  top_crop: string;
  probability: number;
  top3: CropPrediction[];
  low_confidence: boolean;
  out_of_range: string[];
}

export interface CsvPredictResponse {
  count: number;
  results: CsvPredictionRow[];
}
