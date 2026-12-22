#!/usr/bin/env node
/*
 * Phase 3 keyboard-map test.
 *
 * Requires prototype/design/keyboard.js (the same classic script the static
 * gallery loads) and asserts the event → action mappings for the global
 * shortcuts and the three primary flows, including the input guard.
 *
 * Run from the repository root:  node scripts/test_gallery_keyboard.cjs
 */
"use strict";

const path = require("path");
const kb = require(path.join(__dirname, "..", "prototype", "design", "keyboard.js"));

let total = 0;
let passed = 0;
const failures = [];

function check(cond, name, detail) {
  total += 1;
  if (cond) {
    passed += 1;
  } else {
    failures.push(name + (detail ? " :: " + detail : ""));
  }
}

function expectAction(ev, ctx, expected, name) {
  const got = kb.resolveShortcut(ev, ctx);
  check(got === expected, name, "expected " + JSON.stringify(expected) + ", got " + JSON.stringify(got));
}

function expectKeys(list) {
  list.forEach(function (row) {
    expectAction(row[0], row[1], row[2], row[3]);
  });
}

const TODAY = { flow: "today-queue" };
const REPLIES = { flow: "replies" };
const ALLOC = { flow: "split-allocator" };

// ---- Today queue ---------------------------------------------------------
expectKeys([
  [{ key: "j" }, TODAY, "today.next", "Today: J moves to the next card"],
  [{ key: "k" }, TODAY, "today.prev", "Today: K moves to the previous card"],
  [{ key: "Enter" }, TODAY, "today.open", "Today: Enter opens the focused card"],
  [{ key: "s" }, TODAY, "today.snooze", "Today: S opens snooze"],
  [{ key: "J", shiftKey: true }, TODAY, null, "Today: Shift+J is not the J binding"],
  [{ key: "j", ctrlKey: true }, TODAY, null, "Today: Ctrl+J is not the J binding"],
]);

// ---- Replies -------------------------------------------------------------
expectKeys([
  [{ key: "j" }, REPLIES, "replies.next", "Replies: J moves to the next reply"],
  [{ key: "k" }, REPLIES, "replies.prev", "Replies: K moves to the previous reply"],
  [{ key: "r" }, REPLIES, "replies.markReviewed", "Replies: R marks the focused reply reviewed"],
  [{ key: "Enter", ctrlKey: true }, REPLIES, "replies.sendDraft", "Replies: Ctrl+Enter sends the draft"],
  [{ key: "Enter", metaKey: true }, REPLIES, "replies.sendDraft", "Replies: Meta+Enter sends the draft"],
  [{ key: "Enter" }, REPLIES, null, "Replies: plain Enter does not send the draft"],
  [{ key: "r", metaKey: true }, REPLIES, null, "Replies: Meta+R is not the R binding"],
]);

// ---- Split allocator -----------------------------------------------------
expectKeys([
  [{ key: "Tab" }, ALLOC, "allocator.nextField", "Allocator: Tab resolves to the next field"],
  [{ key: "Enter" }, ALLOC, "allocator.applySuggestion", "Allocator: Enter applies the suggestion"],
  [{ key: "Tab", target: { tagName: "INPUT" } }, ALLOC, "allocator.nextField", "Allocator: Tab works from a MoneyInput"],
  [{ key: "Enter", target: { tagName: "input" } }, ALLOC, "allocator.applySuggestion", "Allocator: Enter works from a MoneyInput"],
  [{ key: "Tab", shiftKey: true }, ALLOC, null, "Allocator: Shift+Tab is left to the browser"],
  [{ key: "j" }, ALLOC, null, "Allocator: J is not bound"],
  [{ key: "Enter", target: { tagName: "TEXTAREA" } }, ALLOC, null, "Allocator: Enter in a textarea is not the allocator binding"],
]);

// ---- Global shortcuts ----------------------------------------------------
expectKeys([
  [{ key: "Escape" }, TODAY, "global.closeOverlay", "Global: Esc in Today closes the overlay"],
  [{ key: "Escape" }, REPLIES, "global.closeOverlay", "Global: Esc in Replies closes the overlay"],
  [{ key: "Escape" }, ALLOC, "global.closeOverlay", "Global: Esc in the allocator closes the overlay"],
  [{ key: "Escape" }, undefined, "global.closeOverlay", "Global: Esc with no flow still closes the overlay"],
  [{ key: "k", ctrlKey: true }, TODAY, "global.focusAsk", "Global: Ctrl+K focuses Ask"],
  [{ key: "k", metaKey: true }, TODAY, "global.focusAsk", "Global: Meta+K focuses Ask"],
  [{ key: "k", ctrlKey: true }, undefined, "global.focusAsk", "Global: Ctrl+K with no flow focuses Ask"],
  [{ key: "k" }, undefined, null, "Global: plain K is not Mod+K"],
  [{ key: "k", target: { tagName: "INPUT" } }, TODAY, null, "Global: plain K while typing is not Mod+K"],
  [{ key: "k", ctrlKey: true, altKey: true }, TODAY, null, "Global: Ctrl+Alt+K is not Mod+K"],
]);

// ---- Input guard: typing is never hijacked ------------------------------
const INPUT = { tagName: "INPUT" };
const TEXTAREA = { tagName: "TEXTAREA" };
const SELECT = { tagName: "SELECT" };
const CE_OBJ = { tagName: "DIV", getAttribute: function (n) { return n === "contenteditable" ? "" : null; } };
const CE_PROP = { tagName: "DIV", isContentEditable: true };

[
  ["input", INPUT],
  ["textarea", TEXTAREA],
  ["select", SELECT],
  ["contenteditable attribute", CE_OBJ],
  ["contenteditable property", CE_PROP],
].forEach(function (pair) {
  const label = pair[0];
  const target = pair[1];
  expectAction({ key: "j", target: target }, { flow: "today-queue", target: target }, null, "Guard (" + label + "): Today J is ignored");
  expectAction({ key: "s", target: target }, { flow: "today-queue", target: target }, null, "Guard (" + label + "): Today S is ignored");
  expectAction({ key: "Enter", target: target }, { flow: "today-queue", target: target }, null, "Guard (" + label + "): Today Enter is ignored");
  expectAction({ key: "r", target: target }, { flow: "replies", target: target }, null, "Guard (" + label + "): Replies R is ignored");
  expectAction({ key: "Escape", target: target }, { flow: "today-queue", target: target }, "global.closeOverlay", "Guard (" + label + "): Esc still resolves");
  expectAction({ key: "k", ctrlKey: true, target: target }, { flow: "today-queue", target: target }, "global.focusAsk", "Guard (" + label + "): Ctrl+K still resolves");
  expectAction({ key: "k", metaKey: true, target: target }, { flow: "replies", target: target }, "global.focusAsk", "Guard (" + label + "): Meta+K still resolves");
});

expectAction({ key: "Enter", ctrlKey: true, target: TEXTAREA }, { flow: "replies", target: TEXTAREA }, "replies.sendDraft", "Guard: Ctrl+Enter still sends the draft from the composer textarea");
expectAction({ key: "Enter", metaKey: true, target: TEXTAREA }, { flow: "replies", target: TEXTAREA }, "replies.sendDraft", "Guard: Meta+Enter still sends the draft from the composer textarea");
check(kb.isEditableTarget({ tagName: "input" }) === true, "isEditableTarget: input");
check(kb.isEditableTarget({ tag: "textarea" }) === true, "isEditableTarget: tag textarea");
check(kb.isEditableTarget(CE_OBJ) === true, "isEditableTarget: contenteditable attribute");
check(kb.isEditableTarget({ tagName: "DIV", getAttribute: function () { return "false"; } }) === false, "isEditableTarget: contenteditable=false is not editable");
check(kb.isEditableTarget({ tagName: "DIV" }) === false, "isEditableTarget: plain div is not editable");
check(kb.isEditableTarget(null) === false, "isEditableTarget: null is not editable");

// ---- Unrelated keys ------------------------------------------------------
expectKeys([
  [{ key: "x" }, TODAY, null, "Unrelated: X in Today returns null"],
  [{ key: "q" }, REPLIES, null, "Unrelated: Q in Replies returns null"],
  [{ key: "Escape" }, { flow: "unknown-flow" }, "global.closeOverlay", "Unrelated: unknown flow still gets global Esc"],
  [{ key: "j" }, { flow: "unknown-flow" }, null, "Unrelated: unknown flow returns null for J"],
  [{ key: "j" }, undefined, null, "Unrelated: no flow returns null for J"],
]);
check(kb.resolveShortcut({}, TODAY) === null, "Unrelated: missing key returns null");
check(kb.resolveShortcut(null, null) === null, "Unrelated: null event returns null");
check(kb.resolveShortcut({ key: "j" }, TODAY) === kb.resolve({ key: "j" }, TODAY), "resolve is an alias of resolveShortcut");

// ---- Map sanity ----------------------------------------------------------
const map = kb.KEYBOARD_MAP;
const flowIds = map.flows.map(function (f) { return f.id; });
check(flowIds.join(",") === "today-queue,replies,split-allocator", "Map: three flows in order", flowIds.join(","));
const actionIds = [];
map.global.forEach(function (b) { actionIds.push(b.action); });
map.flows.forEach(function (f) { f.bindings.forEach(function (b) { actionIds.push(b.action); }); });
const declared = map.actions.map(function (a) { return a.id; });
const missingDeclared = actionIds.filter(function (a) { return declared.indexOf(a) === -1; });
check(missingDeclared.length === 0, "Map: every bound action is declared in actions[]", missingDeclared.join(","));
check(declared.every(function (id) { return typeof kb.describeAction(id) === "string"; }), "Map: every action has a description");
const requiredActions = [
  "global.closeOverlay", "global.focusAsk", "today.next", "today.prev", "today.open", "today.snooze",
  "replies.next", "replies.prev", "replies.markReviewed", "replies.sendDraft",
  "allocator.nextField", "allocator.applySuggestion",
];
const missingActions = requiredActions.filter(function (a) { return declared.indexOf(a) === -1; });
check(missingActions.length === 0, "Map: all 12 required action ids are present", missingActions.join(","));
check(kb.getKeycaps("replies.sendDraft").length === 1, "Map: sendDraft has one keycap binding");
check(kb.getKeycaps("global.focusAsk")[0].indexOf("Ctrl+K") !== -1, "Map: focusAsk keycap shows Ctrl+K", String(kb.getKeycaps("global.focusAsk")));

// ---- Report --------------------------------------------------------------
if (failures.length) {
  failures.forEach(function (f) {
    console.log("FAIL " + f);
  });
  console.log(passed + "/" + total + " keyboard assertions passed");
  process.exit(1);
}
console.log(passed + "/" + total + " keyboard assertions passed");
