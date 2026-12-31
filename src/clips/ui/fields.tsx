"use client";

import type { ReactNode } from "react";

export function Choice<T extends string | number>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (next: T) => void;
  disabled?: boolean;
}) {
  return (
    <label className="clp-field">
      <span>{label}</span>
      <select
        value={String(value)}
        disabled={disabled}
        onChange={(event) => {
          const next = options.find((o) => String(o.value) === event.target.value);
          if (next) onChange(next.value);
        }}
      >
        {options.map((option) => (
          <option key={String(option.value)} value={String(option.value)}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Toggle({
  checked,
  onChange,
  children,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <label className="clp-toggle">
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

export const REFRAME_LABELS = [
  { value: "follow", label: "Follow the subject" },
  { value: "fit", label: "Whole picture, blurred edges" },
] as const;

export const CAPTION_LABELS = [
  { value: "pop", label: "Word by word" },
  { value: "clean", label: "Plain lines" },
  { value: "off", label: "None" },
] as const;

export const RIGHTS_LABELS = [
  { value: "unsure", label: "Not sure (publishing locked)" },
  { value: "mine", label: "It is my video" },
  { value: "licensed", label: "I have the owner's permission" },
  { value: "cc", label: "It is Creative Commons" },
] as const;
