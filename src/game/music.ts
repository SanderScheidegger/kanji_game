import { sfx } from "./audio";
import {
  DEFAULT_TRACK_ID,
  loadAudioPrefs,
  saveAudioPrefs,
  saveMuted,
  type AudioPrefs
} from "./storage";

export interface Track {
  id: string;
  title: string;
  url: string;
}

export interface MusicSnapshot {
  tracks: Track[];
  currentTrack: Track | null;
  playing: boolean;
  pausedByUser: boolean;
  musicVolume: number;
  sfxVolume: number;
  enabledIds: string[];
}

const songModules = import.meta.glob<string>("../songs/*.{mp3,ogg,wav,m4a,webm}", {
  eager: true,
  query: "?url",
  import: "default"
});

function formatTrackTitle(id: string): string {
  return id.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
}

const ALL_TRACKS: Track[] = Object.entries(songModules)
  .map(([filePath, url]) => {
    const id = filePath.replace(/^.*\/([^/]+)\.[^.]+$/, "$1");
    return {
      id,
      title: formatTrackTitle(id),
      url
    };
  })
  .sort((a, b) => {
    if (a.id === DEFAULT_TRACK_ID) return -1;
    if (b.id === DEFAULT_TRACK_ID) return 1;
    return a.title.localeCompare(b.title);
  });

type Listener = (snapshot: MusicSnapshot) => void;

class MusicController {
  private audio: HTMLAudioElement | null = null;
  private listeners = new Set<Listener>();
  private tracks: Track[] = ALL_TRACKS;
  private currentId: string = DEFAULT_TRACK_ID;
  private loadedTrackId = "";
  private enabledSet = new Set<string>();
  private musicVolume = 0.4;
  private sfxVolume = 1.0;
  private lastNonZeroMusic = 0.4;
  private lastNonZeroSfx = 1.0;
  private pausedByUser = false;
  private isPlaying = false;
  private waitingForGesture = false;
  private initialized = false;

  init(): void {
    if (this.initialized || typeof window === "undefined") return;
    this.initialized = true;

    const prefs = loadAudioPrefs();
    this.musicVolume = prefs.musicVolume;
    this.sfxVolume = prefs.sfxVolume;
    if (this.musicVolume > 0) this.lastNonZeroMusic = this.musicVolume;
    if (this.sfxVolume > 0) this.lastNonZeroSfx = this.sfxVolume;
    this.pausedByUser = prefs.musicPaused;

    const validIds = new Set(this.tracks.map((t) => t.id));
    if (prefs.enabledTrackIds === null) {
      for (const t of this.tracks) this.enabledSet.add(t.id);
    } else {
      for (const id of prefs.enabledTrackIds) {
        if (validIds.has(id)) this.enabledSet.add(id);
      }
    }

    if (validIds.has(prefs.currentTrackId)) {
      this.currentId = prefs.currentTrackId;
    } else if (validIds.has(DEFAULT_TRACK_ID)) {
      this.currentId = DEFAULT_TRACK_ID;
    } else if (this.tracks[0]) {
      this.currentId = this.tracks[0].id;
    }

    // If stored currentTrack isn't in enabledSet, pick the first enabled track (preferring default)
    if (this.enabledSet.size > 0 && !this.enabledSet.has(this.currentId)) {
      this.currentId = this.enabledSet.has(DEFAULT_TRACK_ID)
        ? DEFAULT_TRACK_ID
        : (this.tracks.find((t) => this.enabledSet.has(t.id))?.id ?? this.currentId);
    }

    // Apply SFX volume immediately
    sfx.setMuted(this.sfxVolume <= 0);
    sfx.setVolume(this.sfxVolume);

    const audio = new Audio();
    audio.preload = "auto";
    audio.volume = this.musicVolume;
    this.audio = audio;

    audio.addEventListener("play", () => {
      this.isPlaying = true;
      this.emit();
    });
    audio.addEventListener("pause", () => {
      this.isPlaying = false;
      this.emit();
    });
    audio.addEventListener("ended", this.handleEnded);

    document.addEventListener("visibilitychange", this.handleVisibility);

    const track = this.getCurrentTrack();
    if (track) {
      audio.src = track.url;
      this.loadedTrackId = track.id;
      if (!this.pausedByUser && this.enabledSet.size > 0 && !document.hidden) {
        this.tryPlay();
      }
    }

    this.emit();
  }

  private getCurrentTrack(): Track | null {
    return this.tracks.find((t) => t.id === this.currentId) ?? this.tracks[0] ?? null;
  }

  private getEnabledTracks(): Track[] {
    return this.tracks.filter((t) => this.enabledSet.has(t.id));
  }

  private tryPlay(): void {
    const audio = this.audio;
    if (!audio || this.pausedByUser || this.enabledSet.size === 0 || document.hidden) return;
    const promise = audio.play();
    if (promise !== undefined) {
      promise
        .then(() => {
          this.removeGestureListeners();
        })
        .catch(() => {
          // Browser blocked unmuted autoplay before first interaction; start on very first user gesture
          this.attachGestureListeners();
        });
    }
  }

  private onFirstGesture = () => {
    this.removeGestureListeners();
    if (!this.pausedByUser && this.enabledSet.size > 0 && !document.hidden) {
      this.tryPlay();
    }
  };

  private attachGestureListeners(): void {
    if (this.waitingForGesture || typeof window === "undefined") return;
    this.waitingForGesture = true;
    window.addEventListener("pointerdown", this.onFirstGesture, { capture: true });
    window.addEventListener("keydown", this.onFirstGesture, { capture: true });
    window.addEventListener("touchstart", this.onFirstGesture, { capture: true });
  }

  private removeGestureListeners(): void {
    if (!this.waitingForGesture || typeof window === "undefined") return;
    this.waitingForGesture = false;
    window.removeEventListener("pointerdown", this.onFirstGesture, { capture: true });
    window.removeEventListener("keydown", this.onFirstGesture, { capture: true });
    window.removeEventListener("touchstart", this.onFirstGesture, { capture: true });
  }

  private handleVisibility = () => {
    if (!this.audio) return;
    if (document.hidden) {
      // Stop music whenever user leaves the browser tab
      this.audio.pause();
    } else if (!this.pausedByUser && this.enabledSet.size > 0) {
      // Resume when returning to the tab if user hadn't paused it
      this.tryPlay();
    }
  };

  private handleEnded = () => {
    const enabled = this.getEnabledTracks();
    if (!enabled.length || !this.audio) return;
    if (enabled.length === 1) {
      this.audio.currentTime = 0;
      this.tryPlay();
      return;
    }
    const idx = enabled.findIndex((t) => t.id === this.currentId);
    const next = enabled[(idx + 1) % enabled.length];
    this.loadAndPlay(next, !this.pausedByUser);
  };

  private loadAndPlay(track: Track, autoPlay: boolean): void {
    this.currentId = track.id;
    if (this.audio) {
      if (this.loadedTrackId !== track.id) {
        this.audio.src = track.url;
        this.loadedTrackId = track.id;
      }
      this.audio.currentTime = 0;
      if (autoPlay) this.tryPlay();
    }
    this.persist();
    this.emit();
  }

  togglePlay(): void {
    this.init();
    if (!this.audio || !this.tracks.length) return;
    if (this.isPlaying || !this.pausedByUser) {
      // If currently playing (or waiting for gesture while unpaused), pause if playing, otherwise force play
      if (this.isPlaying) {
        this.pausedByUser = true;
        this.removeGestureListeners();
        this.audio.pause();
        this.persist();
        this.emit();
        return;
      }
    }
    // Ensure at least current track is enabled if user presses Play with 0 tracks checked
    if (this.enabledSet.size === 0) {
      const current = this.getCurrentTrack();
      if (current) this.enabledSet.add(current.id);
    }
    this.pausedByUser = false;
    this.persist();
    this.tryPlay();
    this.emit();
  }

  next(): void {
    this.init();
    const pool = this.getEnabledTracks();
    const list = pool.length > 0 ? pool : this.tracks;
    if (!list.length) return;
    const idx = list.findIndex((t) => t.id === this.currentId);
    const nextTrack = list[(idx + 1) % list.length];
    this.enabledSet.add(nextTrack.id);
    this.pausedByUser = false;
    this.loadAndPlay(nextTrack, true);
  }

  prev(): void {
    this.init();
    const pool = this.getEnabledTracks();
    const list = pool.length > 0 ? pool : this.tracks;
    if (!list.length) return;
    if (this.audio && this.audio.currentTime > 3) {
      this.audio.currentTime = 0;
      if (this.pausedByUser) {
        this.pausedByUser = false;
        this.persist();
      }
      this.tryPlay();
      this.emit();
      return;
    }
    const idx = list.findIndex((t) => t.id === this.currentId);
    const prevTrack = list[(idx - 1 + list.length) % list.length];
    this.enabledSet.add(prevTrack.id);
    this.pausedByUser = false;
    this.loadAndPlay(prevTrack, true);
  }

  selectTrack(id: string): void {
    this.init();
    const track = this.tracks.find((t) => t.id === id);
    if (!track) return;
    this.enabledSet.add(track.id);
    this.pausedByUser = false;
    this.loadAndPlay(track, true);
  }

  toggleTrackEnabled(id: string): void {
    this.init();
    if (!this.tracks.some((t) => t.id === id)) return;
    if (this.enabledSet.has(id)) {
      this.enabledSet.delete(id);
      if (id === this.currentId) {
        const remaining = this.getEnabledTracks();
        if (remaining.length > 0) {
          this.loadAndPlay(remaining[0], !this.pausedByUser);
          return;
        }
        this.audio?.pause();
      }
    } else {
      this.enabledSet.add(id);
      if (this.enabledSet.size === 1 && !this.pausedByUser) {
        const track = this.tracks.find((t) => t.id === id);
        if (track) {
          this.loadAndPlay(track, true);
          return;
        }
      }
    }
    this.persist();
    this.emit();
  }

  selectAllTracks(): void {
    this.init();
    for (const t of this.tracks) this.enabledSet.add(t.id);
    if (!this.pausedByUser && !this.isPlaying) {
      this.tryPlay();
    }
    this.persist();
    this.emit();
  }

  setMusicVolume(value: number): void {
    this.init();
    const clamped = Math.round(Math.min(1, Math.max(0, value)) * 100) / 100;
    this.musicVolume = clamped;
    if (clamped > 0) this.lastNonZeroMusic = clamped;
    if (this.audio) this.audio.volume = clamped;
    if (clamped > 0 && !this.pausedByUser && !this.isPlaying && this.enabledSet.size > 0) {
      this.tryPlay();
    }
    this.persist();
    this.emit();
  }

  toggleMusicMute(): void {
    if (this.musicVolume > 0) {
      this.setMusicVolume(0);
    } else {
      this.setMusicVolume(this.lastNonZeroMusic > 0 ? this.lastNonZeroMusic : 0.4);
    }
  }

  setSfxVolume(value: number): void {
    this.init();
    const clamped = Math.round(Math.min(1, Math.max(0, value)) * 100) / 100;
    this.sfxVolume = clamped;
    if (clamped > 0) this.lastNonZeroSfx = clamped;
    const isMuted = clamped <= 0;
    sfx.setMuted(isMuted);
    sfx.setVolume(clamped);
    saveMuted(isMuted);
    this.persist();
    this.emit();
  }

  toggleSfxMute(): void {
    if (this.sfxVolume > 0) {
      this.setSfxVolume(0);
    } else {
      this.setSfxVolume(this.lastNonZeroSfx > 0 ? this.lastNonZeroSfx : 1.0);
      sfx.key();
    }
  }

  getSnapshot(): MusicSnapshot {
    return {
      tracks: this.tracks,
      currentTrack: this.getCurrentTrack(),
      playing: this.isPlaying,
      pausedByUser: this.pausedByUser,
      musicVolume: this.musicVolume,
      sfxVolume: this.sfxVolume,
      enabledIds: [...this.enabledSet]
    };
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private persist(): void {
    const allEnabled = this.enabledSet.size === this.tracks.length;
    const prefs: AudioPrefs = {
      musicVolume: this.musicVolume,
      sfxVolume: this.sfxVolume,
      musicPaused: this.pausedByUser,
      currentTrackId: this.currentId,
      enabledTrackIds: allEnabled ? null : [...this.enabledSet]
    };
    saveAudioPrefs(prefs);
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) listener(snap);
  }
}

export const music = new MusicController();
