// Types shared by server and client (type-only: erased at build time).

export interface Cached<T> {
  data: T;
  fetchedAt: string;
  stale: boolean;
  cached?: boolean;
  error?: string;
}

export interface QuakeFeature {
  id: string;
  type: 'Feature';
  properties: { mag: number | null; place: string | null; time: number; url: string; title?: string; sig?: number };
  geometry: { type: 'Point'; coordinates: [number, number, number] };
}
export interface QuakeCollection { type: 'FeatureCollection'; features: QuakeFeature[]; metadata?: { generated: number; count: number } }

export interface Apod {
  title: string;
  explanation: string;
  url: string;
  hdurl?: string;
  media_type: 'image' | 'video';
  date: string;
  copyright?: string;
  thumbnail_url?: string;
}

export interface NeoObject { name: string; hazardous: boolean; diameter_m: number; miss_ld: number; speed_kms: number; date: string; url?: string }

export interface EonetEvent {
  id: string;
  title: string;
  link?: string;
  categories: { id: string; title: string }[];
  geometry: { type: string; coordinates: unknown; date: string }[];
}
export interface EonetResponse { events: EonetEvent[] }

export interface CountrySuggestion { name: string; code: string; region?: string }

export interface CountryInfo {
  name: string;
  officialName?: string;
  code: string;
  capital?: string;
  region?: string;
  population?: number;
  area?: number;
  languages: string[];
  currencies: string[];
  flagPng?: string;
  lat: number;
  lon: number;
  /** [west, south, east, north] */
  bbox: [number, number, number, number];
  /** GeoJSON Polygon/MultiPolygon of the border when available */
  geometry?: { type: string; coordinates: unknown };
}

export interface WeatherNow {
  place: string;
  country?: string;
  lat: number;
  lon: number;
  temperatureC: number;
  feelsLikeC: number;
  humidity: number;
  windKmh: number;
  gustKmh: number;
  precipMm: number;
  condition: string;
  daily: { date: string; maxC: number; minC: number; precipMm: number }[];
}

export interface JenusRequest {
  question: string;
  history?: { role: 'user' | 'model'; text: string }[];
  focus?: { country?: string; lat?: number; lon?: number };
}
export interface JenusResponse { answer: string; sources: string[]; at: string }

export interface StatusResponse {
  ok: boolean;
  time: string;
  providers: { usgs: boolean; nasa: 'key' | 'demo-key'; jenus: boolean };
}
