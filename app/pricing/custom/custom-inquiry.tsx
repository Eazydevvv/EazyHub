"use client";
import {PolicyLinks} from "@/app/_policies/links";

import { ClipboardList, MessageCircle, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { briefFields, briefKeys, emptyBrief, formatBrief, validBrief, type Brief } from "@/lib/custom-brief";
import { supportLink } from "@/lib/support";

export function CustomInquiry({ ai }: { ai: boolean }) {
  const [details, setDetails] = useState<Brief>({ ...emptyBrief });
  const [review, setReview] = useState<Brief>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [contactField, setContactField] = useState("");
  const submitted = validBrief(details);
  const reviewed = validBrief(review);

  async function generate() {
    if (!submitted || busy) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/custom-brief", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brief: submitted, contactField }) });
      const result = await response.json();
      if (!response.ok) { setMessage(result.message ?? "Couldn’t draft a brief. Use the manual form."); return; }
      const brief = validBrief(result.brief);
      if (brief) setReview(brief);
    } catch { setMessage("Couldn’t connect to AI drafting. You can continue manually."); }
    finally { setBusy(false); }
  }

  function manual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitted) { setReview(submitted); setMessage(""); }
  }

  return <div className="custom-inquiry-panels">
    <form onSubmit={manual} aria-label="Website project details">
      <h2>Project details</h2>
      {briefKeys.map((key) => <label key={key}>{briefFields[key].label}{key === "pages" || key === "features" ? " (optional)" : ""}
        <textarea rows={3} value={details[key]} maxLength={briefFields[key].max} required={key === "business" || key === "project"}
          onChange={(event) => setDetails({ ...details, [key]: event.target.value })} />
      </label>)}
      <input type="hidden" name="contact-field" value={contactField} onChange={(event) => setContactField(event.target.value)} />
      <PolicyLinks />
      <div className="custom-actions">
        <button type="submit" disabled={!submitted || busy}>Review manual brief</button>
        {ai && <button type="button" disabled={!submitted || busy} onClick={() => void generate()}><Sparkles size={17} aria-hidden="true" /> {busy ? "Drafting…" : "Draft with Eazy Magic"}</button>}
      </div>
      {message && <p role="status">{message}</p>}
      {!ai && <p>Review your brief and send it to us on WhatsApp.</p>}
    </form>
    <section aria-label="Reviewed project brief">
      <h2>Review your brief</h2>
      {review ? briefKeys.map((key) => <label key={key}>{briefFields[key].label}
        <textarea rows={3} value={review[key]} maxLength={briefFields[key].max}
          onChange={(event) => setReview({ ...review, [key]: event.target.value })} />
      </label>) : <div className="custom-empty">
        <ClipboardList size={24} aria-hidden="true" />
        <p>Review your project details to edit the brief here before opening WhatsApp.</p>
      </div>}
      <div className="custom-actions">
        {reviewed && <a href={supportLink(formatBrief(reviewed))} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={18} aria-hidden="true" /> Open brief in WhatsApp
        </a>}
        <a className="custom-direct" href={supportLink("Hello EazyHub, I’d like to discuss a custom website and request a quotation.")} target="_blank" rel="noopener noreferrer">Contact us directly on WhatsApp</a>
      </div>
    </section>
  </div>;
}
