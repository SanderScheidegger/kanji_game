import type { ScoreEntry } from "../game/storage";
import { useI18n } from "../i18n";
import { cn } from "../utils/cn";

interface ScoreTableProps {
  scores: ScoreEntry[];
  highlightId?: string | null;
  limit?: number;
}

const MEDALS = ["text-neon-gold", "text-[#d7e4ea]", "text-[#ff9f5a]"];

const formatDate = (timestamp: number, locale: string) => {
  try {
    return new Date(timestamp).toLocaleDateString(locale, { day: "2-digit", month: "2-digit" });
  } catch {
    return new Date(timestamp).toLocaleDateString(undefined, { day: "2-digit", month: "2-digit" });
  }
};

export function ScoreTable({ scores, highlightId, limit = 10 }: ScoreTableProps) {
  const { t, locale } = useI18n();
  const rows = scores.slice(0, limit);

  if (!rows.length) {
    return (
      <p className="border border-dashed border-white/15 px-3 py-4 text-center text-xs leading-relaxed text-mist">
        {t("scores.emptyLine1")}
        <br />
        {t("scores.emptyLine2")}
      </p>
    );
  }

  return (
    <ol className="space-y-1 text-xs sm:text-[13px]">
      {rows.map((entry, index) => {
        const highlighted = entry.id === highlightId;
        return (
          <li
            key={entry.id}
            className={cn(
              "grid grid-cols-[1.5rem_minmax(0,1fr)_auto_2.8rem] items-center gap-2 border px-2 py-1.5",
              highlighted
                ? "border-neon-gold/80 bg-neon-gold/10 text-neon-gold shadow-[0_0_12px_rgba(255,210,63,0.3)]"
                : "border-white/[0.06] bg-white/[0.03]"
            )}
          >
            <span className={cn("font-bold tabular-nums", highlighted ? "" : (MEDALS[index] ?? "text-mist"))}>
              {index + 1}
            </span>
            <span className="truncate">
              {entry.name}
              <span className="ml-2 text-[10px] text-mist/70">{formatDate(entry.date, locale)}</span>
            </span>
            <span className={cn("font-bold tabular-nums", highlighted ? "" : "text-neon-lime")}>{entry.score}</span>
            <span className="text-right tabular-nums text-mist">×{entry.combo}</span>
          </li>
        );
      })}
    </ol>
  );
}
