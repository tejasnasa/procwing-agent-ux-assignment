import type { ReactNode } from "react";
import { cx } from "@/lib/format";

export interface AgentNoteProps {
  band: "clear" | "call" | "unsure" | "default";
  children: ReactNode;
  className?: string;
}

/** ProcWing's first-person explanation: left border in the band colour, a mark, one or two sentences. */
export function AgentNote({ band, children, className }: AgentNoteProps) {
  return (
    <div className={cx("pw-agent-note", `pw-agent-note--${band}`, className)} role="note" aria-label="Note from ProcWing">
      <span className="pw-agent-note__mark">ProcWing</span>
      <p className="pw-agent-note__text">{children}</p>
    </div>
  );
}
