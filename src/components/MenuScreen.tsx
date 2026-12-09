import type { MusicSnapshot } from "../game/music";
import {
  ACCELERATION_RANGE,
  DEFAULT_GAME_SETTINGS,
  INITIAL_SPEED_RANGE,
  type GameSettings,
  type ScoreEntry
} from "../game/storage";
import { useI18n } from "../i18n";
import { MusicPlayer } from "./MusicPlayer";
import { ScoreTable } from "./ScoreTable";

interface MenuScreenProps {
  deckText: string;
  count: number;
  name: string;
  settings: GameSettings;
  musicSnapshot: MusicSnapshot;
  scores: ScoreEntry[];
  status: string;
  onDeckChange: (value: string) => void;
  onNameChange: (value: string) => void;
  onSettingsChange: (next: GameSettings) => void;
  onLocaleChange: (code: string) => void;
  onSfxChange: () => void;
  onStart: () => void;
  onSample: () => void;
  onClear: () => void;
}

export function MenuScreen({
  deckText,
  count,
  name,
  settings,
  musicSnapshot,
  scores,
  status,
  onDeckChange,
  onNameChange,
  onSettingsChange,
  onLocaleChange,
  onSfxChange,
  onStart,
  onSample,
  onClear
}: MenuScreenProps) {
  const { t, locale, locales } = useI18n();
  const ready = count > 0;
  const isDefaultSettings =
    settings.initialSpeed === DEFAULT_GAME_SETTINGS.initialSpeed &&
    settings.acceleration === DEFAULT_GAME_SETTINGS.acceleration;

  const howTo = [
    { key: "1", title: t("menu.howTo1Title"), text: t("menu.howTo1Text") },
    { key: "2", title: t("menu.howTo2Title"), text: t("menu.howTo2Text") },
    { key: "3", title: t("menu.howTo3Title"), text: t("menu.howTo3Text") }
  ];

  return (
    <div className="thin-scroll absolute inset-0 z-30 overflow-y-auto bg-ink/35 [-webkit-overflow-scrolling:touch]">
      <div className="mx-auto flex min-h-full w-full max-w-5xl items-center px-3 py-4 sm:px-6 sm:py-8">
        <div className="grid w-full gap-4 lg:grid-cols-[minmax(0,1fr)_330px]">
          <section className="anim-rise scanlines box-cyan relative border bg-panel/68 p-5 backdrop-blur-[2px] sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] tracking-[0.5em] text-neon-magenta text-glow-soft">漢字怪獣</div>
              <label className="flex items-center gap-2 text-[10px] tracking-[0.2em] text-mist">
                <span>{t("common.language")}</span>
                <select
                  aria-label={t("common.language")}
                  value={locale}
                  onChange={(event) => onLocaleChange(event.target.value)}
                  className="cursor-pointer rounded-none border border-neon-cyan/55 bg-[#02050c]/85 px-2 py-1 text-[11px] font-bold tracking-[0.06em] text-neon-cyan outline-none focus:border-neon-cyan focus:shadow-[0_0_8px_rgba(0,245,255,0.5)]"
                >
                  {locales.map((item) => (
                    <option key={item.code} value={item.code} className="bg-[#050a16] text-white">
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <h1 className="anim-glitch mt-2 text-[clamp(2.2rem,8vw,4.4rem)] font-black leading-[0.95] tracking-[0.03em]">
              <span className="text-neon-cyan text-glow">KANJI</span>
              <span className="text-neon-magenta text-glow">//</span>
              <span className="text-neon-lime text-glow">KAIJU</span>
            </h1>
            <p className="mt-3 text-[13px] leading-relaxed text-neon-lime sm:text-base">{t("menu.subtitle")}</p>

            <ul className="mt-5 grid gap-2 sm:grid-cols-3">
              {howTo.map((item) => (
                <li key={item.key} className="border border-white/10 bg-white/[0.03] p-2.5">
                  <div className="flex items-center gap-2 text-[11px] font-bold tracking-[0.2em] text-neon-cyan">
                    <span className="grid h-5 w-5 place-items-center border border-neon-cyan/60 text-[10px]">{item.key}</span>
                    {item.title}
                  </div>
                  <p className="mt-1.5 text-[11px] leading-snug text-mist">{item.text}</p>
                </li>
              ))}
            </ul>

            <label htmlFor="studyList" className="mt-5 flex items-end justify-between gap-3 text-[12px] tracking-[0.08em] text-[#dffcff]">
              <span>{t("menu.studyListLabel")}</span>
              <span className={ready ? "shrink-0 text-neon-lime" : "shrink-0 text-neon-red"}>
                {t("menu.kanjiCount", { count })}
              </span>
            </label>
            <textarea
              id="studyList"
              className="deck thin-scroll mt-2 block min-h-[200px] w-full resize-y select-text rounded-none border border-neon-lime/70 bg-[#02050c]/75 p-3.5 text-base leading-relaxed text-[#f4ffff] shadow-[inset_0_0_18px_rgba(184,255,50,0.07)] outline-none focus:border-neon-cyan focus:shadow-[0_0_10px_rgba(0,245,255,0.6),inset_0_0_18px_rgba(0,245,255,0.08)] sm:min-h-[230px]"
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              value={deckText}
              placeholder={t("menu.studyListPlaceholder")}
              onChange={(event) => onDeckChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                  event.preventDefault();
                  onStart();
                }
              }}
            />

            <div className="mt-4 border border-neon-cyan/35 bg-[#02050c]/65 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold tracking-[0.25em] text-neon-cyan">{t("menu.speedParamsTitle")}</span>
                {!isDefaultSettings && (
                  <button
                    type="button"
                    onClick={() => onSettingsChange({ ...DEFAULT_GAME_SETTINGS })}
                    className="cursor-pointer text-[10px] tracking-[0.18em] text-mist underline decoration-mist/50 underline-offset-4 hover:text-white"
                  >
                    {t("menu.resetDefault")}
                  </button>
                )}
              </div>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between text-[11px] tracking-[0.15em]">
                    <label htmlFor="initialSpeed" className="text-mist">
                      {t("menu.initialSpeedLabel")}
                    </label>
                    <span className="font-bold tabular-nums text-neon-cyan">{settings.initialSpeed.toFixed(1)}×</span>
                  </div>
                  <input
                    id="initialSpeed"
                    type="range"
                    min={INITIAL_SPEED_RANGE.min}
                    max={INITIAL_SPEED_RANGE.max}
                    step={INITIAL_SPEED_RANGE.step}
                    value={settings.initialSpeed}
                    onChange={(event) =>
                      onSettingsChange({
                        ...settings,
                        initialSpeed: Math.round(Number(event.target.value) * 10) / 10
                      })
                    }
                    className="neon-range mt-2 block w-full"
                  />
                  <div className="mt-1 flex justify-between text-[10px] text-mist/70">
                    <span>{t("menu.speedSlow")}</span>
                    <span>{t("menu.speedDefault")}</span>
                    <span>{t("menu.speedFast")}</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] tracking-[0.15em]">
                    <label htmlFor="acceleration" className="text-mist">
                      {t("menu.accelerationLabel")}
                    </label>
                    <span className="font-bold tabular-nums text-neon-lime">
                      {settings.acceleration === 0
                        ? t("menu.accelFixed")
                        : t("menu.accelPerLevel", { pct: Math.round(settings.acceleration * 100) })}
                    </span>
                  </div>
                  <input
                    id="acceleration"
                    type="range"
                    min={ACCELERATION_RANGE.min}
                    max={ACCELERATION_RANGE.max}
                    step={ACCELERATION_RANGE.step}
                    value={settings.acceleration}
                    onChange={(event) =>
                      onSettingsChange({
                        ...settings,
                        acceleration: Math.round(Number(event.target.value) * 100) / 100
                      })
                    }
                    className="neon-range neon-range-lime mt-2 block w-full"
                  />
                  <div className="mt-1 flex justify-between text-[10px] text-mist/70">
                    <span>{t("menu.accelMin")}</span>
                    <span>{t("menu.accelDefault")}</span>
                    <span>{t("menu.accelMax")}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button type="button" className="btn btn-primary pulse-cta max-sm:w-full disabled:opacity-40" onClick={onStart} disabled={!ready}>
                {t("menu.startButton")}
              </button>
              <button type="button" className="btn btn-secondary max-sm:flex-1" onClick={onSample}>
                {t("menu.sampleButton")}
              </button>
              <button type="button" className="btn btn-ghost max-sm:flex-1" onClick={onClear}>
                {t("menu.clearButton")}
              </button>
            </div>

            <p className="mt-4 text-[12px] leading-relaxed text-mist">
              {t("menu.formatPrefix")} <code className="text-neon-lime">{t("menu.formatExample")}</code>
              {t("menu.formatMiddle")} <code className="text-neon-lime">#</code> {t("menu.formatSuffix")}
            </p>
            <p className="min-h-[1.3em] pt-1 text-[12px] text-[#ff8cab]" aria-live="polite">
              {status || (!ready ? t("menu.errorEmptyList") : "")}
            </p>
          </section>

          <aside className="anim-rise box-lime flex flex-col gap-5 border bg-panel/68 p-5 backdrop-blur-[2px] [animation-delay:90ms] sm:p-6">
            <MusicPlayer snapshot={musicSnapshot} onSfxChange={onSfxChange} />

            <div>
              <h2 className="text-[12px] font-bold tracking-[0.3em] text-neon-lime text-glow-soft">{t("menu.highScoresTitle")}</h2>
              <div className="mt-3">
                <ScoreTable scores={scores} limit={6} />
              </div>
            </div>

            <div>
              <label htmlFor="playerName" className="text-[11px] tracking-[0.25em] text-mist">
                {t("menu.playerNameLabel")}
              </label>
              <input
                id="playerName"
                value={name}
                maxLength={12}
                spellCheck={false}
                autoComplete="off"
                onChange={(event) => onNameChange(event.target.value.toUpperCase())}
                className="mt-1.5 block w-full select-text rounded-none border border-neon-cyan/50 bg-[#02050c]/75 px-3 py-2.5 text-base tracking-[0.12em] text-neon-cyan outline-none focus:border-neon-cyan focus:shadow-[0_0_10px_rgba(0,245,255,0.5)]"
              />
            </div>

            <div className="border-t border-white/10 pt-4 text-[11px] leading-relaxed text-mist">
              <div className="mb-1.5 font-bold tracking-[0.25em] text-neon-cyan">{t("menu.controlsTitle")}</div>
              <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                <span className="text-white">{t("menu.ctrlLettersKey")}</span>
                <span>{t("menu.ctrlLettersDesc")}</span>
                <span className="text-white">{t("menu.ctrlEnterKey")}</span>
                <span>{t("menu.ctrlEnterDesc")}</span>
                <span className="text-white">{t("menu.ctrlSpaceKey")}</span>
                <span>{t("menu.ctrlSpaceDesc")}</span>
                <span className="text-white">{t("menu.ctrlBackKey")}</span>
                <span>{t("menu.ctrlBackDesc")}</span>
                <span className="text-white">{t("menu.ctrlEscKey")}</span>
                <span>{t("menu.ctrlEscDesc")}</span>
                <span className="text-white">{t("menu.ctrlTouchKey")}</span>
                <span>{t("menu.ctrlTouchDesc")}</span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
