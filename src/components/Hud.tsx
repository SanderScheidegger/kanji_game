import { memo, useEffect, useState, type MouseEvent } from "react";
import { KILLS_PER_POWER_CHARGE, MAX_LIVES, type HudSnapshot } from "../game/engine";
import type { MusicSnapshot } from "../game/music";
import { useI18n } from "../i18n";
import { cn } from "../utils/cn";
import { BoltIcon, CloseIcon, KeyboardIcon, MusicIcon, PauseIcon } from "./icons";
import { MusicPlayer } from "./MusicPlayer";

interface HudProps {
  hud: HudSnapshot;
  musicSnapshot: MusicSnapshot;
  osk: boolean;
  onToggleOsk: () => void;
  onSfxChange: () => void;
  onPause: () => void;
  onSuperpower: () => void;
}

const blurAfter = (fn: () => void) => (event: MouseEvent<HTMLButtonElement>) => {
  event.currentTarget.blur();
  fn();
};

function HudComponent({ hud, musicSnapshot, osk, onToggleOsk, onSfxChange, onPause, onSuperpower }: HudProps) {
  const { t } = useI18n();
  const [audioOpen, setAudioOpen] = useState(false);

  useEffect(() => {
    if (hud.phase !== "playing") setAudioOpen(false);
  }, [hud.phase]);

  const comboColor = hud.combo >= 10 ? "text-neon-magenta" : hud.combo >= 5 ? "text-neon-lime" : "text-neon-cyan";
  const lowLives = hud.lives <= 2;
  const powerFull = hud.powerCharges >= hud.maxPowerCharges;
  const hasPower = hud.powerCharges > 0;
  const allAudioSilenced =
    (!musicSnapshot.playing || musicSnapshot.musicVolume <= 0) && musicSnapshot.sfxVolume <= 0;

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 px-3 pt-[max(0.5rem,env(safe-area-inset-top))]">
      {/* score + superpower */}
      <div className="min-w-[84px] leading-none">
        <div className="text-[10px] tracking-[0.25em] text-mist">{t("hud.score")}</div>
        <div className="mt-1 text-2xl font-extrabold tabular-nums text-neon-lime text-glow sm:text-3xl">
          <span key={hud.score} className="anim-pop">
            {String(hud.score).padStart(5, "0")}
          </span>
        </div>
        <div className="mt-1.5 text-[10px] tracking-[0.18em] text-mist">
          {t("hud.best")}{" "}
          <span className={cn("tabular-nums", hud.newRecord ? "anim-record text-neon-gold" : "text-neon-cyan")}>
            {hud.best}
          </span>
        </div>

        <div className="mt-2.5 flex flex-col gap-1">
          <button
            type="button"
            tabIndex={-1}
            disabled={!hasPower}
            onClick={blurAfter(onSuperpower)}
            title={t("hud.superpowerTitle")}
            aria-label={t("hud.superpowerAria", { charges: hud.powerCharges, max: hud.maxPowerCharges })}
            className={cn(
              "pointer-events-auto inline-flex w-fit items-center gap-1.5 border px-2 py-1 transition-all",
              hasPower
                ? "cursor-pointer border-neon-gold/80 bg-neon-gold/12 text-neon-gold shadow-[0_0_12px_rgba(255,210,63,0.35)] hover:bg-neon-gold/22 active:scale-95"
                : "cursor-default border-white/15 bg-white/[0.03] text-mist/60"
            )}
          >
            <BoltIcon width={14} height={14} className={hasPower ? "text-neon-gold" : "text-mist/50"} />
            <span className="flex items-center gap-1">
              {Array.from({ length: hud.maxPowerCharges }, (_, idx) => {
                const filled = idx < hud.powerCharges;
                return (
                  <span
                    key={idx}
                    className={cn(
                      "inline-block h-2.5 w-3.5 border transition-all",
                      filled ? "border-neon-gold bg-neon-gold shadow-[0_0_8px_#ffd23f]" : "border-white/25 bg-transparent"
                    )}
                  />
                );
              })}
            </span>
            <span className="text-[10px] font-bold tracking-[0.12em] tabular-nums">
              {hud.powerCharges}/{hud.maxPowerCharges}
            </span>
          </button>
          <div className="flex items-center gap-1.5 text-[9px] tracking-[0.16em] text-mist">
            <div className="h-[3px] w-16 overflow-hidden bg-white/10">
              <div
                className={cn(
                  "h-full transition-[width] duration-200",
                  powerFull ? "bg-neon-gold shadow-[0_0_6px_#ffd23f]" : "bg-neon-gold/85"
                )}
                style={{ width: `${powerFull ? 100 : Math.round((hud.powerProgress / KILLS_PER_POWER_CHARGE) * 100)}%` }}
              />
            </div>
            <span className={cn("tabular-nums", powerFull && "text-neon-gold")}>
              {powerFull ? t("hud.powerMax") : `${hud.powerProgress}/${KILLS_PER_POWER_CHARGE}`}
            </span>
          </div>
        </div>
      </div>

      {/* level + combo */}
      <div className="flex flex-col items-center leading-none">
        <div className="text-[11px] tracking-[0.3em] text-neon-cyan text-glow-soft">{t("hud.level", { level: hud.level })}</div>
        <div className="mt-1.5 h-[3px] w-20 overflow-hidden bg-white/10 sm:w-28">
          <div
            className="h-full bg-neon-cyan shadow-[0_0_8px_#00f5ff] transition-[width] duration-200"
            style={{ width: `${Math.round(hud.levelProgress * 100)}%` }}
          />
        </div>
        <div className="mt-2 h-8">
          {hud.combo > 1 && (
            <span key={hud.combo} className={cn("anim-pop text-2xl font-black text-glow sm:text-3xl", comboColor)}>
              ×{hud.combo}
            </span>
          )}
        </div>
      </div>

      {/* lives + buttons + floating music popover */}
      <div className="relative flex flex-col items-end gap-2">
        <div
          className={cn("flex gap-[3px] text-lg leading-none text-glow-soft", lowLives ? "text-neon-red" : "text-neon-magenta")}
          aria-label={t("hud.livesAria", { lives: hud.lives })}
        >
          {Array.from({ length: MAX_LIVES }, (_, index) => {
            const alive = index < hud.lives;
            return (
              <span key={`${index}${alive ? "a" : "d"}`} className={alive ? "" : "anim-heart-lost opacity-60"}>
                {alive ? "◆" : "◇"}
              </span>
            );
          })}
        </div>
        <div className="pointer-events-auto flex gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            className="icon-btn"
            data-off={!osk}
            aria-label={t("hud.toggleOskAria")}
            aria-pressed={osk}
            title={t("hud.toggleOskTitle")}
            onClick={blurAfter(onToggleOsk)}
          >
            <KeyboardIcon />
          </button>
          <button
            type="button"
            tabIndex={-1}
            className={cn(
              "icon-btn",
              audioOpen && "!border-neon-magenta !bg-neon-magenta/22 !text-neon-magenta"
            )}
            data-off={allAudioSilenced && !audioOpen}
            aria-label={t("audio.hudPlayerTitle")}
            aria-expanded={audioOpen}
            title={t("audio.hudPlayerTitle")}
            onClick={blurAfter(() => setAudioOpen((prev) => !prev))}
          >
            {audioOpen ? <CloseIcon width={18} height={18} /> : <MusicIcon />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            className="icon-btn"
            aria-label={t("hud.pauseAria")}
            title={t("hud.pauseTitle")}
            onClick={blurAfter(onPause)}
          >
            <PauseIcon />
          </button>
        </div>

        {audioOpen && (
          <div className="pointer-events-auto anim-rise box-magenta absolute top-full right-0 z-30 mt-2 w-[280px] border bg-panel/95 p-2.5 backdrop-blur-sm sm:w-[300px]">
            <MusicPlayer
              snapshot={musicSnapshot}
              hideHeader
              blurOnInteract
              onSfxChange={onSfxChange}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export const Hud = memo(HudComponent);
