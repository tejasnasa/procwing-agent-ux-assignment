/*
 * ProcWing gallery interactive demos — Phase 3.
 * Classic script (no ES modules) so the page works from file://.
 * Uses globalThis.PWKeyboard from keyboard.js. Every lookup is guarded so a
 * missing element never breaks the rest of the page.
 */
(function () {
  "use strict";

  if (typeof document === "undefined") {
    return;
  }

  var kb = typeof globalThis !== "undefined" ? globalThis.PWKeyboard : undefined;

  function byId(id) {
    return document.getElementById(id);
  }

  function on(el, type, fn) {
    if (el && el.addEventListener) {
      el.addEventListener(type, fn);
    }
  }

  function toList(nodes) {
    return Array.prototype.slice.call(nodes || []);
  }

  /* Indian digit grouping, e.g. 167610 -> "₹1,67,610". */
  function formatINR(n) {
    var value = Math.round(Number(n) || 0);
    var neg = value < 0;
    value = Math.abs(value);
    var s = String(value);
    var out;
    if (s.length > 3) {
      var head = s.slice(0, -3);
      var tail = s.slice(-3);
      var parts = [];
      while (head.length > 2) {
        parts.unshift(head.slice(-2));
        head = head.slice(0, -2);
      }
      if (head.length) {
        parts.unshift(head);
      }
      out = parts.join(",") + "," + tail;
    } else {
      out = s;
    }
    return (neg ? "−" : "") + "₹" + out;
  }

  function parseAmount(text) {
    var digits = String(text || "").replace(/[^0-9]/g, "");
    return digits ? parseInt(digits, 10) : 0;
  }

  /* ---------------------------------------------------------------- toasts */

  var MAX_TOASTS = 2;
  var TOAST_MS = 6000;

  function showToast(opts) {
    var region = byId("gallery-toasts");
    if (!region || !opts) {
      return null;
    }
    // Never stack more than two; a third replaces the oldest.
    while (region.children.length >= MAX_TOASTS) {
      region.removeChild(region.firstElementChild);
    }
    var toast = document.createElement("div");
    toast.className = "pw-toast" + (opts.tone ? " pw-toast--" + opts.tone : "");
    toast.setAttribute("role", "status");

    var icon = document.createElement("span");
    icon.className = "pw-toast__icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = opts.tone === "success" ? "✓" : opts.tone === "learned" ? "✦" : "i";

    var body = document.createElement("div");
    body.className = "pw-toast__body";

    var message = document.createElement("p");
    message.className = "pw-toast__message";
    message.textContent = opts.message || "";
    body.appendChild(message);

    var timer = null;
    function dismiss() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (!toast.parentNode) {
        return;
      }
      toast.classList.add("is-leaving");
      setTimeout(function () {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 200);
    }

    if (opts.links && opts.links.length) {
      var links = document.createElement("div");
      links.className = "pw-toast__links";
      opts.links.slice(0, 2).forEach(function (link) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "pw-toast__link";
        btn.textContent = link.label;
        on(btn, "click", function () {
          dismiss();
          if (typeof link.onClick === "function") {
            link.onClick();
          }
        });
        links.appendChild(btn);
      });
      body.appendChild(links);
    }

    var close = document.createElement("button");
    close.type = "button";
    close.className = "pw-toast__dismiss";
    close.setAttribute("aria-label", "Dismiss notification");
    close.textContent = "×";
    on(close, "click", dismiss);

    toast.appendChild(icon);
    toast.appendChild(body);
    toast.appendChild(close);
    region.appendChild(toast);

    timer = setTimeout(dismiss, opts.durationMs || TOAST_MS);
    return toast;
  }

  function initToastDemo() {
    var success = byId("toast-demo-success");
    var learned = byId("toast-demo-learned");
    var stack = byId("toast-demo-stack");
    if (!byId("gallery-toasts")) {
      return;
    }
    on(success, "click", function () {
      showToast({
        tone: "success",
        message: "₹1,67,610 recorded. 2 invoices closed.",
        links: [{ label: "View INV-133" }, { label: "Undo" }]
      });
    });
    on(learned, "click", function () {
      showToast({
        tone: "learned",
        message: "Got it. For Trident Hardware Mart, I'll prefer exact-amount matches over oldest-first.",
        links: [{ label: "See what I learned" }, { label: "That's not right" }]
      });
    });
    on(stack, "click", function () {
      showToast({
        tone: "success",
        message: "₹1,67,610 recorded. 2 invoices closed.",
        links: [{ label: "Undo" }]
      });
      showToast({
        message: "Rule off. I'll go back to asking you about narrations like this.",
        links: [{ label: "Undo" }]
      });
    });
  }

  /* ------------------------------------------------------------ keyboard demo */

  function flowLabel(flow) {
    if (flow === "replies") {
      return "Replies";
    }
    if (flow === "split-allocator") {
      return "Split allocator";
    }
    return "Today queue";
  }

  function initKeyboardDemo() {
    var demo = byId("kb-demo");
    if (!demo) {
      return;
    }
    var pad = byId("kb-pad");
    var output = byId("kb-output");
    var label = byId("kb-flow-label");
    var ask = byId("kb-ask");
    var buttons = toList(demo.querySelectorAll("[data-kb-flow]"));
    var state = { flow: "today-queue" };

    function setFlow(flow) {
      state.flow = flow;
      buttons.forEach(function (btn) {
        var active = btn.getAttribute("data-kb-flow") === flow;
        btn.setAttribute("aria-pressed", active ? "true" : "false");
        btn.className = "pw-btn pw-btn--small " + (active ? "pw-btn--primary" : "pw-btn--secondary");
      });
      if (label) {
        label.textContent = flowLabel(flow);
      }
    }

    function write(text) {
      if (output) {
        output.textContent = text;
      }
    }

    buttons.forEach(function (btn) {
      on(btn, "click", function () {
        setFlow(btn.getAttribute("data-kb-flow"));
        if (pad) {
          pad.focus();
        }
      });
    });

    on(demo, "keydown", function (event) {
      if (!kb || typeof kb.resolveShortcut !== "function") {
        write("keyboard.js was not loaded, so no shortcut could be resolved.");
        return;
      }
      var action = kb.resolveShortcut(event, { flow: state.flow, target: event.target });
      var mods = [];
      if (event.ctrlKey) {
        mods.push("Ctrl");
      }
      if (event.metaKey) {
        mods.push("Meta");
      }
      if (event.shiftKey) {
        mods.push("Shift");
      }
      if (event.altKey) {
        mods.push("Alt");
      }
      var keyName = event.key === " " ? "Space" : String(event.key || "");
      var combo = (mods.length ? mods.join("+") + "+" : "") + keyName;

      if (action) {
        var description = kb.describeAction(action) || "";
        write("Resolved " + combo + " → " + action + " — " + description);
        if (action === "global.focusAsk") {
          event.preventDefault();
          if (ask) {
            ask.hidden = false;
          }
        } else if (action === "global.closeOverlay") {
          if (ask) {
            ask.hidden = true;
          }
        } else if (action === "replies.sendDraft") {
          event.preventDefault();
        } else if (event.target === pad && event.key !== "Tab") {
          // Claim flow keys on the focus pad so the page does not scroll or click.
          // Tab is left to the browser so focus moves naturally between fields.
          event.preventDefault();
        }
        return;
      }

      if (kb.isEditableTarget(event.target)) {
        write("Ignored " + combo + " — focus is in an input or textarea, so single-key shortcuts are off. Esc and Mod+K still resolve.");
      } else {
        write("No binding for " + combo + " in " + flowLabel(state.flow) + ".");
      }
    });

    setFlow("today-queue");
  }

  /* --------------------------------------------------------------- tabs demo */

  function initTabsDemo() {
    var tablist = byId("demo-tabs");
    if (!tablist) {
      return;
    }
    var tabs = toList(tablist.querySelectorAll('[role="tab"]'));
    if (!tabs.length) {
      return;
    }

    function select(tab, moveFocus) {
      tabs.forEach(function (t) {
        var selected = t === tab;
        t.setAttribute("aria-selected", selected ? "true" : "false");
        t.setAttribute("tabindex", selected ? "0" : "-1");
        t.classList.toggle("pw-tab--selected", selected);
        var panel = byId(t.getAttribute("aria-controls"));
        if (panel) {
          panel.hidden = !selected;
        }
      });
      if (moveFocus) {
        tab.focus();
      }
    }

    tabs.forEach(function (tab, index) {
      on(tab, "click", function () {
        select(tab, false);
      });
      on(tab, "keydown", function (event) {
        var next = null;
        if (event.key === "ArrowRight") {
          next = (index + 1) % tabs.length;
        } else if (event.key === "ArrowLeft") {
          next = (index - 1 + tabs.length) % tabs.length;
        } else if (event.key === "Home") {
          next = 0;
        } else if (event.key === "End") {
          next = tabs.length - 1;
        }
        if (next !== null) {
          event.preventDefault();
          select(tabs[next], true);
        }
      });
    });
  }

  /* ------------------------------------------------------- rule toggle demo */

  function initRuleToggleDemo() {
    var card = byId("demo-rule");
    var toggle = byId("demo-rule-toggle");
    var status = byId("demo-rule-status");
    var consequence = byId("demo-rule-consequence");
    var stateText = byId("demo-rule-state-text");
    if (!card || !toggle) {
      return;
    }
    on(toggle, "click", function () {
      var onNow = toggle.getAttribute("aria-checked") !== "true";
      toggle.setAttribute("aria-checked", onNow ? "true" : "false");
      toggle.setAttribute("aria-label", (onNow ? "Turn off rule: " : "Turn on rule: ") + "Konkan final notice");
      card.classList.toggle("pw-rule-card--off", !onNow);
      if (status) {
        status.textContent = onNow ? "On" : "Off";
        status.className = "pw-chip" + (onNow ? " pw-chip--brand" : "");
      }
      if (stateText) {
        stateText.textContent = onNow ? "On" : "Off since today";
      }
      if (consequence) {
        consequence.hidden = onNow;
      }
      showToast({
        message: onNow
          ? "Rule on again. I'll keep holding final notices for Konkan."
          : "Rule off. I'll go back to asking you about narrations like this.",
        links: [{
          label: "Undo",
          onClick: function () {
            toggle.click();
          }
        }]
      });
    });
  }

  /* --------------------------------------------------------- MoneyInput demo */

  function initMoneyInputDemo() {
    var inputA = byId("demo-mi-133");
    var inputB = byId("demo-mi-134");
    var remainder = byId("demo-mi-rem");
    var error = byId("demo-mi-error");
    if (!inputA || !inputB || !remainder) {
      return;
    }
    var PAYMENT = 167610;
    var MAX_A = 35950;
    var MAX_B = 131660;

    function update() {
      var a = parseAmount(inputA.value);
      var b = parseAmount(inputB.value);
      var total = a + b;
      var over = total - PAYMENT;
      remainder.textContent = formatINR(total) + " allocated · " +
        (over > 0 ? formatINR(over) + " over the payment" : formatINR(PAYMENT - total) + " unallocated");

      var message = "";
      if (over > 0) {
        message = formatINR(over) + " more than the payment";
      } else if (a > MAX_A) {
        message = "INV-133 has only ₹35,950 outstanding.";
      } else if (b > MAX_B) {
        message = "INV-134 has only ₹1,31,660 outstanding.";
      }
      if (error) {
        error.hidden = message === "";
        error.textContent = message;
      }
      inputA.setAttribute("aria-invalid", message && a > MAX_A && over <= 0 ? "true" : "false");
      inputB.setAttribute("aria-invalid", message && b > MAX_B && over <= 0 ? "true" : "false");
    }

    function bindInput(el, max) {
      on(el, "input", update);
      on(el, "focus", function () {
        if (typeof el.select === "function") {
          el.select();
        }
      });
      on(el, "blur", function () {
        var value = parseAmount(el.value);
        if (value > max) {
          value = max;
        }
        el.value = value.toLocaleString("en-IN");
        update();
      });
    }

    bindInput(inputA, MAX_A);
    bindInput(inputB, MAX_B);
    update();
  }

  /* ------------------------------------------------------ decision snooze demo */

  function initSnoozeDemo() {
    var card = byId("demo-snooze-card");
    var toggle = byId("demo-snooze-toggle");
    var menu = byId("demo-snooze-menu");
    var status = byId("demo-snooze-status");
    if (!card || !toggle || !menu) {
      return;
    }

    function closeMenu() {
      menu.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
    }

    on(toggle, "click", function () {
      var open = menu.hidden;
      menu.hidden = !open;
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) {
        var first = menu.querySelector("[data-snooze]");
        if (first) {
          first.focus();
        }
      }
    });
    on(toggle, "keydown", function (event) {
      if (event.key === "Escape" && !menu.hidden) {
        event.stopPropagation();
        closeMenu();
        toggle.focus();
      }
    });

    toList(menu.querySelectorAll("[data-snooze]")).forEach(function (btn) {
      on(btn, "click", function () {
        var until = btn.getAttribute("data-snooze") || "later";
        closeMenu();
        card.classList.add("pw-decision-card--disabled");
        toggle.disabled = true;
        if (status) {
          status.textContent = "Snoozed until " + until + ". It returns to the top of the queue with a 'Snoozed from 22 Dec' tag.";
        }
        showToast({
          message: "Snoozed until " + until + ". It will come back to the top of the queue.",
          links: [{
            label: "Undo",
            onClick: function () {
              card.classList.remove("pw-decision-card--disabled");
              toggle.disabled = false;
              if (status) {
                status.textContent = "Back in today's queue.";
              }
            }
          }]
        });
      });
    });
  }

  /* ------------------------------------------------------------------- start */

  try {
    initToastDemo();
    initKeyboardDemo();
    initTabsDemo();
    initRuleToggleDemo();
    initMoneyInputDemo();
    initSnoozeDemo();
  } catch (err) {
    // A broken demo must never take the static gallery down.
    if (typeof console !== "undefined" && console.error) {
      console.error("Gallery demo error:", err);
    }
  }
})();
