"use client";

import { A2uiSurface, createComponentImplementation } from "@a2ui/react";
import { Catalog, MessageProcessor } from "@a2ui/web_core";
import { CommonSchemas } from "@a2ui/web_core/v1_0";
import { createContext, Fragment, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { z } from "zod";
import { Staff } from "@/components/music/Staff";
import { catalogId, exerciseAction, helpRung, type ExerciseAction, type ExerciseFrame } from "@/lib/api/workbench";
import { btn } from "@/lib/ui";
import { Choices } from "./Choices";
import { HelpLadder } from "./HelpLadder";
import { TASK_HEADING_ID } from "./useTaskFocus";

const Interaction = createContext<{
  busy: boolean;
  feedback?: ReactNode;
  focusHint?: boolean;
  /** Where this check sits in the session, such as "1 of 3". */
  position?: string;
}>({ busy: false });

const stack = createComponentImplementation({
  name: "Stack",
  schema: z.object({ children: CommonSchemas.ChildList }).strict(),
}, ({ props, buildChild }) => (
  <div>{props.children.map((child) => {
    const { id, basePath } = typeof child === "string" ? { id: child, basePath: undefined } : child;
    return <Fragment key={`${id}:${basePath ?? ""}`}>{buildChild(id, basePath)}</Fragment>;
  })}</div>
));

const prompt = createComponentImplementation({
  name: "ExercisePrompt",
  schema: z.object({
    text: CommonSchemas.DynamicString,
    context: z.string(),
    mode: z.enum(["practice", "check"]),
  }).strict(),
}, function ExercisePrompt({ props }) {
  const { position } = useContext(Interaction);
  const isCheck = props.mode === "check";
  return (
    <div className={`rounded-t-lg border-b border-rule px-4 py-3 sm:px-5 sm:py-4 md:px-6 ${isCheck ? "bg-deck text-on-deck" : ""}`}>
      <p className={`flex flex-wrap gap-x-1.5 font-mono text-caption uppercase tracking-wide ${isCheck ? "text-sky" : "text-ink-3"}`}>
        {isCheck ? (
          <>
            {/* A separator always travels with the text after it, so a wrap never leaves "·" at a line end. */}
            <span className="whitespace-nowrap">Check{position ? ` ${position}` : ""}</span>
            <span>· {props.context}</span>
            <span className="whitespace-nowrap">· no help</span>
          </>
        ) : "Practice · help allowed"}
      </p>
      <h1 id={TASK_HEADING_ID} tabIndex={-1} className="mt-1 font-display text-2xl font-bold md:text-3xl">{props.text}</h1>
    </div>
  );
});

const duration = z.enum(["w", "h", "q", "8", "16"]);
const accidental = z.enum(["sharp", "flat", "natural"]);
const staffEvent = z.discriminatedUnion("type", [
  z.object({ type: z.literal("note"), pos: z.number().int().min(-24).max(24), dur: duration,
    acc: accidental.nullable(), dots: z.number().int().min(0).max(2), tie: z.boolean(), mark: z.boolean() }).strict(),
  z.object({ type: z.literal("rest"), dur: duration, dots: z.number().int().min(0).max(2) }).strict(),
  z.object({ type: z.literal("gap") }).strict(),
]);
const staff = createComponentImplementation({
  name: "StaffFigure",
  schema: z.object({ figure: z.object({
    clef: z.enum(["treble", "bass"]).nullable(),
    key: z.object({ kind: z.enum(["sharp", "flat"]), count: z.number().int().min(0).max(7),
      positions: z.array(z.number().int()).max(7) }).strict().nullable(),
    time: z.tuple([z.number().int().positive(), z.number().int().positive()]).nullable(),
    events: z.array(staffEvent).max(64),
  }).strict() }).strict(),
}, ({ props }) => (
  <div className="border-b border-rule bg-sunk px-4 py-3 sm:py-6">
    {/* Shorter on phones so the choices and the answer button fit the first screen. */}
    <Staff figure={{ ...props.figure, time: props.figure.time && [props.figure.time[0], props.figure.time[1]] }} className="mx-auto h-auto max-h-52 w-full sm:max-h-72" />
  </div>
));

const textFigure = createComponentImplementation({
  name: "TextFigure",
  schema: z.object({ text: z.string().min(1).max(400) }).strict(),
}, ({ props }) => (
  <p className="wrap-anywhere border-b border-rule bg-sunk px-4 py-6 text-center font-display text-4xl font-bold tabular-nums sm:py-8 md:text-5xl">
    {props.text}
  </p>
));

const choices = createComponentImplementation({
  name: "AnswerChoices",
  schema: z.object({
    choices: z.array(z.object({ id: z.string(), label: z.string() }).strict()).min(2).max(8),
    selection: CommonSchemas.DynamicString,
    ruledOut: z.array(z.string()),
    correctId: z.string().nullable(),
    resolved: z.boolean(),
    submitLabel: z.string(),
    submit: CommonSchemas.Action,
    skip: CommonSchemas.Action.optional(),
  }).strict(),
}, function AnswerChoices({ props }) {
  const { busy, feedback } = useContext(Interaction);
  return (
    <form className="space-y-4 px-4 py-4 sm:px-5 sm:py-5 md:px-6" onSubmit={(event) => {
      event.preventDefault();
      if (props.selection && !props.resolved && !busy) props.submit();
    }}>
      <Choices
        choices={props.choices}
        selected={props.selection ?? null}
        onSelect={props.setSelection}
        ruledOut={new Set(props.ruledOut)}
        correctId={props.correctId}
        disabled={props.resolved || busy}
      />
      {feedback}
      {!props.resolved && (
        <div className="flex flex-wrap items-center gap-3 pt-1">
          {/* Disabled (recessed) until a choice is picked; while the answer is sending it stays saffron and waits. */}
          <button type="submit" className={`${btn.primary} min-h-11 aria-disabled:cursor-wait`} disabled={!props.selection}
            aria-disabled={busy || undefined}>{props.submitLabel}</button>
          {props.skip && (
            <>
              <button type="button" className={btn.secondary} disabled={busy} onClick={() => props.skip?.()}>I don&apos;t know yet</button>
              <span className="text-sm text-ink-3">One answer. That&apos;s what makes it count.</span>
            </>
          )}
        </div>
      )}
    </form>
  );
});

const help = createComponentImplementation({
  name: "HelpLadder",
  schema: z.object({
    opened: z.number().int().min(0).max(3),
    rungs: z.array(helpRung).max(3),
    resolved: z.boolean(),
    openHelp: CommonSchemas.Action,
  }).strict(),
}, function ExerciseHelp({ props }) {
  const { busy, focusHint } = useContext(Interaction);
  return <HelpLadder opened={props.opened} rungs={props.rungs} onOpen={props.openHelp} busy={busy} finished={props.resolved} focusHint={focusHint} />;
});

export const workbenchCatalog = new Catalog(catalogId, "1.0", [stack, prompt, staff, textFigure, choices, help], []);

const surfaceId = z.string();
const version = z.literal("1.0");
const widget = z.object({ id: z.string(), component: z.string() }).passthrough();
const wireMessage = z.union([
  z.object({ version, createSurface: z.object({ surfaceId, catalogId: z.literal(catalogId) }).strict() }).strict(),
  z.object({ version, updateDataModel: z.object({ surfaceId, path: z.literal("/"), value: z.object({
    prompt: z.string().optional(), choice: z.literal("").optional(),
  }).strict() }).strict() }).strict(),
  z.object({ version, updateComponents: z.object({ surfaceId, components: z.array(widget).min(1).max(4) }).strict() }).strict(),
]);

export function createExerciseProcessor(frame: ExerciseFrame, onAction: (action: ExerciseAction) => void) {
  const exerciseId = `exercise-${frame.item.id}`;
  const helpId = `help-${frame.item.id}`;
  const ids = frame.item.purpose === "practice" ? [exerciseId, helpId] : [exerciseId];
  const messages = z.array(wireMessage).length(ids.length * 3).parse(frame.messages);

  for (const [index, id] of ids.entries()) {
    const [create, data, components] = messages.slice(index * 3, index * 3 + 3);
    if (!("createSurface" in create && create.createSurface.surfaceId === id
      && "updateDataModel" in data && data.updateDataModel.surfaceId === id
      && "updateComponents" in components && components.updateComponents.surfaceId === id)) {
      throw new Error("Unexpected exercise surfaces.");
    }
    for (const { id: widgetId, component, ...props } of components.updateComponents.components) {
      const catalogEntry = workbenchCatalog.components.get(component);
      if (!catalogEntry || !catalogEntry.schema.safeParse(props).success) {
        throw new Error(`Invalid exercise widget: ${widgetId}.`);
      }
    }
  }

  const processor = new MessageProcessor([workbenchCatalog], undefined, {
    version: "v1.0",
    unifiedOutbound: true,
    outboundListener: (message) => {
      if ("action" in message) onAction(exerciseAction.parse(message));
    },
  });
  const errors = processor.processMessagesWithErrors(messages);
  const main = processor.model.surfacesMap.get(exerciseId);
  const aside = processor.model.surfacesMap.get(helpId);
  if (errors.length || !main || (ids.length === 2 && !aside)) {
    processor.dispose();
    throw new Error("Invalid exercise widget payload.");
  }
  return { processor, main, aside };
}

export function useExerciseSurfaces(
  frame: ExerciseFrame | null, onAction: (action: ExerciseAction) => void, keepSelection = false,
) {
  const actionRef = useRef(onAction);
  const draft = useRef<{ itemId: string; choice: string } | null>(null);
  const [rendered, setRendered] = useState<{
    frame: ExerciseFrame;
    surfaces?: ReturnType<typeof createExerciseProcessor>;
    error?: string;
  } | null>(null);
  useEffect(() => { actionRef.current = onAction; }, [onAction]);
  useLayoutEffect(() => {
    if (!frame) return;
    try {
      const surfaces = createExerciseProcessor(frame, (action) => actionRef.current(action));
      if (keepSelection && draft.current?.itemId === frame.item.id) {
        surfaces.main.dataModel.set("/choice", draft.current.choice);
      }
      setRendered({ frame, surfaces });
      return () => {
        const value = surfaces.main.dataModel.get("/choice");
        if (typeof value === "string") draft.current = { itemId: frame.item.id, choice: value };
        surfaces.processor.dispose();
      };
    } catch {
      setRendered({ frame, error: "This exercise couldn't be displayed. Try loading another one." });
    }
  }, [frame, keepSelection]);
  return frame ? rendered : null;
}

export function ExerciseSurface({ surface, busy, feedback, focusHint, position }: {
  surface: ReturnType<typeof createExerciseProcessor>["main"];
  busy: boolean;
  feedback?: ReactNode;
  focusHint?: boolean;
  position?: string;
}) {
  return <Interaction.Provider value={{ busy, feedback, focusHint, position }}><div data-question><A2uiSurface surface={surface} /></div></Interaction.Provider>;
}
