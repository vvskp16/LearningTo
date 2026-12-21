import { describe, expect, it } from "vitest";
import { choiceIndexForKey, typesText, usesNumbers } from "./choice-keys";

describe("choiceIndexForKey", () => {
  it("maps a to d, in either case, to the first four choices", () => {
    expect(["a", "b", "c", "d"].map((key) => choiceIndexForKey({ key }, 4))).toEqual([0, 1, 2, 3]);
    expect(["A", "B", "C", "D"].map((key) => choiceIndexForKey({ key }, 4))).toEqual([0, 1, 2, 3]);
  });
  it("uses 1 to 4 where the choices are note names, so a letter never means a position there", () => {
    expect(usesNumbers(["F", "B♭"]) && usesNumbers(["C then G"])).toBe(true);
    expect(usesNumbers(["Half note", "D major", "Line 1"])).toBe(false);
    expect(["1", "4", "a"].map((key) => choiceIndexForKey({ key }, 4, true))).toEqual([0, 3, null]);
  });
  it("ignores letters past the last choice and other keys", () => {
    expect(choiceIndexForKey({ key: "d" }, 3)).toBeNull();
    expect(choiceIndexForKey({ key: "e" }, 8)).toBeNull();
    for (const key of ["Enter", " ", "ArrowDown", "1", "Tab"]) expect(choiceIndexForKey({ key }, 4)).toBeNull();
  });
  it("leaves shortcuts with a modifier alone", () => {
    expect(choiceIndexForKey({ key: "a", ctrlKey: true }, 4)).toBeNull();
    expect(choiceIndexForKey({ key: "c", metaKey: true }, 4)).toBeNull();
    expect(choiceIndexForKey({ key: "b", altKey: true }, 4)).toBeNull();
  });
});

describe("typesText", () => {
  it("is true for text fields and editable content", () => {
    expect(typesText({ tagName: "INPUT", type: "text" })).toBe(true);
    expect(typesText({ tagName: "INPUT" })).toBe(true);
    expect(typesText({ tagName: "TEXTAREA" })).toBe(true);
    expect(typesText({ tagName: "DIV", isContentEditable: true })).toBe(true);
  });
  it("is false for radios, buttons and plain elements", () => {
    expect(typesText({ tagName: "INPUT", type: "radio" })).toBe(false);
    expect(typesText({ tagName: "BUTTON" })).toBe(false);
    expect(typesText({ tagName: "H1" })).toBe(false);
    expect(typesText(null)).toBe(false);
  });
});
