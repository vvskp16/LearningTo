"use client";
import { useEffect, useRef } from "react";
import { afterLayout } from "./reveal";

/** The id of the task heading, which the skip link in the header points at. */
export const TASK_HEADING_ID = "task-h";

/**
 * When a new problem appears, put focus on its heading so the next Tab reaches the choices instead of
 * starting again from the top of the page. Feedback on the same problem (a wrong pick, help opening,
 * a result) keeps its own focus target, so this runs once per problem.
 */
export function useTaskFocus(itemId: string | null) {
  const focused = useRef<string | null>(null);
  useEffect(() => {
    if (!itemId || focused.current === itemId) return;
    focused.current = itemId;
    afterLayout(() => {
      document.getElementById(TASK_HEADING_ID)?.focus({ preventScroll: true });
    });
  }, [itemId]);
}
