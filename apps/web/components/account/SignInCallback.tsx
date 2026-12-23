"use client";
/** Finishes a Google sign-in, then returns the learner to where they were (design-system "Bringing learners back"). */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Loading } from "@/components/app/States";
import { finishSignIn } from "@/lib/auth/account";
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
    if (!code) {
      // Cancelled on Google's page, or an old link: nothing changed, the guest garden is as it was.
      setError(params.get("error") ? "Sign-in was cancelled. Your garden is just as it was." : "That sign-in link has expired.");
      return;
    }
    finishSignIn(code)
      .then(({ merged, newAccount, from }) => {
        const back = new URL(from.startsWith("/") ? from : "/", window.location.origin);
        back.searchParams.set("saved", merged ? "merged" : newAccount ? "new" : "back");
        router.replace(back.pathname + back.search);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "That sign-in didn't work. Try again."));
  }, [router]);
  return (
    <main className="page page-main">
      <h1 className="page-title">Saving your garden</h1>
      {error ? (
        <div className="card mt-6">
          <p role="alert" className="text-ink-2">{error}</p>
          <Link href="/" className={`${btn.primary} mt-4 min-h-11`}>Back to your garden</Link>
        </div>
      ) : (
        <Loading label="Signing you in" />
      )}
    </main>
  );
}
