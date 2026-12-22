"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { Toast } from "@/components/ui/Toast";
import { STORAGE_KEY, useWorkspace } from "@/store/useWorkspace";
import { AskPanel } from "./AskPanel";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

function ShellSkeleton() {
  return (
    <div className="pw-shell-skeleton" aria-busy="true" aria-label="Loading workspace">
      <span className="pw-skeleton pw-skeleton--title" />
      <span className="pw-skeleton pw-skeleton--line pw-skeleton--medium" />
      <div className="pw-shell-skeleton__grid">
        <div className="pw-shell-skeleton__col">
          {[0, 1, 2].map((i) => (
            <div key={i} className="pw-shell-skeleton__card">
              <span className="pw-skeleton pw-skeleton--line pw-skeleton--short" />
              <span className="pw-skeleton pw-skeleton--title" />
              <span className="pw-skeleton pw-skeleton--line" />
              <span className="pw-skeleton pw-skeleton--line pw-skeleton--medium" />
            </div>
          ))}
        </div>
        <div className="pw-shell-skeleton__col">
          <div className="pw-shell-skeleton__card">
            <span className="pw-skeleton pw-skeleton--line pw-skeleton--short" />
            <span className="pw-skeleton pw-skeleton--title" />
            <span className="pw-skeleton pw-skeleton--line" />
            <span className="pw-skeleton pw-skeleton--line" />
          </div>
        </div>
      </div>
      <span className="pw-sr-only">Loading workspace…</span>
    </div>
  );
}

/**
 * Persistent application shell: sidebar, top bar, Ask panel overlay and the
 * toast region. Calls rehydrate() once after mount, handles ?fresh=1 and the
 * global shortcuts (Esc closes overlays, ⌘K / Ctrl+K focuses the Ask input).
 */
export function AppShell({ children }: { children: ReactNode }) {
  const hydrated = useWorkspace((s) => s.hydrated);
  const toasts = useWorkspace((s) => s.toasts);
  const router = useRouter();
  const pathname = usePathname();
  const askInputRef = useRef<HTMLInputElement | null>(null);

  // Rehydrate persisted state once after mount; ?fresh=1 clears the saved key first.
  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams(window.location.search);
    const fresh = params.get("fresh") === "1";
    if (fresh) {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Storage may be unavailable (private window); the seed state still loads.
      }
    }
    Promise.resolve(useWorkspace.persist.rehydrate()).then(() => {
      if (!cancelled) useWorkspace.getState().hydrate();
    });
    if (fresh) {
      params.delete("fresh");
      const qs = params.toString();
      router.replace(`${window.location.pathname}${qs ? `?${qs}` : ""}`);
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Global shortcuts: Esc closes the Ask panel; ⌘K / Ctrl+K focuses the Ask input.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        const st = useWorkspace.getState();
        if (st.ask.open) st.closeAsk();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        askInputRef.current?.focus();
        askInputRef.current?.select();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="pw-app">
      <a className="pw-skip-link" href="#pw-main">
        Skip to main content
      </a>
      <Sidebar />
      <div className="pw-app__main">
        <TopBar askInputRef={askInputRef} />
        <main className="pw-app__content" id="pw-main" key={pathname}>
          {hydrated ? children : <ShellSkeleton />}
        </main>
      </div>
      <AskPanel />
      <div className="pw-toast-region" aria-live="polite" aria-atomic="false">
        {hydrated ? toasts.map((t) => <Toast key={t.id} toast={t} />) : null}
      </div>
    </div>
  );
}
