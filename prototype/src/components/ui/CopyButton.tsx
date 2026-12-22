"use client";

import { useState } from "react";
import { cx } from "@/lib/format";

export interface CopyButtonProps {
  text: string;
  label?: string;
  className?: string;
}

/** Small ghost button that copies text to the clipboard and confirms inline. */
export function CopyButton({ text, label = "Copy", className }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={cx("pw-btn pw-btn--ghost pw-btn--small", className)}
      aria-label={`${label} narration`}
      onClick={() => {
        const done = () => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        };
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(text).then(done, done);
        } else {
          done();
        }
      }}
    >
      {copied ? "Copied" : label}
    </button>
  );
}
