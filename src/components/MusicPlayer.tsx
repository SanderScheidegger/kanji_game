import { memo, useState, type MouseEvent } from "react";
import { music, type MusicSnapshot } from "../game/music";
import { useI18n } from "../i18n";
import { cn } from "../utils/cn";
import {
  MusicIcon,
  NextTrackIcon,
  PauseIcon,
  PlayIcon,
  PrevTrackIcon,
  SoundOffIcon,
  SoundOnIcon
} from "./icons";

interface MusicPlayerProps {
  snapshot: MusicSnapshot;
  /** Whether the track checklist starts open (default false). */
  defaultExpanded?: boolean;
  /** Hide the section header title (useful inside popovers). */
  hideHeader?: boolean;
  /** Blur buttons/sliders after interaction so gameplay keyboard shortcuts stay active. */
  blurOnInteract?: boolean;
  onSfxChange?: () => void;
}

function MusicPlayerComponent({
  snapshot,
  defaultExpanded = false,
  hideHeader = false,
  blurOnInteract = false,
  onSfxChange
}: MusicPlayerProps) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(defaultExpanded);

  const enabledSet = new Set(snapshot.enabledIds);
  const totalTracks = snapshot.tracks.length;
  const enabledCount = enabledSet.size;
  const musicPct = Math.round(snapshot.musicVolume * 100);
  const sfxPct = Math.round(snapshot.sfxVolume * 100);

  const wrapClick = (fn: () => void) => (event: MouseEvent<HTMLButtonElement>) => {
    if (blurOnInteract) event.currentTarget.blur();
    fn();
  };

  return (
    <div className="text-left">
      {!hideHeader && (
        <h2 className="mb-2.5 text-[12px] font-bold tracking-[0.3em] text-neon-magenta text-glow-soft">
          {t("audio.sectionTitle")}
        </h2>
      )}

      <div className="border border-neon-magenta/40 bg-[#02050c]/80 p-3">
        {/* Now playing + transport controls */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <MusicIcon
              width={15}
              height={15}
              className={cn(
                "shrink-0",
                snapshot.playing && musicPct > 0 ? "text-neon-magenta" : "text-mist/60"
              )}
            />
            <span
              className={cn(
                "truncate text-xs font-bold tracking-[0.06em]",
                enabledCount === 0 ? "text-mist/60" : "text-white"
              )}
              title={snapshot.currentTrack?.title ?? ""}
            >
              {enabledCount === 0
                ? t("audio.noTrackSelected")
                : (snapshot.currentTrack?.title ?? "—")}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              tabIndex={blurOnInteract ? -1 : 0}
              onClick={wrapClick(() => music.prev())}
              aria-label={t("audio.prevTrack")}
              title={t("audio.prevTrack")}
              className="grid h-7 w-7 cursor-pointer place-items-center border border-neon-cyan/40 bg-neon-cyan/5 text-neon-cyan transition hover:bg-neon-cyan/20 active:scale-95"
            >
              <PrevTrackIcon width={13} height={13} />
            </button>
            <button
              type="button"
              tabIndex={blurOnInteract ? -1 : 0}
              onClick={wrapClick(() => music.togglePlay())}
              aria-label={snapshot.playing ? t("audio.pauseMusic") : t("audio.playMusic")}
              title={snapshot.playing ? t("audio.pauseMusic") : t("audio.playMusic")}
              className={cn(
                "grid h-7 w-8 cursor-pointer place-items-center border transition active:scale-95",
                snapshot.playing
                  ? "border-neon-magenta bg-neon-magenta/22 text-neon-magenta shadow-[0_0_10px_rgba(255,59,212,0.45)]"
                  : "border-neon-magenta/60 bg-neon-magenta/10 text-white hover:bg-neon-magenta/25"
              )}
            >
              {snapshot.playing ? <PauseIcon width={13} height={13} /> : <PlayIcon width={13} height={13} />}
            </button>
            <button
              type="button"
              tabIndex={blurOnInteract ? -1 : 0}
              onClick={wrapClick(() => music.next())}
              aria-label={t("audio.nextTrack")}
              title={t("audio.nextTrack")}
              className="grid h-7 w-7 cursor-pointer place-items-center border border-neon-cyan/40 bg-neon-cyan/5 text-neon-cyan transition hover:bg-neon-cyan/20 active:scale-95"
            >
              <NextTrackIcon width={13} height={13} />
            </button>
          </div>
        </div>

        {/* Independent volume sliders */}
        <div className="mt-3 space-y-2.5">
          {/* Music volume */}
          <div>
            <div className="flex items-center justify-between text-[10px] tracking-[0.18em]">
              <button
                type="button"
                tabIndex={blurOnInteract ? -1 : 0}
                onClick={wrapClick(() => music.toggleMusicMute())}
                className="inline-flex cursor-pointer items-center gap-1.5 text-mist hover:text-white"
              >
                {musicPct === 0 ? (
                  <SoundOffIcon width={13} height={13} className="text-mist/60" />
                ) : (
                  <MusicIcon width={13} height={13} className="text-neon-magenta" />
                )}
                <span>{t("audio.musicVolume")}</span>
              </button>
              <span className="font-bold tabular-nums text-neon-magenta">{musicPct}%</span>
            </div>
            <input
              type="range"
              tabIndex={blurOnInteract ? -1 : 0}
              min={0}
              max={100}
              step={1}
              aria-label={t("audio.musicVolume")}
              value={musicPct}
              onChange={(event) => music.setMusicVolume(Number(event.target.value) / 100)}
              onPointerUp={(event) => {
                if (blurOnInteract) event.currentTarget.blur();
              }}
              className="neon-range neon-range-magenta mt-1.5 block w-full"
            />
          </div>

          {/* SFX volume */}
          <div>
            <div className="flex items-center justify-between text-[10px] tracking-[0.18em]">
              <button
                type="button"
                tabIndex={blurOnInteract ? -1 : 0}
                onClick={wrapClick(() => {
                  music.toggleSfxMute();
                  onSfxChange?.();
                })}
                className="inline-flex cursor-pointer items-center gap-1.5 text-mist hover:text-white"
              >
                {sfxPct === 0 ? (
                  <SoundOffIcon width={13} height={13} className="text-mist/60" />
                ) : (
                  <SoundOnIcon width={13} height={13} className="text-neon-cyan" />
                )}
                <span>{t("audio.sfxVolume")}</span>
              </button>
              <span className="font-bold tabular-nums text-neon-cyan">{sfxPct}%</span>
            </div>
            <input
              type="range"
              tabIndex={blurOnInteract ? -1 : 0}
              min={0}
              max={100}
              step={1}
              aria-label={t("audio.sfxVolume")}
              value={sfxPct}
              onChange={(event) => {
                music.setSfxVolume(Number(event.target.value) / 100);
                onSfxChange?.();
              }}
              onPointerUp={(event) => {
                if (blurOnInteract) event.currentTarget.blur();
              }}
              className="neon-range mt-1.5 block w-full"
            />
          </div>
        </div>

        {/* Playlist selector toggle */}
        {totalTracks > 0 && (
          <div className="mt-3 border-t border-white/10 pt-2">
            <div className="flex items-center justify-between">
              <button
                type="button"
                tabIndex={blurOnInteract ? -1 : 0}
                onClick={wrapClick(() => setExpanded((prev) => !prev))}
                className="inline-flex cursor-pointer items-center gap-1.5 text-[10px] font-bold tracking-[0.18em] text-neon-cyan hover:text-white"
              >
                <span>{expanded ? "▾" : "▸"}</span>
                <span>{t("audio.playlistToggle", { enabled: enabledCount, total: totalTracks })}</span>
              </button>

              {enabledCount < totalTracks && (
                <button
                  type="button"
                  tabIndex={blurOnInteract ? -1 : 0}
                  onClick={wrapClick(() => music.selectAllTracks())}
                  className="cursor-pointer text-[9px] tracking-[0.18em] text-mist underline decoration-mist/50 underline-offset-2 hover:text-white"
                >
                  {t("audio.selectAll")}
                </button>
              )}
            </div>

            {expanded && (
              <ul className="thin-scroll mt-2 max-h-[168px] space-y-1 overflow-y-auto pr-0.5">
                {snapshot.tracks.map((track) => {
                  const checked = enabledSet.has(track.id);
                  const isCurrent = snapshot.currentTrack?.id === track.id && enabledCount > 0;
                  return (
                    <li
                      key={track.id}
                      className={cn(
                        "flex items-center gap-2 border px-2 py-1 text-[11px] transition",
                        isCurrent
                          ? "border-neon-magenta/70 bg-neon-magenta/12 text-white"
                          : "border-white/10 bg-white/[0.02] text-mist"
                      )}
                    >
                      <button
                        type="button"
                        tabIndex={blurOnInteract ? -1 : 0}
                        role="checkbox"
                        aria-checked={checked}
                        aria-label={t("audio.toggleTrackAria", { title: track.title })}
                        onClick={wrapClick(() => music.toggleTrackEnabled(track.id))}
                        className={cn(
                          "grid h-4 w-4 shrink-0 cursor-pointer place-items-center border text-[10px] font-black leading-none transition",
                          checked
                            ? "border-neon-lime bg-neon-lime/20 text-neon-lime"
                            : "border-white/25 bg-transparent text-transparent hover:border-white/50"
                        )}
                      >
                        ✓
                      </button>

                      <button
                        type="button"
                        tabIndex={blurOnInteract ? -1 : 0}
                        onClick={wrapClick(() => music.selectTrack(track.id))}
                        className={cn(
                          "flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-1.5 text-left hover:text-white",
                          !checked && "opacity-55"
                        )}
                      >
                        <span className="truncate">{track.title}</span>
                        {isCurrent && (
                          <span className="shrink-0 text-[10px] text-neon-magenta">
                            {snapshot.playing ? "♪" : "⏸"}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export const MusicPlayer = memo(MusicPlayerComponent);

