/*
 * ProcWing keyboard map and pure shortcut resolver — Phase 3.
 *
 * Mirrors the `keyboard` section of prototype/src/data/design.json. Classic
 * script (no ES modules) so prototype/design/gallery.html works from file://.
 * UMD-style: attaches to globalThis.PWKeyboard and also exports through
 * module.exports when required from Node (scripts/test_gallery_keyboard.cjs).
 *
 * Actions:
 *   global.closeOverlay        Esc anywhere (even while typing)
 *   global.focusAsk            Mod+K anywhere (Meta on macOS, Ctrl elsewhere)
 *   today.next / today.prev    J / K in the Today queue
 *   today.open                 Enter in Today
 *   today.snooze               S in Today
 *   replies.next / prev        J / K in Replies
 *   replies.markReviewed       R in Replies
 *   replies.sendDraft          Mod+Enter in Replies (works inside the draft textarea)
 *   allocator.nextField        Tab in the split allocator (native Tab is left in place)
 *   allocator.applySuggestion  Enter in the split allocator (works inside a MoneyInput)
 *
 * Single-character shortcuts and plain Enter are ignored while focus is in an
 * input, textarea, select or contenteditable element; Esc and Mod+K still
 * resolve.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.PWKeyboard = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var ACTIONS = {
    "global.closeOverlay": "Close the top-most sheet, popover, menu or the Ask panel.",
    "global.focusAsk": "Focus the Ask input from anywhere.",
    "today.next": "Move to the next decision card in Today's queue.",
    "today.prev": "Move to the previous decision card in Today's queue.",
    "today.open": "Open the focused decision card.",
    "today.snooze": "Open the snooze menu for the focused decision card.",
    "replies.next": "Move to the next reply in the list.",
    "replies.prev": "Move to the previous reply in the list.",
    "replies.markReviewed": "Mark the focused reply as reviewed.",
    "replies.sendDraft": "Send the drafted reply (simulated) from the composer.",
    "allocator.nextField": "Move to the next invoice amount field; native Tab movement is left to the browser.",
    "allocator.applySuggestion": "Apply the suggested amount to the focused invoice row."
  };

  var KEYBOARD_MAP = {
    modifierNote: "mod = Meta (⌘) on macOS, Ctrl on Windows and Linux. The resolver accepts either metaKey or ctrlKey for a binding with mods [\"mod\"].",
    actions: Object.keys(ACTIONS).map(function (id) {
      return { id: id, description: ACTIONS[id] };
    }),
    global: [
      { key: "Escape", display: "Esc", mods: [], action: "global.closeOverlay", when: "Anywhere. Closes the top-most sheet, popover, menu or the Ask panel. Still active while typing in an input." },
      { key: "k", display: "⌘K / Ctrl+K", mods: ["mod"], action: "global.focusAsk", when: "Anywhere. Focuses the Ask input. Still active while typing in an input." }
    ],
    flows: [
      {
        id: "today-queue",
        name: "Today queue",
        route: "/today",
        context: "Focus is in the decision queue and not inside a text field.",
        bindings: [
          { key: "j", display: "J", mods: [], action: "today.next", when: "Moves to the next decision card and returns focus to it." },
          { key: "k", display: "K", mods: [], action: "today.prev", when: "Moves to the previous decision card." },
          { key: "Enter", display: "Enter", mods: [], action: "today.open", when: "Opens the focused decision card's workspace." },
          { key: "s", display: "S", mods: [], action: "today.snooze", when: "Opens the snooze menu (Tomorrow, Next week, Pick a date) for the focused card." }
        ]
      },
      {
        id: "replies",
        name: "Replies",
        route: "/replies",
        context: "Focus is in the reply list or composer.",
        bindings: [
          { key: "j", display: "J", mods: [], action: "replies.next", when: "Moves to the next reply in the list." },
          { key: "k", display: "K", mods: [], action: "replies.prev", when: "Moves to the previous reply in the list." },
          { key: "r", display: "R", mods: [], action: "replies.markReviewed", when: "Marks the focused reply as reviewed." },
          { key: "Enter", display: "⌘↵ / Ctrl+Enter", mods: ["mod"], action: "replies.sendDraft", when: "Sends the drafted reply (simulated). Works from inside the draft textarea." }
        ]
      },
      {
        id: "split-allocator",
        name: "Split allocator",
        route: "/payments/[txnId]",
        context: "Focus is on an invoice amount (MoneyInput) in step 2, Allocate.",
        bindings: [
          { key: "Tab", display: "Tab", mods: [], action: "allocator.nextField", when: "Moves to the next invoice amount field; the resolver reports the intent and the browser's native Tab movement is left in place." },
          { key: "Enter", display: "Enter", mods: [], action: "allocator.applySuggestion", when: "Applies the suggested amount to the focused invoice row. Works inside a MoneyInput." }
        ]
      }
    ],
    inputGuard: {
      rule: "Single-key shortcuts (J, K, S, R) and plain Enter are ignored while focus is in an input, textarea, select or contenteditable element. Esc (global.closeOverlay) and Mod+K (global.focusAsk) still resolve, Mod+Enter (replies.sendDraft) still resolves from the draft textarea, and the split allocator's Tab and Enter resolve inside its MoneyInputs.",
      editableTags: ["input", "textarea", "select"],
      editableAttribute: "contenteditable",
      stillActive: ["global.closeOverlay", "global.focusAsk"],
      flowExceptions: [
        { flow: "replies", action: "replies.sendDraft", reason: "Mod+Enter sends the draft from inside the composer textarea." },
        { flow: "split-allocator", action: "allocator.nextField", reason: "Tab moves between invoice amount inputs." },
        { flow: "split-allocator", action: "allocator.applySuggestion", reason: "Enter applies the suggestion while focus is in a MoneyInput." }
      ]
    }
  };

  var EDITABLE_TAGS = ["input", "textarea", "select"];

  function normalizeKey(key) {
    if (key === undefined || key === null) {
      return "";
    }
    var k = String(key);
    if (k === "Esc") {
      return "Escape";
    }
    if (k === "Spacebar" || k === " ") {
      return "Space";
    }
    if (k.length === 1) {
      return k.toLowerCase();
    }
    return k;
  }

  /** True when the event target is an input, textarea, select or contenteditable element. */
  function isEditableTarget(target) {
    if (!target) {
      return false;
    }
    if (typeof target === "string") {
      target = { tagName: target };
    }
    var tag = String(target.tagName || target.tag || target.nodeName || "").toLowerCase();
    if (EDITABLE_TAGS.indexOf(tag) !== -1) {
      return true;
    }
    if (target.isContentEditable === true) {
      return true;
    }
    var attr = null;
    if (typeof target.getAttribute === "function") {
      attr = target.getAttribute("contenteditable");
    } else if (target.contentEditable !== undefined) {
      attr = target.contentEditable;
    }
    if (attr === null || attr === undefined || attr === false) {
      return false;
    }
    var value = String(attr).toLowerCase();
    return value === "" || value === "true" || value === "plaintext-only";
  }

  function getFlow(flowId) {
    for (var i = 0; i < KEYBOARD_MAP.flows.length; i++) {
      if (KEYBOARD_MAP.flows[i].id === flowId) {
        return KEYBOARD_MAP.flows[i];
      }
    }
    return null;
  }

  function bindingMatches(binding, ev) {
    if (normalizeKey(binding.key) !== ev.key) {
      return false;
    }
    var mods = binding.mods || [];
    var wantsMod = mods.indexOf("mod") !== -1;
    var wantsShift = mods.indexOf("shift") !== -1;
    var wantsAlt = mods.indexOf("alt") !== -1;
    var hasMod = !!(ev.metaKey || ev.ctrlKey);
    return wantsMod === hasMod && wantsShift === !!ev.shiftKey && wantsAlt === !!ev.altKey;
  }

  function matchBinding(bindings, ev, predicate) {
    for (var i = 0; i < bindings.length; i++) {
      var b = bindings[i];
      if (predicate && !predicate(b)) {
        continue;
      }
      if (bindingMatches(b, ev)) {
        return b.action;
      }
    }
    return null;
  }

  /**
   * Resolve a keyboard event to an action id, or null.
   *
   * eventLike: { key, metaKey?, ctrlKey?, shiftKey?, altKey? }
   * context:   { flow?: "today-queue" | "replies" | "split-allocator",
   *              target?: { tagName | tag, contentEditable?, getAttribute? } | string }
   */
  function resolveShortcut(eventLike, context) {
    var raw = eventLike || {};
    var ctx = context || {};
    var key = normalizeKey(raw.key);
    if (!key) {
      return null;
    }
    var ev = {
      key: key,
      metaKey: !!raw.metaKey,
      ctrlKey: !!raw.ctrlKey,
      shiftKey: !!raw.shiftKey,
      altKey: !!raw.altKey
    };

    // 1. Global shortcuts always resolve, even while typing.
    var globalAction = matchBinding(KEYBOARD_MAP.global, ev, null);
    if (globalAction) {
      return globalAction;
    }

    var flow = ctx.flow ? getFlow(ctx.flow) : null;

    // 2. Mod+Enter sends the reply draft, including from inside the composer textarea.
    if (flow && flow.id === "replies") {
      var sendAction = matchBinding(flow.bindings, ev, function (b) {
        return b.action === "replies.sendDraft";
      });
      if (sendAction) {
        return sendAction;
      }
    }

    // 3. While focus is in an editable target, only the split allocator's own
    //    MoneyInput keys (Tab and Enter on an <input>) resolve. Everything
    //    else is typing.
    var target = ctx.target || ctx.activeElement || raw.target;
    if (isEditableTarget(target)) {
      var tag = String((target && (target.tagName || target.tag)) || "").toLowerCase();
      if (flow && flow.id === "split-allocator" && tag === "input") {
        return matchBinding(flow.bindings, ev, function (b) {
          return b.key === "Tab" || b.key === "Enter";
        });
      }
      return null;
    }

    // 4. Flow bindings for non-editable focus.
    if (flow) {
      return matchBinding(flow.bindings, ev, null);
    }
    return null;
  }

  function describeAction(actionId) {
    return ACTIONS[actionId] || null;
  }

  function getKeycaps(actionId) {
    var out = [];
    var all = KEYBOARD_MAP.global.slice();
    KEYBOARD_MAP.flows.forEach(function (flow) {
      flow.bindings.forEach(function (b) {
        all.push({ key: b.key, display: b.display, mods: b.mods, action: b.action, when: b.when, flow: flow.id });
      });
    });
    all.forEach(function (b) {
      if (b.action === actionId) {
        out.push(b.display || b.key);
      }
    });
    return out;
  }

  return {
    KEYBOARD_MAP: KEYBOARD_MAP,
    ACTIONS: ACTIONS,
    normalizeKey: normalizeKey,
    isEditableTarget: isEditableTarget,
    getFlow: getFlow,
    describeAction: describeAction,
    getKeycaps: getKeycaps,
    resolveShortcut: resolveShortcut,
    resolve: resolveShortcut
  };
});
