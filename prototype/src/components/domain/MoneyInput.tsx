"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { cx } from "@/lib/format";

export interface MoneyQuick {
  label: string;
  value: number;
}

export interface MoneyInputProps {
  id?: string;
  label?: string;
  /** Whole rupees; 0 renders as an empty field. */
  value: number;
  onChange: (value: number) => void;
  quick?: MoneyQuick[];
  remainder?: ReactNode;
  error?: string | null;
  disabled?: boolean;
  ariaLabel?: string;
  placeholder?: string;
  className?: string;
  /** Suffix shown after the formatted figure in the input (rarely needed). */
  showPrefix?: boolean;
}

function formatIndian(n: number): string {
  if (!Number.isFinite(n) || n === 0) return "";
  return Math.round(n).toLocaleString("en-IN");
}

function parseDigits(text: string): number {
  const digits = text.replace(/[^0-9]/g, "");
  if (!digits) return 0;
  const n = Number(digits);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

/**
 * Right-aligned rupee input with Indian grouping on blur, tabular numerals
 * and quick "Full"/"Balance" links. Whole rupees only: paise are stripped
 * (rounded to the nearest rupee on parse).
 */
export function MoneyInput({
  id,
  label,
  value,
  onChange,
  quick = [],
  remainder,
  error,
  disabled = false,
  ariaLabel,
  placeholder = "0",
  className,
  showPrefix = true,
}: MoneyInputProps) {
  const autoId = useId();
  const inputId = id ?? `mi-${autoId}`;
  const remId = `${inputId}-rem`;
  const errId = `${inputId}-err`;
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value ? String(value) : "");

  useEffect(() => {
    if (!editing) setText(value ? String(value) : "");
  }, [value, editing]);

  const describedBy = [remainder ? remId : null, error ? errId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cx("pw-money-input", error && "pw-money-input--error", disabled && "pw-money-input--disabled", className)}>
      {label ? (
        <label className="pw-money-input__label" htmlFor={inputId}>
          {label}
        </label>
      ) : null}
      <div className="pw-money-input__field">
        {showPrefix ? (
          <span className="pw-money-input__prefix" aria-hidden="true">
            ₹
          </span>
        ) : null}
        <input
          id={inputId}
          className="pw-money-input__control pw-amount pw-amount--right"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={editing ? text : formatIndian(value)}
          placeholder={placeholder}
          disabled={disabled}
          aria-label={ariaLabel ?? label}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onFocus={(e) => {
            setEditing(true);
            setText(value ? String(value) : "");
            e.currentTarget.select();
          }}
          onChange={(e) => {
            const raw = e.target.value;
            setText(raw);
            onChange(parseDigits(raw));
          }}
          onBlur={() => setEditing(false)}
        />
        {quick.length > 0 && !disabled ? (
          <span className="pw-money-input__quick">
            {quick.map((q) => (
              <button
                key={q.label}
                type="button"
                className="pw-money-input__quick-btn"
                aria-label={`${q.label} for ${ariaLabel ?? label ?? "amount"}`}
                onClick={() => {
                  setEditing(false);
                  onChange(Math.max(0, Math.round(q.value)));
                }}
              >
                {q.label}
              </button>
            ))}
          </span>
        ) : null}
      </div>
      {remainder ? (
        <p className="pw-money-input__remainder" id={remId}>
          {remainder}
        </p>
      ) : null}
      {error ? (
        <p className="pw-money-input__error" id={errId} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
