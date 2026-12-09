const LIST_KEY = "kanji-type-study-list-v1";
const BEST_KEY = "kanji-type-best-score-v1";
const SCORES_KEY = "kanji-type-scores-v1";
const NAME_KEY = "kanji-type-name-v1";
const MUTED_KEY = "kanji-type-muted-v1";
const KEYBOARD_KEY = "kanji-type-osk-v1";
const GAME_SETTINGS_KEY = "kanji-type-settings-v1";
const LOCALE_KEY = "kanji-type-locale-v1";
const AUDIO_PREFS_KEY = "kanji-type-audio-prefs-v1";

export const DEFAULT_MUSIC_VOLUME = 0.4;
export const DEFAULT_SFX_VOLUME = 1.0;
export const DEFAULT_TRACK_ID = "After_the_Last_Coin";

export interface AudioPrefs {
  /** Music volume from 0 to 1 (default 0.4 = 40%). */
  musicVolume: number;
  /** SFX volume from 0 to 1 (default 1.0 = 100%). */
  sfxVolume: number;
  /** Whether the user explicitly paused the music player. */
  musicPaused: boolean;
  /** Currently selected track ID. */
  currentTrackId: string;
  /** Enabled track IDs in rotation (null = all tracks enabled). */
  enabledTrackIds: string[] | null;
}

export interface GameSettings {
  /** Multiplier for initial falling speed (e.g. 0.4 to 2.5, default 1.0). */
  initialSpeed: number;
  /** Speed increase per level as a fraction (e.g. 0 to 0.3, default 0.08 = +8%/level). */
  acceleration: number;
}

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  initialSpeed: 1.0,
  acceleration: 0.08
};

export const INITIAL_SPEED_RANGE = { min: 0.4, max: 2.5, step: 0.1 } as const;
export const ACCELERATION_RANGE = { min: 0, max: 0.3, step: 0.01 } as const;

const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
const COOKIE_VALUE_LIMIT = 3600;

export const MAX_SCORES = 10;

export interface ScoreEntry {
  id: string;
  name: string;
  score: number;
  kills: number;
  combo: number;
  level: number;
  accuracy: number;
  seconds: number;
  date: number;
}

function readCookie(key: string): string | null {
  try {
    if (typeof document === "undefined" || !document.cookie) return null;
    const prefix = `${encodeURIComponent(key)}=`;
    for (const part of document.cookie.split(";")) {
      const trimmed = part.trim();
      if (trimmed.startsWith(prefix)) {
        return decodeURIComponent(trimmed.slice(prefix.length));
      }
    }
    return null;
  } catch {
    return null;
  }
}

function saveCookie(key: string, value: string): void {
  try {
    if (typeof document === "undefined") return;
    const encoded = encodeURIComponent(value);
    if (encoded.length > COOKIE_VALUE_LIMIT) return;
    const secure = typeof location !== "undefined" && location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${encodeURIComponent(key)}=${encoded}; max-age=${COOKIE_MAX_AGE}; path=/; SameSite=Lax${secure}`;
  } catch {
    /* cookies may be blocked – localStorage / in-memory keeps working */
  }
}

function readLocal(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function saveLocal(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage may be blocked – the game keeps working */
  }
}

export function readText(key: string, fallback = ""): string {
  const value = readLocal(key);
  return value === null ? fallback : value;
}

export function saveText(key: string, value: string): void {
  saveLocal(key, value);
}

function readPersistent(key: string, fallback = ""): string {
  const local = readLocal(key);
  if (local !== null) return local;
  const cookie = readCookie(key);
  if (cookie !== null) {
    saveLocal(key, cookie);
    return cookie;
  }
  return fallback;
}

function savePersistent(key: string, value: string): void {
  saveLocal(key, value);
  saveCookie(key, value);
}

function saveScoresCookie(scores: ScoreEntry[]): void {
  for (let count = scores.length; count > 0; count -= 1) {
    const serialized = JSON.stringify(scores.slice(0, count));
    if (encodeURIComponent(serialized).length <= COOKIE_VALUE_LIMIT) {
      saveCookie(SCORES_KEY, serialized);
      return;
    }
  }
}

export const loadDeckText = (): string | null => {
  const value = readText(LIST_KEY, "\u0000");
  return value === "\u0000" ? null : value;
};
export const saveDeckText = (value: string) => saveText(LIST_KEY, value);

export const loadName = () => readPersistent(NAME_KEY, "JOGADOR");
export const saveName = (value: string) => savePersistent(NAME_KEY, value);

export const loadMuted = () => readText(MUTED_KEY, "0") === "1";
export const saveMuted = (value: boolean) => saveText(MUTED_KEY, value ? "1" : "0");

export const loadKeyboardPref = (): boolean | null => {
  const value = readText(KEYBOARD_KEY, "");
  return value === "" ? null : value === "1";
};
export const saveKeyboardPref = (value: boolean) => saveText(KEYBOARD_KEY, value ? "1" : "0");

export const loadLocale = (): string | null => {
  const value = readText(LOCALE_KEY, "");
  return value ? value : null;
};
export const saveLocale = (value: string) => saveText(LOCALE_KEY, value);

function clampSetting(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function loadGameSettings(): GameSettings {
  try {
    const raw = readText(GAME_SETTINGS_KEY, "");
    if (!raw) return { ...DEFAULT_GAME_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      initialSpeed: Math.round(clampSetting(parsed?.initialSpeed, INITIAL_SPEED_RANGE.min, INITIAL_SPEED_RANGE.max, DEFAULT_GAME_SETTINGS.initialSpeed) * 10) / 10,
      acceleration: Math.round(clampSetting(parsed?.acceleration, ACCELERATION_RANGE.min, ACCELERATION_RANGE.max, DEFAULT_GAME_SETTINGS.acceleration) * 100) / 100
    };
  } catch {
    return { ...DEFAULT_GAME_SETTINGS };
  }
}

export function saveGameSettings(settings: GameSettings): void {
  saveText(GAME_SETTINGS_KEY, JSON.stringify(settings));
}

export function loadAudioPrefs(): AudioPrefs {
  const legacyMuted = loadMuted();
  const fallback: AudioPrefs = {
    musicVolume: DEFAULT_MUSIC_VOLUME,
    sfxVolume: legacyMuted ? 0 : DEFAULT_SFX_VOLUME,
    musicPaused: false,
    currentTrackId: DEFAULT_TRACK_ID,
    enabledTrackIds: null
  };
  try {
    const raw = readText(AUDIO_PREFS_KEY, "");
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const enabled = Array.isArray(parsed?.enabledTrackIds)
      ? parsed.enabledTrackIds.filter((id: unknown): id is string => typeof id === "string")
      : null;
    return {
      musicVolume: Math.round(clampSetting(parsed?.musicVolume, 0, 1, DEFAULT_MUSIC_VOLUME) * 100) / 100,
      sfxVolume: Math.round(clampSetting(parsed?.sfxVolume, 0, 1, fallback.sfxVolume) * 100) / 100,
      musicPaused: Boolean(parsed?.musicPaused),
      currentTrackId:
        typeof parsed?.currentTrackId === "string" && parsed.currentTrackId.trim()
          ? parsed.currentTrackId.trim()
          : DEFAULT_TRACK_ID,
      enabledTrackIds: enabled
    };
  } catch {
    return fallback;
  }
}

export function saveAudioPrefs(prefs: AudioPrefs): void {
  saveText(AUDIO_PREFS_KEY, JSON.stringify(prefs));
}

export function loadScores(): ScoreEntry[] {
  try {
    const parsed = JSON.parse(readPersistent(SCORES_KEY, "[]"));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.score === "number")
      .map((item) => ({
        id: String(item.id ?? Math.random()),
        name: String(item.name ?? "JOGADOR").slice(0, 12),
        score: item.score,
        kills: Number(item.kills) || 0,
        combo: Number(item.combo) || 0,
        level: Number(item.level) || 1,
        accuracy: Number(item.accuracy) || 0,
        seconds: Number(item.seconds) || 0,
        date: Number(item.date) || Date.now()
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_SCORES);
  } catch {
    return [];
  }
}

export function loadBest(): number {
  const stored = Number(readPersistent(BEST_KEY, "0"));
  const top = loadScores()[0]?.score ?? 0;
  return Math.max(Number.isFinite(stored) ? stored : 0, top);
}

export function saveBest(value: number): void {
  savePersistent(BEST_KEY, String(value));
}

/** Inserts a run in the local table. Returns the new table and the 1-based rank (0 = did not place). */
export function addScore(entry: ScoreEntry): { scores: ScoreEntry[]; rank: number } {
  const merged = [...loadScores(), entry].sort((a, b) => b.score - a.score || a.date - b.date);
  const scores = merged.slice(0, MAX_SCORES);
  const rank = scores.findIndex((item) => item.id === entry.id) + 1;
  saveLocal(SCORES_KEY, JSON.stringify(scores));
  saveScoresCookie(scores);
  if (scores[0]) saveBest(Math.max(scores[0].score, loadBest()));
  return { scores, rank };
}
