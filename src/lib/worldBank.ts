import type { Country, Indicator, IndicatorPoint } from '../types';

const API_BASE = 'https://api.worldbank.org/v2';

type WbPage<T> = [Record<string, number | string>, T[]];

async function fetchWorldBank<T>(path: string): Promise<T[]> {
  const response = await fetch(`${API_BASE}${path}${path.includes('?') ? '&' : '?'}format=json`);
  if (!response.ok) {
    throw new Error(`World Bank request failed with ${response.status}`);
  }

  const payload = (await response.json()) as WbPage<T>;
  return Array.isArray(payload?.[1]) ? payload[1] : [];
}

export async function searchIndicators(query: string): Promise<Indicator[]> {
  const clean = query.trim();
  const endpoint = clean
    ? `/indicator?per_page=40&page=1&source=2&mrv=1&search=${encodeURIComponent(clean)}`
    : '/indicator?per_page=24&page=1&source=2';

  return fetchWorldBank<Indicator>(endpoint);
}

export async function fetchCountries(): Promise<Country[]> {
  const countries = await fetchWorldBank<Country>('/country?per_page=400');
  return countries.filter((country) => country.region?.id !== 'NA');
}

export async function fetchIndicatorSeries(
  indicatorId: string,
  countries: string[],
  startYear: number,
  endYear: number,
): Promise<IndicatorPoint[]> {
  const joinedCountries = countries.join(';');
  const range = `${startYear}:${endYear}`;
  const points = await fetchWorldBank<IndicatorPoint>(
    `/country/${joinedCountries}/indicator/${indicatorId}?per_page=500&date=${range}`,
  );

  return points
    .filter((point) => point.value !== null)
    .sort((left, right) => Number(left.date) - Number(right.date));
}
