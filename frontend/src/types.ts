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

export interface PredictResponse {
  top_crops: CropPrediction[];
  low_confidence: boolean;
  out_of_range: string[];
}
