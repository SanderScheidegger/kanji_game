import type { RunSummary } from "../game/engine";
import type { ScoreEntry } from "../game/storage";
import { useI18n } from "../i18n";
import { ScoreTable } from "./ScoreTable";

export interface RunResult {
  summary: RunSummary;
  rank: number;
  id: string | null;
  isRecord: boolean;
}

interface GameOverScreenProps {
  run: RunResult | null;
  scores: ScoreEntry[];
  touch: boolean;
  onRestart: () => void;
  onMenu: () => void;
}

const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export function GameOverScreen({ run, scores, touch, onRestart, onMenu }: GameOverScreenProps) {
  const { t } = useI18n();
  const summary = run?.summary;
  const rank = run?.rank ?? 0;

  return (
    <div className="thin-scroll absolute inset-0 z-30 overflow-y-auto bg-ink/80 [-webkit-overflow-scrolling:touch]">
      <div className="mx-auto flex min-h-full w-full max-w-3xl items-center px-3 py-4 sm:px-6">
        <div className="anim-rise scanlines box-magenta relative w-full border bg-panel/95 p-5 sm:p-8">
          <div className="text-center">
            <h2 className="anim-glitch text-[clamp(2rem,8vw,3.4rem)] font-black tracking-[0.08em] text-neon-magenta text-glow">
              {t("gameOver.title")}
            </h2>

            {run?.isRecord ? (
              <div className="anim-record mt-1 text-sm font-bold tracking-[0.35em] text-neon-gold">{t("gameOver.newRecord")}</div>
            ) : rank > 0 ? (
              <div className="mt-1 text-sm font-bold tracking-[0.3em] text-neon-cyan">{t("gameOver.rankBadge", { rank })}</div>
            ) : (
              <div className="mt-1 text-sm tracking-[0.3em] text-mist">{t("gameOver.subtitle")}</div>
            )}

            <div className="mt-3 text-[10px] tracking-[0.35em] text-mist">{t("gameOver.finalScore")}</div>
            <div className="anim-pop text-5xl font-black tabular-nums text-neon-lime text-glow sm:text-6xl">{summary?.score ?? 0}</div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
            <Cell label={t("gameOver.hits")} value={String(summary?.kills ?? 0)} color="text-neon-cyan" />
            <Cell label={t("gameOver.maxCombo")} value={`×${summary?.bestCombo ?? 0}`} color="text-neon-magenta" />
            <Cell label={t("gameOver.accuracy")} value={`${Math.round((summary?.accuracy ?? 1) * 100)}%`} color="text-neon-lime" />
            <Cell label={t("gameOver.level")} value={String(summary?.level ?? 1)} color="text-neon-cyan" />
            <Cell label={t("gameOver.time")} value={formatTime(summary?.seconds ?? 0)} color="text-white" />
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <h3 className="text-[11px] font-bold tracking-[0.3em] text-neon-red">{t("gameOver.reviewTitle")}</h3>
              {summary && summary.missed.length > 0 ? (
                <ul className="mt-2 grid max-h-[210px] gap-1.5 overflow-y-auto pr-1 thin-scroll">
                  {summary.missed.map((entry) => (
                    <li key={entry.kanji + entry.answers.join("")} className="box-red flex items-center gap-3 border bg-[#2a0411]/60 px-2.5 py-1.5">
                      <span className="text-3xl leading-none text-white">{entry.kanji}</span>
                      <span className="min-w-0 text-[13px] leading-tight text-[#ffb3c6]">{entry.meanings.join(" / ")}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 border border-dashed border-white/15 px-3 py-4 text-center text-xs text-mist">
                  {t("gameOver.perfectLine")}
                </p>
              )}
            </div>

            <div>
              <h3 className="text-[11px] font-bold tracking-[0.3em] text-neon-lime">{t("gameOver.scoresTitle")}</h3>
              <div className="mt-2">
                <ScoreTable scores={scores} highlightId={run?.id} limit={5} />
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <button type="button" className="btn btn-primary pulse-cta flex-1" onClick={onRestart}>
              {t("gameOver.playAgain")} {!touch && <span className="text-[10px] opacity-70">[ENTER]</span>}
            </button>
            <button type="button" className="btn btn-secondary flex-1 sm:flex-none" onClick={onMenu}>
              {t("gameOver.editList")} {!touch && <span className="text-[10px] opacity-70">[ESC]</span>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Cell({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="border border-white/10 bg-white/[0.03] px-2 py-2 text-center">
      <div className="text-[9px] tracking-[0.2em] text-mist">{label}</div>
      <div className={`mt-0.5 text-lg font-bold tabular-nums ${color}`}>{value}</div>
    </div>
  );
}
