import { useI18n } from "../i18n";
import { HomeIcon, PlayIcon, SoundOffIcon, SoundOnIcon } from "./icons";

interface PauseScreenProps {
  score: number;
  level: number;
  combo: number;
  muted: boolean;
  onResume: () => void;
  onRestart: () => void;
  onMenu: () => void;
  onToggleMute: () => void;
}

export function PauseScreen({ score, level, combo, muted, onResume, onRestart, onMenu, onToggleMute }: PauseScreenProps) {
  const { t } = useI18n();

  return (
    <div className="absolute inset-0 z-30 grid place-items-center overflow-y-auto bg-ink/70 p-4">
      <div className="anim-rise scanlines box-cyan relative w-full max-w-md border bg-panel/90 p-6 text-center backdrop-blur-[2px] sm:p-8">
        <div className="text-[11px] tracking-[0.5em] text-mist">{t("pause.eyebrow")}</div>
        <h2 className="mt-1 text-5xl font-black tracking-[0.12em] text-neon-cyan text-glow sm:text-6xl">{t("pause.title")}</h2>

        <div className="mt-5 grid grid-cols-3 gap-2 text-center">
          <Stat label={t("pause.score")} value={String(score)} color="text-neon-lime" />
          <Stat label={t("pause.level")} value={String(level)} color="text-neon-cyan" />
          <Stat label={t("pause.combo")} value={`×${combo}`} color="text-neon-magenta" />
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button type="button" className="btn btn-primary pulse-cta w-full" onClick={onResume}>
            <PlayIcon width={18} height={18} /> {t("pause.resume")} <span className="hidden text-[10px] opacity-70 sm:inline">[ESC]</span>
          </button>
          <button type="button" className="btn btn-secondary w-full" onClick={onRestart}>
            {t("pause.restart")} <span className="hidden text-[10px] opacity-70 sm:inline">[R]</span>
          </button>
          <button type="button" className="btn btn-secondary w-full" onClick={onMenu}>
            <HomeIcon width={18} height={18} /> {t("pause.mainMenu")} <span className="hidden text-[10px] opacity-70 sm:inline">[Q]</span>
          </button>
          <button type="button" className="btn btn-ghost w-full" onClick={onToggleMute}>
            {muted ? <SoundOffIcon width={18} height={18} /> : <SoundOnIcon width={18} height={18} />}
            {muted ? t("pause.soundOff") : t("pause.soundOn")} <span className="hidden text-[10px] opacity-70 sm:inline">[M]</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="border border-white/10 bg-white/[0.03] px-2 py-2.5">
      <div className="text-[9px] tracking-[0.25em] text-mist">{label}</div>
      <div className={`mt-1 text-xl font-bold tabular-nums ${color}`}>{value}</div>
    </div>
  );
}
