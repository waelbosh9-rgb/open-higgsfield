"use client";

import { useState, type ReactNode } from "react";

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

/* Suggestions only. Any language, dialect or country can be typed. */
const VOICES = [
  "Egyptian Arabic", "Gulf Arabic", "Levantine Arabic", "Iraqi Arabic", "Moroccan Darija", "Algerian Darija", "Tunisian Arabic", "Sudanese Arabic", "Modern Standard Arabic",
  "American English", "British English", "Australian English", "Indian English", "Nigerian English", "Nigerian Pidgin",
  "Mexican Spanish", "Spanish from Spain", "Argentine Spanish", "Colombian Spanish", "Brazilian Portuguese", "European Portuguese",
  "French", "Canadian French", "West African French", "German", "Swiss German", "Austrian German", "Italian", "Dutch", "Polish", "Romanian", "Greek", "Swedish",
  "Turkish", "Kurdish (Kurmanji)", "Kurdish (Sorani)", "Persian", "Dari", "Pashto", "Hebrew", "Amazigh", "Somali", "Amharic", "Swahili", "Hausa", "Yoruba", "Zulu",
  "Hindi", "Hinglish", "Urdu", "Punjabi", "Bengali", "Tamil", "Telugu", "Marathi", "Nepali", "Sinhala",
  "Mandarin (simplified)", "Mandarin (Taiwan)", "Cantonese", "Japanese", "Korean", "Vietnamese", "Thai", "Indonesian", "Malay", "Filipino (Taglish)",
  "Jamaican Patois", "Haitian Creole", "Trinidadian Creole", "Papiamento", "Cape Verdean Creole", "Mauritian Creole", "Tok Pisin", "Krio", "Ghanaian Pidgin", "Twi", "Wolof", "Igbo", "Lingala", "Kinyarwanda", "Tigrinya", "Malagasy",
  "Russian", "Ukrainian", "Kazakh", "Uzbek", "Azerbaijani", "Armenian", "Georgian",
];

export function Voices({ id }: { id: string }) {
  return <datalist id={id}>{VOICES.map((voice) => <option key={voice} value={voice} />)}</datalist>;
}

const QUICK = [
  { value: "", label: "As spoken" },
  { value: "English", label: "English" },
  { value: "Arabic", label: "العربية" },
  { value: "French", label: "Français" },
] as const;

/** The subtitle language: three in one press, any other by name. */
export function LanguageChoice({
  value,
  onPick,
  disabled,
  listId,
}: {
  value: string;
  onPick: (language: string) => void;
  disabled?: boolean;
  listId: string;
}) {
  const quick = QUICK.some((q) => q.value === value);
  const [other, setOther] = useState(quick ? "" : value);
  return (
    <div className="clp-language" role="group" aria-label="Subtitle language">
      {QUICK.map((q) => (
        <button key={q.value} type="button" className="clp-btn" aria-pressed={value === q.value} disabled={disabled} onClick={() => onPick(q.value)}>
          {q.label}
        </button>
      ))}
      <input
        list={listId}
        dir="auto"
        aria-label="Another language or dialect"
        placeholder="Another language…"
        maxLength={60}
        value={other}
        disabled={disabled}
        data-on={!quick}
        onChange={(event) => {
          setOther(event.target.value);
          /* Picking from the list sends the whole name in one go. */
          if (VOICES.includes(event.target.value)) onPick(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          if (other.trim().length > 1) onPick(other.trim());
        }}
        onBlur={() => {
          if (other.trim().length > 1 && other.trim() !== value) onPick(other.trim());
        }}
      />
      <Voices id={listId} />
    </div>
  );
}
