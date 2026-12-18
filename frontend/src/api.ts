import type {
  CsvPredictResponse,
  FeatureKey,
  MetaResponse,
  PredictResponse,
  SamplesResponse,
} from "./types";

export const API_BASE =
  import.meta.env.VITE_API_URL ?? import.meta.env.VITE_API_BASE_URL ?? "";

export class ApiUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApiUnavailableError";
  }
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    if (res.status >= 500 || res.status === 404) {
      throw new ApiUnavailableError(
        "The prediction server is waking up or temporarily unavailable."
      );
    }
    const text = await res.text().catch(() => "");
    let detail = `Request failed (${res.status})`;
    try {
      const parsed = JSON.parse(text);
      if (parsed?.detail) detail = String(parsed.detail);
    } catch {
      if (text) detail = text;
    }
    throw new Error(detail);
  }
  return (await res.json()) as T;
}

export async function fetchMeta(signal?: AbortSignal): Promise<MetaResponse> {
  try {
    const res = await fetch(`${API_BASE}/api/meta`, { signal });
    return await handleResponse<MetaResponse>(res);
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    if (err instanceof ApiUnavailableError) throw err;
    throw new ApiUnavailableError(
      "Could not reach the prediction server. It may be waking up."
    );
  }
}

export async function fetchSamples(signal?: AbortSignal): Promise<SamplesResponse> {
  try {
    const res = await fetch(`${API_BASE}/api/samples`, { signal });
    return await handleResponse<SamplesResponse>(res);
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    if (err instanceof ApiUnavailableError) throw err;
    throw new ApiUnavailableError(
      "Could not reach the prediction server. It may be waking up."
    );
  }
}

export async function predictCrop(
  values: Record<FeatureKey, number>,
  signal?: AbortSignal
): Promise<PredictResponse> {
  try {
    const res = await fetch(`${API_BASE}/api/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
      signal,
    });
    return await handleResponse<PredictResponse>(res);
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    if (err instanceof ApiUnavailableError) throw err;
    throw new ApiUnavailableError(
      "Could not reach the prediction server. It may be waking up."
    );
  }
}

export async function predictCsv(file: File): Promise<CsvPredictResponse> {
  const formData = new FormData();
  formData.append("file", file);
  try {
    const res = await fetch(`${API_BASE}/api/predict-csv`, {
      method: "POST",
      body: formData,
    });
    return await handleResponse<CsvPredictResponse>(res);
  } catch (err) {
    if (err instanceof ApiUnavailableError) throw err;
    throw new ApiUnavailableError(
      "Could not reach the prediction server. It may be waking up."
    );
  }
}

export function formatCropName(name: string): string {
  return name
    .split(" ")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ");
}
