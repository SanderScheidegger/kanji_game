/* Tiny synthesised sound kit – no assets needed. */

type AC = typeof AudioContext;

const BASE_MASTER_GAIN = 0.3;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let muted = false;
let sfxVolume = 1;

function ensure(): AudioContext | null {
  if (!ctx) {
    const Ctor: AC | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: AC }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
    master = ctx.createGain();
    master.gain.value = BASE_MASTER_GAIN * sfxVolume;
    const compressor = ctx.createDynamicsCompressor();
    master.connect(compressor);
    compressor.connect(ctx.destination);

    noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(
  freq: number,
  duration: number,
  type: OscillatorType,
  volume: number,
  slideTo?: number,
  delay = 0
): void {
  if (muted || sfxVolume <= 0) return;
  const audio = ensure();
  if (!audio || !master) return;
  const start = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(master);
  osc.start(start);
  osc.stop(start + duration + 0.03);
}

function noise(duration: number, volume: number, cutoff: number, delay = 0): void {
  if (muted || sfxVolume <= 0) return;
  const audio = ensure();
  if (!audio || !master || !noiseBuffer) return;
  const start = audio.currentTime + delay;
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  source.buffer = noiseBuffer;
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(cutoff, start);
  filter.frequency.exponentialRampToValueAtTime(80, start + duration);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start(start);
  source.stop(start + duration + 0.02);
}

const SCALE = [0, 2, 4, 7, 9];
function scaleNote(step: number, base = 523.25): number {
  const octave = Math.floor(step / SCALE.length);
  const semitone = SCALE[step % SCALE.length] + octave * 12;
  return base * Math.pow(2, semitone / 12);
}

export const sfx = {
  unlock() {
    ensure();
  },
  setMuted(value: boolean) {
    muted = value;
  },
  isMuted() {
    return muted || sfxVolume <= 0;
  },
  setVolume(value: number) {
    sfxVolume = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 1));
    if (master && ctx) {
      master.gain.setValueAtTime(BASE_MASTER_GAIN * sfxVolume, ctx.currentTime);
    } else if (master) {
      master.gain.value = BASE_MASTER_GAIN * sfxVolume;
    }
  },
  getVolume() {
    return sfxVolume;
  },
  key() {
    tone(760 + Math.random() * 140, 0.035, "square", 0.05);
  },
  back() {
    tone(380, 0.04, "square", 0.04);
  },
  hit(combo: number) {
    const step = Math.min(Math.max(combo - 1, 0), 14);
    tone(1500, 0.13, "sawtooth", 0.07, 260);
    tone(scaleNote(step), 0.22, "triangle", 0.2);
    tone(scaleNote(step) * 2, 0.16, "sine", 0.07, undefined, 0.03);
    noise(0.12, 0.12, 5000);
  },
  gold() {
    [0, 2, 4, 5, 7, 9].forEach((step, index) => {
      tone(scaleNote(step, 659.25), 0.2, "triangle", 0.16, undefined, index * 0.055);
    });
    noise(0.25, 0.1, 7000);
  },
  error() {
    tone(150, 0.16, "square", 0.12, 90);
    tone(110, 0.2, "sawtooth", 0.07, 70);
  },
  miss() {
    noise(0.45, 0.4, 2600);
    tone(130, 0.4, "sawtooth", 0.2, 38);
  },
  milestone(combo: number) {
    const base = Math.min(combo / 5, 6);
    [0, 2, 4].forEach((step, index) => {
      tone(scaleNote(step + base, 392), 0.18, "square", 0.08, undefined, index * 0.06);
    });
  },
  levelUp() {
    [0, 2, 4, 7].forEach((step, index) => {
      tone(scaleNote(step, 440), 0.2, "triangle", 0.18, undefined, index * 0.07);
    });
  },
  start() {
    tone(330, 0.1, "square", 0.08);
    tone(660, 0.14, "square", 0.08, undefined, 0.07);
  },
  pause() {
    tone(520, 0.08, "triangle", 0.12, 340);
  },
  resume() {
    tone(340, 0.08, "triangle", 0.12, 520);
  },
  over() {
    noise(0.9, 0.5, 3200);
    [0, 1, 2, 3, 4].forEach((step, index) => {
      tone(scaleNote(5 - step, 392), 0.3, "sawtooth", 0.12, undefined, index * 0.14);
    });
    tone(70, 1.0, "sawtooth", 0.2, 28);
  },
  record() {
    [0, 2, 4, 7, 9, 12].forEach((step, index) => {
      tone(scaleNote(step, 523.25), 0.24, "triangle", 0.16, undefined, index * 0.08);
    });
  },
  superpower() {
    noise(0.55, 0.36, 4800);
    tone(160, 0.5, "sawtooth", 0.22, 42);
    tone(880, 0.32, "triangle", 0.16, 220, 0.02);
    [0, 4, 7, 11].forEach((step, index) => {
      tone(scaleNote(step, 523.25), 0.28, "sine", 0.12, undefined, index * 0.045);
    });
  },
  powerCharge() {
    [0, 4, 7].forEach((step, index) => {
      tone(scaleNote(step, 659.25), 0.22, "triangle", 0.15, undefined, index * 0.06);
    });
  },
  powerEmpty() {
    tone(190, 0.08, "square", 0.05, 130);
  }
};

export function vibrate(pattern: number | number[]): void {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
  } catch {
    /* ignore */
  }
}
