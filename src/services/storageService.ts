import { createSeedState } from '../data/seedData';
import type { PlatformState } from '../types/platform';

const STORAGE_KEY = 'nourishloop_platform_state_v1';

/**
 * Clean persistence adapter so a future FastAPI backend can swap out
 * loadState / saveState without rebuilding any UI components.
 * Note: Never stores real passwords, government IDs, or bank credentials.
 */
export function loadPlatformState(): PlatformState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as PlatformState;
    if (!parsed || !Array.isArray(parsed.users) || !Array.isArray(parsed.donations)) {
      return createSeedState();
    }
    return parsed;
  } catch {
    return createSeedState();
  }
}

export function savePlatformState(state: PlatformState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in demo mode
  }
}

export function resetPlatformState(): PlatformState {
  const seed = createSeedState();
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  savePlatformState(seed);
  return seed;
}
