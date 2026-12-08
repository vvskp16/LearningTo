"use client";
/**
 * The learner's id lives in this browser. There are no accounts in the pilot:
 * the id is an unguessable token, and clearing site data starts a new garden.
 * A garden link (/?garden=<id>) opens the same garden in another browser.
 */
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "./client";

const KEY = "learningto.learner";
const ID = /^[0-9a-f]{32}$/;

export function localZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/** The link that opens this garden anywhere. Whoever has it can use the garden. */
export function gardenLink(id: string): string {
  return `${window.location.origin}/?garden=${id}`;
}

// One creation at a time, even if effects run twice or several pages mount at once.
let creating: Promise<string> | null = null;

function createOnce(): Promise<string> {
  creating ??= api
    .createLearner(localZone())
    .then(({ id }) => {
      localStorage.setItem(KEY, id);
      return id;
    })
    .finally(() => {
      creating = null;
    });
  return creating;
}

// Read the address bar once per page load, even when effects run twice.
let adopting: Promise<string | null> | null = null;
const adoptOnce = () => (adopting ??= adoptLinked());

/** Take a garden link from the address bar, if it names a garden that exists. */
async function adoptLinked(): Promise<string | null> {
  const url = new URL(window.location.href);
  const linked = url.searchParams.get("garden");
  if (!linked) return null;
  url.searchParams.delete("garden");
  window.history.replaceState(window.history.state, "", url);
  if (!ID.test(linked)) return null;
  try {
    await api.garden(linked);
  } catch {
    return null; // a stale or mistyped link never replaces the garden kept here
  }
  localStorage.setItem(KEY, linked);
  return linked;
}

export function useLearner(): { learnerId: string | null; error: string | null; reset: () => void } {
  const [learnerId, setLearnerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const create = useCallback(async () => {
    try {
      setLearnerId(await createOnce());
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong.");
    }
  }, []);

  useEffect(() => {
    let live = true;
    void (async () => {
      const linked = await adoptOnce();
      if (!live) return;
      const saved = linked ?? localStorage.getItem(KEY);
      if (saved) setLearnerId(saved);
      else void create();
    })();
    return () => {
      live = false;
    };
  }, [create]);

  const reset = useCallback(() => {
    localStorage.removeItem(KEY);
    setLearnerId(null);
    void create();
  }, [create]);

  return { learnerId, error, reset };
}

/** If the saved learner vanished (fresh database), start a new one. */
export function isMissingLearner(e: unknown): boolean {
  return e instanceof ApiError && e.status === 404 && e.code === null;
}
