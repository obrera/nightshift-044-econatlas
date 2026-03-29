import type { WatchlistItem } from '../types';

const STORAGE_KEY = 'econ-atlas-watchlist';

export function loadWatchlist(): WatchlistItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as WatchlistItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveWatchlist(items: WatchlistItem[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export function exportWatchlist(items: WatchlistItem[]) {
  const blob = new Blob([JSON.stringify(items, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'econatlas-watchlist.json';
  anchor.click();
  URL.revokeObjectURL(url);
}

export async function importWatchlist(file: File): Promise<WatchlistItem[]> {
  const text = await file.text();
  const parsed = JSON.parse(text) as WatchlistItem[];
  if (!Array.isArray(parsed)) {
    throw new Error('Invalid watchlist file');
  }
  return parsed;
}
