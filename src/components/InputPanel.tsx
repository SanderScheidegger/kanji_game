import { memo, useEffect, useRef } from "react";
import type { TypedState } from "../game/engine";
import { useI18n } from "../i18n";
import { cn } from "../utils/cn";
import { BackspaceIcon, BoltIcon, CloseIcon } from "./icons";

interface InputPanelProps {
  typed: string;
  typedState: TypedState;
  wrong: number;
  powerCharges: number;
  maxPowerCharges: number;
  osk: boolean;
  digits: boolean;
  hidden: boolean;
  onChar: (char: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  onSuperpower: () => void;
}

const ROWS = ["qwertyuiop", "asdfghjkl"];
const LAST_ROW = "zxcvbnm";

const STATE_STYLE: Record<TypedState, string> = {
  empty: "border-neon-cyan/45 text-white/90",
  match: "border-neon-cyan text-white shadow-[0_0_14px_rgba(0,245,255,0.45)]",
  ready: "border-neon-lime text-neon-lime shadow-[0_0_16px_rgba(184,255,50,0.55)]",
  miss: "border-neon-magenta/80 text-[#ff9bea] shadow-[0_0_12px_rgba(255,59,212,0.35)]",
  error: "border-neon-red text-neon-red shadow-[0_0_18px_rgba(255,74,115,0.7)]"
};

function InputPanelComponent({
  typed,
  typedState,
  wrong,
  powerCharges,
  maxPowerCharges,
  osk,
  digits,
  hidden,
  onChar,
  onBackspace,
  onClear,
  onSuperpower
}: InputPanelProps) {
  const { t } = useI18n();
  const holdTimers = useRef<{ delay: number; repeat: number }>({ delay: 0, repeat: 0 });

  const stopHold = () => {
    window.clearTimeout(holdTimers.current.delay);
    window.clearInterval(holdTimers.current.repeat);
  };
  useEffect(() => stopHold, []);

  const press = (el: HTMLElement) => {
    el.dataset.down = "true";
  };
  const release = (el: HTMLElement) => {
    delete el.dataset.down;
  };

  const charKey = (char: string) => (
    <button
      key={char}
      type="button"
      tabIndex={-1}
      className="key"
      aria-label={char}
      onPointerDown={(event) => {
        event.preventDefault();
        press(event.currentTarget);
        onChar(char);
      }}
      onPointerUp={(event) => release(event.currentTarget)}
      onPointerLeave={(event) => release(event.currentTarget)}
      onPointerCancel={(event) => release(event.currentTarget)}
    >
      {char}
    </button>
  );

  const fontFactor = Math.max(0.5, Math.min(1, 16 / Math.max(typed.length, 1)));
  const shownState: TypedState = typed || typedState === "error" ? typedState : "empty";

  return (
    <div
      className={cn(
        "relative z-10 shrink-0 border-t-2 border-neon-cyan/80 bg-[#02070f] px-2.5 pt-2 shadow-[0_-6px_26px_rgba(0,245,255,0.16)] sm:px-4",
        "pb-[max(0.5rem,env(safe-area-inset-bottom))]",
        hidden && "invisible"
      )}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div className="mx-auto w-full max-w-[720px]">
        <div className="flex items-stretch gap-2">
          <div
            key={shownState === "error" ? `e${wrong}` : "n"}
            className={cn(
              "relative flex h-[52px] min-w-0 flex-1 items-center justify-center overflow-hidden border bg-[#030a14] px-3 transition-[border-color,box-shadow,color] duration-100 sm:h-[60px]",
              STATE_STYLE[shownState],
              shownState === "error" && "anim-shake"
            )}
            aria-live="off"
          >
            {typed ? (
              <span
                className="whitespace-pre font-bold text-glow-soft"
                style={{ fontSize: `calc(clamp(1.4rem, 5.4vw, 2rem) * ${fontFactor})` }}
              >
                {typed}
                <span className="anim-caret ml-0.5 inline-block h-[0.95em] w-[0.5ch] translate-y-[0.14em] bg-current" />
              </span>
            ) : (
              <span className="text-sm tracking-[0.2em] text-mist/70 sm:text-base">
                {t("input.placeholder")}
                <span className="anim-caret ml-1 inline-block h-[1em] w-[0.5ch] translate-y-[0.14em] bg-neon-magenta" />
              </span>
            )}
            {shownState === "ready" && <div key={typed} className="anim-fuse absolute inset-x-0 bottom-0 h-[3px] bg-neon-lime" />}
          </div>

          {osk && (
            <button
              type="button"
              tabIndex={-1}
              disabled={powerCharges <= 0}
              aria-label={t("input.superpowerAria", { charges: powerCharges, max: maxPowerCharges })}
              className={cn(
                "btn !min-h-0 w-[68px] shrink-0 flex-col !gap-0.5 !px-1",
                powerCharges > 0
                  ? "border-neon-gold bg-neon-gold/15 text-neon-gold shadow-[0_0_14px_rgba(255,210,63,0.45)]"
                  : "border-white/20 bg-white/[0.03] text-mist/50 opacity-60"
              )}
              onPointerDown={(event) => {
                event.preventDefault();
                if (powerCharges <= 0) return;
                press(event.currentTarget);
                onSuperpower();
              }}
              onPointerUp={(event) => release(event.currentTarget)}
              onPointerLeave={(event) => release(event.currentTarget)}
              onPointerCancel={(event) => release(event.currentTarget)}
            >
              <BoltIcon width={20} height={20} />
              <span className="text-[10px] leading-none tabular-nums">
                {powerCharges}/{maxPowerCharges}
              </span>
            </button>
          )}
        </div>

        {!osk && (
          <div className="mt-1.5 flex flex-wrap justify-center gap-x-4 gap-y-0.5 text-[10px] tracking-[0.18em] text-mist/80 sm:text-[11px]">
            <span>{t("input.hintAutoFire")}</span>
            <span className="hidden sm:inline">{t("input.hintEnterClear")}</span>
            <span className="text-neon-gold/90">{t("input.hintSpacePower")}</span>
            <span className="hidden sm:inline">{t("input.hintBackspace")}</span>
            <span>{t("input.hintEscPause")}</span>
          </div>
        )}

        {osk && (
          <div className="mt-1.5 flex select-none flex-col gap-1 [--key-h:clamp(32px,6.2dvh,48px)]">
            {digits && <div className="flex gap-1">{"1234567890".split("").map(charKey)}</div>}
            {ROWS.map((row, index) => (
              <div key={row} className={cn("flex gap-1", index === 1 && "px-[5%]")}>
                {row.split("").map(charKey)}
              </div>
            ))}
            <div className="flex gap-1">
              <button
                type="button"
                tabIndex={-1}
                aria-label={t("input.clearAria")}
                className="key key-wide key-danger"
                onPointerDown={(event) => {
                  event.preventDefault();
                  press(event.currentTarget);
                  onClear();
                }}
                onPointerUp={(event) => release(event.currentTarget)}
                onPointerLeave={(event) => release(event.currentTarget)}
                onPointerCancel={(event) => release(event.currentTarget)}
              >
                <CloseIcon width={18} height={18} />
              </button>
              {LAST_ROW.split("").map(charKey)}
              <button
                type="button"
                tabIndex={-1}
                aria-label={t("input.backspaceAria")}
                className="key key-wide key-danger"
                onPointerDown={(event) => {
                  event.preventDefault();
                  press(event.currentTarget);
                  onBackspace();
                  stopHold();
                  holdTimers.current.delay = window.setTimeout(() => {
                    holdTimers.current.repeat = window.setInterval(onBackspace, 55);
                  }, 340);
                }}
                onPointerUp={(event) => {
                  release(event.currentTarget);
                  stopHold();
                }}
                onPointerLeave={(event) => {
                  release(event.currentTarget);
                  stopHold();
                }}
                onPointerCancel={(event) => {
                  release(event.currentTarget);
                  stopHold();
                }}
              >
                <BackspaceIcon width={20} height={20} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export const InputPanel = memo(InputPanelComponent);
