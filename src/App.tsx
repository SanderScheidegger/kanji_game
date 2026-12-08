import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Banners } from "./components/Banners";
import { GameOverScreen, type RunResult } from "./components/GameOverScreen";
import { Hud } from "./components/Hud";
import { InputPanel } from "./components/InputPanel";
import { MenuScreen } from "./components/MenuScreen";
import { PauseScreen } from "./components/PauseScreen";
import { sfx } from "./game/audio";
import { SAMPLE_DECK, parseStudyList } from "./game/deck";
import {
  DEFAULT_MAX_POWER_CHARGES,
  INITIAL_POWER_CHARGES,
  KanjiEngine,
  MAX_LIVES,
  type HudSnapshot,
  type RunSummary
} from "./game/engine";
import {
  addScore,
  loadBest,
  loadDeckText,
  loadGameSettings,
  loadKeyboardPref,
  loadMuted,
  loadName,
  loadScores,
  saveDeckText,
  saveGameSettings,
  saveKeyboardPref,
  saveMuted,
  saveName,
  type GameSettings,
  type ScoreEntry
} from "./game/storage";
import { cn } from "./utils/cn";

const isTouchDevice = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;

const INITIAL_HUD: HudSnapshot = {
  phase: "menu",
  score: 0,
  best: 0,
  newRecord: false,
  lives: MAX_LIVES,
  combo: 0,
  level: 1,
  levelProgress: 0,
  kills: 0,
  wrong: 0,
  typed: "",
  typedState: "empty",
  powerCharges: INITIAL_POWER_CHARGES,
  maxPowerCharges: DEFAULT_MAX_POWER_CHARGES,
  powerProgress: 0,
  toast: null,
  correction: null,
  muted: false
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const shakeRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<KanjiEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [deckText, setDeckText] = useState(() => loadDeckText() ?? SAMPLE_DECK);
  const [name, setName] = useState(loadName);
  const [settings, setSettings] = useState<GameSettings>(loadGameSettings);
  const [scores, setScores] = useState<ScoreEntry[]>(loadScores);
  const [run, setRun] = useState<RunResult | null>(null);
  const [status, setStatus] = useState("");
  const [touch] = useState(isTouchDevice);
  const [osk, setOsk] = useState(() => loadKeyboardPref() ?? isTouchDevice());

  const nameRef = useRef(name);
  useEffect(() => {
    nameRef.current = name;
  }, [name]);

  const entries = useMemo(() => parseStudyList(deckText), [deckText]);
  const needsDigits = useMemo(() => entries.some((entry) => entry.answers.some((answer) => /\d/.test(answer))), [entries]);

  /* ----------------------------- engine ----------------------------- */

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;

    sfx.setMuted(loadMuted());

    const handleGameOver = (summary: RunSummary) => {
      const previousBest = loadBest();
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      if (summary.score > 0) {
        const entry: ScoreEntry = {
          id,
          name: nameRef.current.trim() || "JOGADOR",
          score: summary.score,
          kills: summary.kills,
          combo: summary.bestCombo,
          level: summary.level,
          accuracy: summary.accuracy,
          seconds: summary.seconds,
          date: Date.now()
        };
        const result = addScore(entry);
        setScores(result.scores);
        setRun({ summary, rank: result.rank, id, isRecord: summary.score > previousBest });
        engineRef.current?.setBest(summary.score);
        if (summary.score > previousBest) sfx.record();
      } else {
        setRun({ summary, rank: 0, id: null, isRecord: false });
      }
    };

    const engine = new KanjiEngine({
      canvas,
      shakeEl: shakeRef.current,
      best: loadBest(),
      onChange: setHud,
      onGameOver: handleGameOver
    });
    engineRef.current = engine;

    const observer = new ResizeObserver((observed) => {
      const rect = observed[0]?.contentRect;
      if (rect) engine.resize(rect.width, rect.height);
    });
    observer.observe(stage);
    const rect = stage.getBoundingClientRect();
    engine.resize(rect.width, rect.height);
    engine.forceEmit();

    const unlock = () => sfx.unlock();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });

    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      observer.disconnect();
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  /* ----------------------------- actions ---------------------------- */

  const handleDeckChange = useCallback((value: string) => {
    setDeckText(value);
    saveDeckText(value);
    setStatus("");
  }, []);

  const handleNameChange = useCallback((value: string) => {
    setName(value);
    saveName(value);
  }, []);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    saveGameSettings(next);
    engineRef.current?.setConfig(next);
  }, []);

  const startGame = useCallback(() => {
    if (!entries.length) {
      setStatus("Nenhuma linha válida encontrada. Use: 水 = água, agua");
      return;
    }
    saveDeckText(deckText);
    saveGameSettings(settings);
    setStatus("");
    setRun(null);
    sfx.unlock();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    engineRef.current?.startGame(entries, settings);
  }, [entries, deckText, settings]);

  const loadSample = useCallback(() => {
    setDeckText(SAMPLE_DECK);
    saveDeckText(SAMPLE_DECK);
    setStatus("Lista de exemplo carregada.");
  }, []);

  const clearDeck = useCallback(() => {
    setDeckText("");
    saveDeckText("");
    setStatus("Lista removida deste navegador.");
  }, []);

  const restart = useCallback(() => engineRef.current?.restart(), []);
  const toMenu = useCallback(() => engineRef.current?.toMenu(), []);
  const resume = useCallback(() => engineRef.current?.resume(), []);
  const pause = useCallback(() => engineRef.current?.pause(), []);

  const toggleMute = useCallback(() => {
    const next = !sfx.isMuted();
    saveMuted(next);
    engineRef.current?.setMuted(next);
  }, []);

  const toggleOsk = useCallback(() => {
    setOsk((current) => {
      saveKeyboardPref(!current);
      return !current;
    });
  }, []);

  const onChar = useCallback((char: string) => engineRef.current?.typeChar(char), []);
  const onBackspace = useCallback(() => engineRef.current?.backspace(), []);
  const onClear = useCallback(() => engineRef.current?.clearTyped(), []);
  const onSuperpower = useCallback(() => engineRef.current?.useSuperpower(), []);

  /* ------------------------------ view ------------------------------ */

  const inMenu = hud.phase === "menu";

  return (
    <div className="fixed inset-x-0 top-0 h-dvh overflow-hidden bg-ink">
      <div ref={shakeRef} className="flex h-full touch-none select-none flex-col will-change-transform">
        <div ref={stageRef} className="relative min-h-0 flex-1 overflow-hidden">
          <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full outline-none" aria-label="Jogo de digitação de kanji" />
          {!inMenu && (
            <Hud
              hud={hud}
              osk={osk}
              onToggleOsk={toggleOsk}
              onToggleMute={toggleMute}
              onPause={pause}
              onSuperpower={onSuperpower}
            />
          )}
          <div className={cn("pointer-events-none absolute inset-0 z-10", hud.phase !== "playing" && "invisible")}>
            <Banners toast={hud.toast} correction={hud.correction} />
          </div>
        </div>

        <InputPanel
          typed={hud.typed}
          typedState={hud.typedState}
          wrong={hud.wrong}
          powerCharges={hud.powerCharges}
          maxPowerCharges={hud.maxPowerCharges}
          osk={osk}
          digits={needsDigits}
          hidden={inMenu}
          onChar={onChar}
          onBackspace={onBackspace}
          onClear={onClear}
          onSuperpower={onSuperpower}
        />
      </div>

      {inMenu && (
        <MenuScreen
          deckText={deckText}
          count={entries.length}
          name={name}
          settings={settings}
          scores={scores}
          status={status}
          onDeckChange={handleDeckChange}
          onNameChange={handleNameChange}
          onSettingsChange={handleSettingsChange}
          onStart={startGame}
          onSample={loadSample}
          onClear={clearDeck}
        />
      )}

      {hud.phase === "paused" && (
        <PauseScreen
          score={hud.score}
          level={hud.level}
          combo={hud.combo}
          muted={hud.muted}
          onResume={resume}
          onRestart={restart}
          onMenu={toMenu}
          onToggleMute={toggleMute}
        />
      )}

      {hud.phase === "over" && <GameOverScreen run={run} scores={scores} touch={touch} onRestart={restart} onMenu={toMenu} />}
    </div>
  );
}
