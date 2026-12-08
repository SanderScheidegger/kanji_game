import { memo } from "react";
import type { CorrectionInfo, Tone, ToastInfo } from "../game/engine";
import { useI18n } from "../i18n";
import { cn } from "../utils/cn";

const TONE_CLASS: Record<Tone, string> = {
  cyan: "text-neon-cyan",
  lime: "text-neon-lime",
  magenta: "text-neon-magenta",
  red: "text-neon-red",
  gold: "text-neon-gold"
};

function BannersComponent({ toast, correction }: { toast: ToastInfo | null; correction: CorrectionInfo | null }) {
  const { t } = useI18n();

  return (
    <>
      {toast && (
        <div key={toast.id} className="pointer-events-none absolute inset-x-0 top-[24%] z-10 flex justify-center px-3">
          <div
            className={cn(
              "anim-toast text-center text-3xl font-black tracking-[0.18em] text-glow sm:text-5xl",
              TONE_CLASS[toast.tone]
            )}
          >
            {t(toast.key, toast.vars)}
          </div>
        </div>
      )}

      {correction && (
        <div key={correction.id} className="pointer-events-none absolute inset-x-3 top-[38%] z-10 flex justify-center">
          <div className="anim-correction box-red w-full max-w-[640px] border bg-[#2a0411]/90 px-4 py-3 text-center">
            <div className="text-[10px] tracking-[0.35em] text-neon-red">{t("banners.answer")}</div>
            <div className="mt-1 flex flex-wrap items-baseline justify-center gap-x-3 text-xl text-[#ffb3c6] sm:text-2xl">
              <span className="text-3xl font-bold text-white sm:text-4xl">{correction.kanji}</span>
              <span className="text-neon-red">=</span>
              <span className="font-bold">{correction.text}</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export const Banners = memo(BannersComponent);
