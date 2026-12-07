"use client";
/**
 * The learner's id lives in this browser. There are no accounts in the pilot:
 * the id is an unguessable token, and clearing site data starts a new garden.
 */
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "./client";

const KEY = "learningto.learner";

// One creation at a time, even if effects run twice or several pages mount at once.
let creating: Promise<string> | null = null;

function createOnce(): Promise<string> {
  creating ??= api
    .createLearner()
    .then(({ id }) => {
      localStorage.setItem(KEY, id);
      return id;
    })
    .finally(() => {
      creating = null;
    });
  return creating;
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
    const saved = localStorage.getItem(KEY);
    if (saved) setLearnerId(saved);
    else void create();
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
