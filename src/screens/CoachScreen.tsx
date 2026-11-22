import { useRef, useState } from "react";
import type { FirebaseApp } from "firebase/app";
import type { Firestore } from "firebase/firestore";
import type { ExtraExercise, Profile } from "../data/settings";
import { useCoachTurn } from "../coach/useCoachTurn";

export default function CoachScreen({
  db,
  uid,
  app,
  profile,
  extraExercises,
  onSaveProfile,
}: {
  db: Firestore;
  uid: string;
  app: FirebaseApp;
  profile?: Profile | Pick<Profile, "extraExercises"> | null;
  extraExercises?: ExtraExercise[];
  onSaveProfile?: (profile: Profile) => Promise<void> | void;
}) {
  const turn = useCoachTurn({
    db,
    uid,
    app,
    profile,
    extraExercises,
    onSaveProfile,
  });
  const [emptyError, setEmptyError] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <section aria-label="AI coach">
      <header className="screenHeader">
        <p className="screenKicker">GROUNDED GUIDANCE</p>
        <h2 className="workoutName">AI COACH</h2>
        <p className="screenIntro">
          Answers come from your recorded workouts only — the coach never invents history.
        </p>
      </header>

      {turn.historyError && (
        <div className="alertBanner" role="alert">
          <p>{turn.historyError}</p>
          <button type="button" className="secondaryButton" onClick={() => void turn.retryHistory()}>
            Retry history
          </button>
        </div>
      )}
      {turn.error && <p className="alertBanner" role="alert">{turn.error}</p>}

      {turn.historyLoading && (
        <p className="statusPill status-neutral" role="status">
          <span className="statusGlyph" aria-hidden="true">⋯</span>
          Loading workout history…
        </p>
      )}
      {!turn.historyLoading && turn.facts && (
        <p className="statusPill status-ok" role="status">
          <span className="statusGlyph" aria-hidden="true">✓</span>
          Workout history ready.
        </p>
      )}

      <div className="chatLog" role="log" aria-label="Conversation">
        {turn.messages.map((message, index) => (
          <p key={index} className={message.role === "user" ? "chatUser" : "chatCoach"}>
            {message.role === "model" && message.diagnostic && (
              <>
                <span className="chatFallback">
                  Coach unavailable — answer computed from your recorded data.
                </span>
                <span className="chatFallbackDetail">{message.diagnostic.detail}</span>
                <span className="chatErrorCode">
                  Error code: {message.diagnostic.code ?? "unknown"}
                  {message.diagnostic.hint ? ` — ${message.diagnostic.hint}` : ""}
                </span>
              </>
            )}
            {message.text}
          </p>
        ))}
        {turn.busy && <p className="chatCoach">Thinking…</p>}
      </div>

      <div className="quickRow">
        {turn.chips.map((chip) => (
          <button
            key={chip.label}
            type="button"
            className="quickChip"
            onClick={() => {
              setEmptyError(false);
              void turn.send(chip.message);
            }}
            disabled={turn.busy || turn.historyLoading}
          >
            {chip.label}
          </button>
        ))}
      </div>

      <form
        className="chatForm"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!turn.draft.trim()) {
            setEmptyError(true);
            inputRef.current?.focus();
            return;
          }
          setEmptyError(false);
          void turn.send(turn.draft);
        }}
      >
        <input
          ref={inputRef}
          type="text"
          aria-label="Ask the coach"
          aria-invalid={emptyError ? "true" : "false"}
          aria-describedby={emptyError ? "coach-input-error" : undefined}
          placeholder="Ask about your training…"
          value={turn.draft}
          onChange={(event) => {
            if (emptyError && event.target.value.trim()) setEmptyError(false);
            turn.setDraft(event.target.value);
          }}
        />
        <button type="submit" disabled={turn.busy || !turn.draft.trim()}>
          SEND
        </button>
      </form>
      {emptyError && (
        <p id="coach-input-error" className="fieldError" role="status" aria-live="polite">
          Enter a question before sending.
        </p>
      )}
    </section>
  );
}
