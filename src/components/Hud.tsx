import { memo, type MouseEvent } from "react";
import { MAX_LIVES, type HudSnapshot } from "../game/engine";
import { cn } from "../utils/cn";
import { KeyboardIcon, PauseIcon, SoundOffIcon, SoundOnIcon } from "./icons";

interface HudProps {
  hud: HudSnapshot;
  osk: boolean;
  onToggleOsk: () => void;
  onToggleMute: () => void;
  onPause: () => void;
}

const blurAfter = (fn: () => void) => (event: MouseEvent<HTMLButtonElement>) => {
  event.currentTarget.blur();
  fn();
};

function HudComponent({ hud, osk, onToggleOsk, onToggleMute, onPause }: HudProps) {
  const comboColor = hud.combo >= 10 ? "text-neon-magenta" : hud.combo >= 5 ? "text-neon-lime" : "text-neon-cyan";
  const lowLives = hud.lives <= 2;

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 px-3 pt-[max(0.5rem,env(safe-area-inset-top))]">
      {/* score */}
      <div className="min-w-[84px] leading-none">
        <div className="text-[10px] tracking-[0.25em] text-mist">PONTOS</div>
        <div className="mt-1 text-2xl font-extrabold tabular-nums text-neon-lime text-glow sm:text-3xl">
          <span key={hud.score} className="anim-pop">
            {String(hud.score).padStart(5, "0")}
          </span>
        </div>
        <div className="mt-1.5 text-[10px] tracking-[0.18em] text-mist">
          RECORDE{" "}
          <span className={cn("tabular-nums", hud.newRecord ? "anim-record text-neon-gold" : "text-neon-cyan")}>
            {hud.best}
          </span>
        </div>
      </div>

      {/* level + combo */}
      <div className="flex flex-col items-center leading-none">
        <div className="text-[11px] tracking-[0.3em] text-neon-cyan text-glow-soft">NÍVEL {hud.level}</div>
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

      {/* lives + buttons */}
      <div className="flex flex-col items-end gap-2">
        <div
          className={cn("flex gap-[3px] text-lg leading-none text-glow-soft", lowLives ? "text-neon-red" : "text-neon-magenta")}
          aria-label={`${hud.lives} vidas`}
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
            aria-label="Alternar teclado na tela"
            aria-pressed={osk}
            title="Teclado na tela"
            onClick={blurAfter(onToggleOsk)}
          >
            <KeyboardIcon />
          </button>
          <button
            type="button"
            tabIndex={-1}
            className="icon-btn"
            data-off={hud.muted}
            aria-label={hud.muted ? "Ativar som" : "Silenciar"}
            title="Som"
            onClick={blurAfter(onToggleMute)}
          >
            {hud.muted ? <SoundOffIcon /> : <SoundOnIcon />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            className="icon-btn"
            aria-label="Pausar"
            title="Pausar (Esc)"
            onClick={blurAfter(onPause)}
          >
            <PauseIcon />
          </button>
        </div>
      </div>
    </div>
  );
}

export const Hud = memo(HudComponent);
