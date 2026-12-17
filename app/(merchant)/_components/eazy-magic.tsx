"use client";

import type { User } from "firebase/auth";
import { Sparkles, Undo2 } from "lucide-react";
import { useId, useState } from "react";
import { MAGIC_ALLOWANCE, writingOperations, type WritingOperation, type WritingTarget, type MagicRequest, type MagicResult } from "@/lib/magic/types";
import { Spinner } from "./brand";

export function useEazyMagic(user: User) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [remaining, setRemaining] = useState<number>();

  async function generate(input: MagicRequest) {
    if (busy) return null;
    setBusy(true);
    setError("");

    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/eazy-magic", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(input),
      });
      const payload = await response.json() as MagicResult & { message?: string };
      if (!response.ok || payload.suggestion?.action !== input.action) {
        setError(payload.message ?? "Eazy Magic couldn’t generate a suggestion. Try again.");
        return null;
      }
      setRemaining(payload.remaining);
      return payload.suggestion;
    } catch {
      setError("Eazy Magic couldn’t connect. Check your connection and try again.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, remaining, generate };
}

export function MagicStatus({ available, error, remaining }: {
  available: boolean; error: string; remaining?: number;
}) {
  if (!available) return <p className="merchant-field-hint">Eazy Magic is unavailable right now. You can still edit manually.</p>;

  return (
    <>
      {error
        ? <p className="merchant-notice merchant-notice--error" role="alert">{error}</p>
        : <p className="merchant-field-hint" role="status">
          {remaining === undefined
            ? `${MAGIC_ALLOWANCE} successful generations per active subscription year.`
            : `${remaining} ${remaining === 1 ? "generation" : "generations"} left this subscription year.`}
        </p>}
    </>
  );
}

export function WritingAssist({ available, user, productId, value, target, apply }: {
  available: boolean; user: User; productId?: string; value: string; target: WritingTarget; apply: (value: string) => void;
}) {
  const magic = useEazyMagic(user);
  const id = useId();
  const [operation, setOperation] = useState<WritingOperation>("improve");
  const [suggestion, setSuggestion] = useState<{ original: string; text: string }>();
  const [undo, setUndo] = useState<{ original: string; text: string }>();

  async function suggest() {
    setSuggestion(undefined);
    const result = await magic.generate({ action: "writing", target, operation, text: value, ...(productId ? { productId } : {}) });
    if (result?.action === "writing") setSuggestion({ original: value, text: result.text });
  }

  return (
    <details className="merchant-magic writing-assist">
      <summary><Sparkles size={16} aria-hidden="true" /> Writing assistance</summary>
      <div className="merchant-field">
        <label htmlFor={id}>Edit this text</label>
        <select id={id} disabled={!available || magic.busy} value={operation} onChange={(event) => setOperation(event.target.value as WritingOperation)}>
          {Object.entries(writingOperations).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </div>
      <button type="button" className="merchant-logout" disabled={!available || magic.busy || magic.remaining === 0 || value.trim().length < 3}
        onClick={() => { void suggest(); }}>
        {magic.busy ? <Spinner /> : <Sparkles size={17} aria-hidden="true" />}
        {magic.busy ? "Preparing suggestion…" : "Get suggestion"}
      </button>
      <MagicStatus available={available} error={magic.error} remaining={magic.remaining} />
      {suggestion && (
        <div className="merchant-magic-preview" aria-label="Suggested description">
          <p>{suggestion.text}</p>
          {value !== suggestion.original && <p>Your text changed while this suggestion was open. Try again to use the current version.</p>}
          <div>
            <button type="button" className="merchant-button" disabled={value !== suggestion.original}
              onClick={() => { apply(suggestion.text); setUndo(suggestion); setSuggestion(undefined); }}>Use suggestion</button>
            <button type="button" className="merchant-logout" onClick={() => setSuggestion(undefined)}>Discard</button>
          </div>
        </div>
      )}
      {undo && value === undo.text && <button type="button" className="merchant-logout"
        onClick={() => { apply(undo.original); setUndo(undefined); }}><Undo2 size={16} aria-hidden="true" /> Undo suggestion</button>}
    </details>
  );
}
