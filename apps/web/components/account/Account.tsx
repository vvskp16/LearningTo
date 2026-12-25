"use client";
/**
 * Saving the garden and reminders (design-system "Bringing learners back", founder's decision 2026-12-23).
 *
 * Guest first: nothing here shows on a first visit. After the first sitting one calm offer appears in the
 * page; "Not now" is remembered and the offer then lives only in the account entry. The browser is asked
 * for notification permission only after the learner presses a reminders button.
 */
import { useEffect, useState } from "react";
import { currentAccount, dismissOffer, markOfferShown, markSittingEnded, offerOpenInTab, offerState, signInConfig, startGoogleSignIn, takeSignInNote } from "@/lib/auth/account";
import { permission, pushSupport, turnOff, turnOn, isOn, type PushSupport } from "@/lib/reminders/push";
import { nextReminderAt, reminderTime } from "@/lib/home/calm";
import { btn } from "@/lib/ui";

/** Whether sign-in is set up on this deployment. Null while the API is asked. */
export function useSignIn(): boolean | null {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    void signInConfig().then((c) => live && setEnabled(c.enabled));
    return () => {
      live = false;
    };
  }, []);
  return enabled;
}

/**
 * What signing in keeps, said where the learner decides (design-system "Bringing learners back"). Draft words
 * awaiting the founder's approval under India's DPDP Act, 2023.
 */
export const PRIVACY_LINE =
  "Google shares your name, email and picture with Supabase, our sign-in service. Delete it all from the menu.";

export function GoogleButton({ className = "" }: { className?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        disabled={busy}
        className={`${btn.secondary} min-h-11 ${className}`}
        onClick={async () => {
          if (busy) return;
          setBusy(true);
          setError(null);
          try {
            await startGoogleSignIn(window.location.pathname + window.location.search); // the page and its query (review N19)
          } catch (e) {
            setError(e instanceof Error ? e.message : "Couldn't start sign-in. Try again.");
            setBusy(false);
          }
        }}
      >
        {/* Google's own "G" mark, as its sign-in branding asks (developers.google.com/identity/branding-guidelines). */}
        <img src="/google-g.svg" alt="" width={18} height={18} className="mr-2 inline-block align-[-3px]" />
        Continue with Google
      </button>
      {error && <p role="alert" className="mt-1 text-sm text-attn">{error}</p>}
    </>
  );
}

/**
 * The one offer, shown once after the first sitting. `ready` says a sitting has ended (Learn) or that the
 * learner has some progress (Home). It renders nothing for a signed-in learner or once answered.
 */
export function SaveOffer({ ready }: { ready: boolean }) {
  const enabled = useSignIn();
  const [state, setState] = useState<"new" | "dismissed" | "done" | null>(null);
  useEffect(() => {
    setState(currentAccount() ? "done" : offerState());
  }, []);
  const showing = !!enabled && ready && state === "new";
  // Shown once: from the next page on, the offer lives only in the account entry (review F13).
  useEffect(() => {
    if (showing) markOfferShown();
  }, [showing]);
  if (!showing) return null;
  return (
    <section aria-labelledby="save-offer-h" className="card reveal">
      <h2 id="save-offer-h" className="font-display text-lg font-bold">Save your garden</h2>
      <p className="mt-1 text-sm text-ink-2">Open it on any device, with reminders.</p>
      <p className="mt-1 text-caption text-ink-3">{PRIVACY_LINE}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <GoogleButton />
        <button
          type="button"
          className={`${btn.quiet} min-h-11`}
          onClick={() => {
            dismissOffer();
            setState("dismissed");
          }}
        >
          Not now
        </button>
      </div>
    </section>
  );
}

/**
 * The one line a stopped sign-in leaves (cancelled, refused, a different Google account, a failed delete or
 * save), shown on whichever page it returned to, under the page's top, until the learner moves on or closes it
 * (review N10: it used to show only inside the save offer, so a failed delete came back silent).
 */
export function SignInNote({ path }: { path: string }) {
  const [note, setNote] = useState<{ text: string; at: string } | null>(null);
  useEffect(() => {
    const text = takeSignInNote();
    if (text) setNote({ text, at: path });
  }, [path]);
  const shown = !!note && note.at === path;
  // The status line is always in the page and only its words arrive, so screen readers announce them; OK sits
  // beside it, not inside (review N15). It stays in view while the page scrolls, as Learn opens at its foot
  // (review N14).
  return (
    <div className={shown ? "signin-note page pt-3" : "sr-only"}>
      <div className={shown ? "card flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink" : undefined}>
        <p role="status" className="min-w-0 flex-1">{shown ? note.text : ""}</p>
        {shown && (
          <button type="button" className={`${btn.quiet} min-h-11`} onClick={() => setNote(null)}>
            OK
          </button>
        )}
      </div>
    </div>
  );
}

const SUPPORT_LINE: Record<Exclude<PushSupport, "ok">, string> = {
  "ios-home-screen": "On iPhone, add LearningTo to your Home Screen first (Share, then Add to Home Screen), then open it from there.",
  unsupported: "This browser can't show reminders.",
  off: "",
};

/** On or Off for this device, in the account entry. A guest is asked to save the garden first. */
export function RemindersPlace({ learnerId }: { learnerId: string | null }) {
  const [support, setSupport] = useState<PushSupport>("unsupported");
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState<string | null>(null);
  const signedIn = currentAccount() !== null;
  useEffect(() => {
    const s = pushSupport();
    setSupport(s);
    if (s === "ok" && learnerId && signedIn) void isOn(learnerId).then(setOn).catch(() => setOn(false));
  }, [learnerId, signedIn]);
  if (support === "off") return null;
  if (!signedIn) {
    return (
      <p className="mt-1.5">
        Save your garden first to get reminders.
        {support === "ios-home-screen" ? ` ${IOS_GUEST}` : ""}
      </p>
    );
  }
  if (support !== "ok") return <p className="mt-1.5">{SUPPORT_LINE[support]}</p>;
  // Blocked in the browser: say how to allow them, with no button that can't work (review F15).
  if (permission() === "denied" && !on) {
    return (
      <div className="mt-1.5">
        <p>{BLOCKED}</p>
        <p className="mt-1">At most one a day, {reminderTime(nextReminderAt(Date.now(), Date.now()))}, only when a check is ready.</p>
      </div>
    );
  }
  return (
    <div className="mt-1.5">
      <p>
        Reminders on this device: <span className="font-medium text-ink">{on === null ? "…" : on ? "On" : "Off"}</span>{" "}
        <button
          type="button"
          className={btn.quiet}
          disabled={busy || on === null || !learnerId}
          onClick={async () => {
            if (busy || !learnerId) return;
            setBusy(true);
            setLine(null);
            try {
              if (on) {
                await turnOff(learnerId);
                setOn(false);
              } else if ((await turnOn(learnerId)) === "on") {
                setOn(true);
              } else {
                setLine(BLOCKED);
              }
            } catch (e) {
              setLine(e instanceof Error ? e.message : "Couldn't change reminders. Try again.");
            } finally {
              setBusy(false);
            }
          }}
        >
          {on ? "Turn off" : "Turn on"}
        </button>
      </p>
      <p className="mt-1">At most one a day, {reminderTime(nextReminderAt(Date.now(), Date.now()))}, only when a check is ready.</p>
      {line && <p role="status" className="mt-1">{line}</p>}
    </div>
  );
}

/** A Home Screen copy on iPhone keeps its own storage, so a guest garden must be saved first (review F19). */
const IOS_GUEST =
  "Then add LearningTo to your Home Screen (Share, then Add to Home Screen) and sign in there: a Home Screen copy starts with an empty garden until you do.";

const BLOCKED = "Your browser has blocked notifications for this site. Allow them in the site settings (the icon left of the address), then turn reminders on here.";

/**
 * Asked once, right after signing in: "Remind me Thursday when this is due?". The browser is asked only
 * after the learner presses Remind me.
 */
/** Whether the reminders question can be asked in this browser (it renders a button, not only a line). */
export function canAskReminders(): boolean {
  return pushSupport() === "ok" && permission() !== "denied";
}

export function RemindersQuestion({ learnerId, day, onDone }: { learnerId: string; day: string | null; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState<string | null>(null);
  const support = pushSupport();
  if (support === "off" || support === "unsupported") return null;
  if (support === "ios-home-screen") return <p className="text-sm text-ink-2">{SUPPORT_LINE["ios-home-screen"]}</p>;
  if (permission() === "denied") return <p className="text-sm text-ink-2">{BLOCKED}</p>;
  return (
    <div className="text-sm text-ink-2">
      <p className="font-medium text-ink">{day ? `Remind me ${day} when this is due?` : "Remind me when a check is ready?"}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          className={`${btn.secondary} min-h-11`}
          disabled={busy}
          onClick={async () => {
            if (busy) return;
            setBusy(true);
            try {
              const result = await turnOn(learnerId);
              if (result === "on") onDone();
              else setLine(BLOCKED);
            } catch (e) {
              setLine(e instanceof Error ? e.message : "Couldn't turn reminders on. Try again.");
            } finally {
              setBusy(false);
            }
          }}
        >
          Remind me
        </button>
        <button type="button" className={`${btn.quiet} min-h-11`} onClick={onDone}>Not now</button>
      </div>
      {line && <p role="status" className="mt-1">{line}</p>}
    </div>
  );
}

/** In Learn: the offer appears once the learner ends a sitting (Stop here), beside the conversation. */
export function LearnSaveOffer() {
  const [ended, setEnded] = useState(false);
  useEffect(() => {
    // Shown in this tab already: a reload or a cancelled sign-in keeps it (review N5, F14).
    if (offerOpenInTab()) setEnded(true);
    const end = () => {
      markSittingEnded();
      setEnded(true);
    };
    window.addEventListener("learningto:sitting-ended", end);
    return () => window.removeEventListener("learningto:sitting-ended", end);
  }, []);
  return <SaveOffer ready={ended} />;
}

/**
 * Delete the account and its garden on every device, after one plain warning and a fresh Google sign-in to the
 * same account (review F6), as sites ask for a password again before deleting an account.
 */
export function DeleteAccount({ learnerId }: { learnerId: string | null }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!learnerId) return null;
  if (!asking) {
    return (
      <button type="button" className={`${btn.quiet} mt-1.5 min-h-6`} onClick={() => setAsking(true)}>
        Delete my account and garden
      </button>
    );
  }
  return (
    <div className="mt-2 rounded-md bg-sunk p-2.5">
      <p className="text-ink">This deletes your garden and your sign-in on every device. It can&apos;t be undone. To confirm, you&apos;ll sign in with Google once more.</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
        <button type="button" className={`${btn.secondary} min-h-11`} onClick={() => setAsking(false)}>Keep it</button>
        <button
          type="button"
          className={`${btn.quiet} min-h-11`}
          disabled={busy}
          onClick={async () => {
            if (busy) return;
            setBusy(true);
            setError(null);
            try {
              await startGoogleSignIn(window.location.pathname, "delete");
            } catch (e) {
              setError(e instanceof Error ? e.message : "Couldn't start sign-in. Try again.");
              setBusy(false);
            }
          }}
        >
          Delete everything
        </button>
      </div>
      {error && <p role="alert" className="mt-1 text-attn">{error}</p>}
    </div>
  );
}
