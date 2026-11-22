import { useState } from "react";
import type { ExerciseSession, WorkoutSession, WorkoutSet } from "../domain/session";
import type { WorkoutTemplate } from "../domain/templates";
import RecommendationCard from "../coach/RecommendationCard";
import type { Recommendation } from "../coach/progression";
import RestTimer from "../workout/RestTimer";
import type { SyncState } from "../data/useSyncStatus";
import type { LoggedSet } from "../workout/summary";

interface Props {
  template: WorkoutTemplate;
  session: WorkoutSession;
  exercises: ExerciseSession[];
  sets?: LoggedSet[];
  previousReps?: Record<string, number[]>;
  syncState: SyncState;
  error: string | null;
  onPatchExercise: (exerciseKey: string, patch: Partial<ExerciseSession>) => void;
  onPatchSession: (patch: Partial<WorkoutSession>) => void;
  onLogSet: (exerciseKey: string, set: WorkoutSet) => void;
  onFinish: () => void;
  restSeconds?: number;
  increments?: Record<string, number>;
  recommendations?: Record<string, { recommendation: Recommendation; reason: string }>;
  onDecide?: (
    exerciseKey: string,
    decision: { accepted: boolean; finalWeightChosen: number | null },
  ) => void;
}

const SYNC_LABEL: Record<SyncState, string> = {
  saved: "SAVED",
  syncing: "SYNCING",
  offline: "OFFLINE",
};

const SYNC_GLYPH: Record<SyncState, string> = {
  saved: "✓",
  syncing: "↻",
  offline: "⊘",
};

export default function WorkoutScreen(props: Props) {
  const [resting, setResting] = useState<string | null>(null);
  const sortedExercises = [...props.exercises].sort((a, b) => a.exerciseOrder - b.exerciseOrder);
  const done = sortedExercises.filter((e) => e.completed).length;

  return (
    <section aria-label="Active workout">
      <header className="workoutHeader">
        <div className="workoutHeaderTop">
          <h2 className="workoutName">{props.template.name.toUpperCase()}</h2>
          <span className={`syncBadge sync-${props.syncState}`} aria-live="polite">
            <span className="statusGlyph" aria-hidden="true">{SYNC_GLYPH[props.syncState]}</span>
            {SYNC_LABEL[props.syncState]}
          </span>
        </div>
        <p className="progressLine">
          {done} of {sortedExercises.length} complete
        </p>
        <progress
          className="workoutProgress"
          max={sortedExercises.length}
          value={done}
          aria-label="Workout completion"
        />
      </header>
      {props.error && <p className="alertBanner" role="alert">{props.error}</p>}
      {resting && (
        <RestTimer defaultSeconds={props.restSeconds} onSkip={() => setResting(null)} />
      )}
      <ul className="cardList">
        {sortedExercises.map((e) => {
          const templateExercise = props.template.exercises.find((t) => t.key === e.exerciseKey);
          if (!templateExercise) return null;
          return (
            <ExerciseCard
              key={e.exerciseKey}
              exercise={e}
              templateExercise={templateExercise}
              exerciseSets={props.sets?.filter((s) => s.exerciseKey === e.exerciseKey)}
              previousReps={props.previousReps?.[e.exerciseKey]}
              onPatch={(patch) => props.onPatchExercise(e.exerciseKey, patch)}
              onLogSet={(set) => props.onLogSet(e.exerciseKey, set)}
              onSetLogged={() => setResting(e.exerciseKey)}
              suggestion={props.recommendations?.[e.exerciseKey]}
              increment={props.increments?.[e.exerciseKey]}
              onDecide={(d) => props.onDecide?.(e.exerciseKey, d)}
            />
          );
        })}
      </ul>
      <button type="button" className="primaryButton" onClick={props.onFinish}>
        FINISH WORKOUT
      </button>
    </section>
  );
}

function ExerciseCard(props: {
  exercise: ExerciseSession;
  templateExercise: WorkoutTemplate["exercises"][number];
  exerciseSets?: LoggedSet[];
  previousReps?: number[];
  onPatch: (patch: Partial<ExerciseSession>) => void;
  onLogSet: (set: WorkoutSet) => void;
  onSetLogged: () => void;
  increment?: number;
  suggestion?: { recommendation: Recommendation; reason: string };
  onDecide?: (decision: { accepted: boolean; finalWeightChosen: number | null }) => void;
}) {
  const { exercise: e, templateExercise: t } = props;
  const isResistance = t.kind === "resistance";
  const step = props.increment ?? 5;
  const unit = (e.weightUnit ?? "lb").toUpperCase();
  const [repInputs, setRepInputs] = useState<Record<number, string>>({});
  const [appliedReps, setAppliedReps] = useState<number | null>(null);
  const [weightError, setWeightError] = useState<string | null>(null);
  const [repErrors, setRepErrors] = useState<Record<number, string | null>>({});
  const weightErrorId = `${e.exerciseKey}-weight-error`;
  const lastReps =
    props.previousReps && props.previousReps.length > 0
      ? props.previousReps
      : (props.suggestion?.recommendation.previousReps ?? []);

  return (
    <li className={`exerciseCard${e.completed ? " isComplete" : ""}`}>
      <div className="cardTop">
        <span className="exerciseName">{t.name}</span>
        <span className="exerciseTarget">
          {t.targetSets
            ? `${t.targetSets} × ${t.targetRepsMin}${t.targetRepsMax !== t.targetRepsMin ? `–${t.targetRepsMax}` : ""} @ ${e.weightUsed ?? 0} ${(e.weightUnit ?? "lb").toUpperCase()}`
            : `${t.durationMinutes} min`}
        </span>
      </div>
      <p className="tip">{t.tip}</p>
      {isResistance && (
        <>
          <p className="lastTime">
            LAST:{" "}
            {e.previousWeight !== null
              ? `${e.previousWeight} ${unit}${lastReps.length > 0 ? ` · ${lastReps.join(", ")} REPS` : ""}`
              : "—"}
          </p>
          <div className="weightRow" role="group" aria-label="Today's weight">
            <button
              type="button"
              aria-label="Decrease weight"
              onClick={() => {
                setWeightError(null);
                props.onPatch({ weightUsed: Math.max(0, (e.weightUsed ?? 0) - step) });
              }}
            >
              −
            </button>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={2000}
              aria-label={`Today's weight in ${unit.toLowerCase()}`}
              aria-invalid={weightError ? "true" : "false"}
              aria-describedby={weightError ? weightErrorId : undefined}
              value={e.weightUsed ?? 0}
              onChange={(ev) => {
                const raw = Number(ev.target.value);
                if (Number.isNaN(raw) || raw < 0 || raw > 2000) {
                  setWeightError(`Enter a weight between 0 and 2000 ${unit.toLowerCase()}.`);
                } else {
                  setWeightError(null);
                }
                props.onPatch({
                  weightUsed: Math.min(2000, Math.max(0, Number(ev.target.value) || 0)),
                });
              }}
            />
            <span aria-hidden="true">{unit}</span>
            <button
              type="button"
              aria-label="Increase weight"
              onClick={() => {
                setWeightError(null);
                props.onPatch({ weightUsed: Math.min(2000, (e.weightUsed ?? 0) + step) });
              }}
            >
              +
            </button>
          </div>
          {weightError && (
            <p id={weightErrorId} className="fieldError" role="status" aria-live="polite">
              {weightError}
            </p>
          )}
          {Array.from({ length: e.targetSets ?? 0 }, (_, i) => {
            const setNum = i + 1;
            const repErrorId = `${e.exerciseKey}-set-${setNum}-error`;
            const repErr = repErrors[setNum] ?? null;
            const loggedSet = props.exerciseSets?.find((s) => s.setNumber === setNum);
            const lastRep = lastReps[i] ?? lastReps[lastReps.length - 1];
            const fallbackValue =
              appliedReps !== null
                ? String(appliedReps)
                : loggedSet !== undefined
                  ? String(loggedSet.reps)
                  : typeof lastRep === "number"
                    ? String(lastRep)
                    : "";
            const inputValue = repInputs[setNum] !== undefined ? repInputs[setNum] : fallbackValue;
            return (
              <div key={i} className="fieldBlock">
                <label className="setRow">
                  SET {setNum}
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={200}
                    aria-label={`Set ${setNum} reps`}
                    aria-invalid={repErr ? "true" : "false"}
                    aria-describedby={repErr ? repErrorId : undefined}
                    value={inputValue}
                    onChange={(ev) => {
                      const raw = ev.target.value;
                      const parsed = Number(raw);
                      setRepInputs((prev) => ({ ...prev, [setNum]: raw }));
                      setRepErrors((prev) => ({
                        ...prev,
                        [setNum]:
                          raw !== "" && (Number.isNaN(parsed) || parsed < 0 || parsed > 200)
                            ? "Enter reps between 0 and 200."
                            : null,
                      }));
                      props.onLogSet({
                        setNumber: setNum,
                        weight: e.weightUsed ?? 0,
                        reps: Number(raw) || 0,
                        completed: true,
                        createdAt: new Date(),
                      });
                      props.onSetLogged();
                    }}
                  />
                  reps
                </label>
                {repErr && (
                  <p id={repErrorId} className="fieldError" role="status" aria-live="polite">
                    {repErr}
                  </p>
                )}
              </div>
            );
          })}
        </>
      )}
      <div className="feelRow" role="group" aria-label="How did it feel?">
        {(["easy", "good", "hard"] as const).map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={e.difficulty === d}
            onClick={() => props.onPatch({ difficulty: d })}
          >
            {d.toUpperCase()}
          </button>
        ))}
      </div>
      <div className="feelRow" role="group" aria-label="Pain or discomfort?">
        {(["none", "mild", "stopped"] as const).map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={e.painStatus === p}
            onClick={() => props.onPatch({ painStatus: p })}
          >
            {p.toUpperCase()}
          </button>
        ))}
      </div>
      {props.suggestion && props.onDecide && (
        <RecommendationCard
          recommendation={props.suggestion.recommendation}
          reason={props.suggestion.reason}
          onUse={(w) => {
            props.onPatch({ weightUsed: w });
            if (typeof props.suggestion?.recommendation.suggestedReps === "number") {
              setAppliedReps(props.suggestion.recommendation.suggestedReps);
              setRepInputs({});
            }
            props.onDecide?.({ accepted: true, finalWeightChosen: w });
          }}
          onKeep={() =>
            props.onDecide?.({ accepted: false, finalWeightChosen: e.weightUsed })
          }
          onChooseOther={() =>
            props.onDecide?.({ accepted: false, finalWeightChosen: null })
          }
        />
      )}
      <button
        type="button"
        className="primaryButton exerciseCompleteButton"
        aria-pressed={e.completed}
        onClick={() => props.onPatch({ completed: !e.completed })}
      >
        {e.completed ? "COMPLETED ✓" : "COMPLETE EXERCISE"}
      </button>
    </li>
  );
}
