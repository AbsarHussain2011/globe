import { cached } from '../lib/cache.js';
import { getJson } from '../lib/http.js';
import { HttpError } from '../lib/respond.js';
import type { WeatherNow } from '../../shared/types.js';

const WMO: Record<number, string> = {
  0: 'Clear sky', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Rime fog',
  51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 56: 'Freezing drizzle', 57: 'Freezing drizzle',
  61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain',
  71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains', 80: 'Rain showers', 81: 'Rain showers',
  82: 'Violent showers', 85: 'Snow showers', 86: 'Heavy snow showers', 95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Severe thunderstorm with hail',
};

interface GeoHit { name: string; latitude: number; longitude: number; country?: string }

export async function geocodePlace(name: string, countryCode?: string): Promise<GeoHit> {
  const cc = countryCode ? `&countryCode=${encodeURIComponent(countryCode)}` : '';
  const r = await getJson<{ results?: GeoHit[] }>(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=en${cc}`,
  );
  const hit = r.results?.[0];
  if (!hit) throw new HttpError(404, `Place not found: ${name}`);
  return hit;
}

interface RawForecast {
  current: {
    temperature_2m: number; apparent_temperature: number; relative_humidity_2m: number;
    wind_speed_10m: number; wind_gusts_10m: number; precipitation: number; weather_code: number;
  };
  daily: { time: string[]; temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_sum: number[] };
}

export const getWeather = (lat: number, lon: number, label: string, country?: string) =>
  cached(`wx:${lat.toFixed(2)},${lon.toFixed(2)}`, 10 * 60_000, async (): Promise<WeatherNow> => {
    const f = await getJson<RawForecast>(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
        '&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m' +
        '&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto&forecast_days=3',
    );
    const c = f.current;
    return {
      place: label, country, lat, lon,
      temperatureC: c.temperature_2m, feelsLikeC: c.apparent_temperature, humidity: c.relative_humidity_2m,
      windKmh: c.wind_speed_10m, gustKmh: c.wind_gusts_10m, precipMm: c.precipitation,
      condition: WMO[c.weather_code] ?? `Code ${c.weather_code}`,
      daily: f.daily.time.map((date, i) => ({
        date, maxC: f.daily.temperature_2m_max[i], minC: f.daily.temperature_2m_min[i], precipMm: f.daily.precipitation_sum[i],
      })),
    };
  });

export async function getWeatherForPlace(place: string, countryCode?: string) {
  const g = await geocodePlace(place, countryCode);
  return getWeather(g.latitude, g.longitude, g.name, g.country);
}
