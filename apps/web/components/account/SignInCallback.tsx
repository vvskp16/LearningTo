"use client";
/**
 * Finishes a Google sign-in, then opens Home, where "Your garden is saved" and the reminders question are said once
 * (design-system "Bringing learners back"; review F3: other pages had no place to say it).
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Loading } from "@/components/app/States";
import { finishSignIn, signInFrom, signInStopped } from "@/lib/auth/account";
import { turnOff } from "@/lib/reminders/push";
import { btn } from "@/lib/ui";

export function SignInCallback() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return; // effects run twice in development; a code can be traded once
    ran.current = true;
    const params = new URL(window.location.href).searchParams;
    const code = params.get("code");
    const from = signInFrom();
    if (!code) {
      // Cancelled on Google's page, or an old link: nothing changed. Back to where they were, offer and all (F14).
      if (params.get("error") && from) {
        router.replace(signInStopped("Sign-in was cancelled. Your garden is just as it was.", from));
        return;
      }
      setError("That sign-in link has expired.");
      return;
    }
    finishSignIn(code)
      .then((done) => {
        if (done.deleted) {
          void turnOff(null).catch(() => undefined);
          router.replace("/?deleted=1");
          return;
        }
        // Back where they were, with the saved card there (acceptance B3, review N6).
        const kind = done.merged ? "merged" : done.newAccount ? "new" : "back";
        router.replace(`${from}${from.includes("?") ? "&" : "?"}saved=${kind}`);
      })
      .catch((e: unknown) => {
        const note = e instanceof Error ? e.message : "That sign-in didn't work. Try again.";
        router.replace(signInStopped(note, from));
      });
  }, [router]);
  return (
    <main className="page page-main">
      <h1 className="page-title">{error ? "Sign-in didn't finish" : "Saving your garden"}</h1>
      {error ? (
        <div className="card mt-6">
          <p role="status" className="text-ink-2">{error}</p>
          <Link href="/" className={`${btn.primary} mt-4 min-h-11`}>Back to your garden</Link>
        </div>
      ) : (
        <Loading label="Signing you in" />
      )}
    </main>
  );
}
