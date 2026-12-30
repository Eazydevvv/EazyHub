"use client";
import {PaymentSettings} from "../../_orders/settings";

import type { User } from "firebase/auth";
import { sendPasswordResetEmail } from "firebase/auth";
import { KeyRound, UserRound } from "lucide-react";
import { useState } from "react";
import { Workspace } from "./workspace";
import { Spinner } from "./brand";

function AccountPanel({ user }: { user: User }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function reset() {
    if (!user.email) return;
    setBusy(true);
    try {
      const { auth } = await import("@/lib/firebase");
      await sendPasswordResetEmail(auth, user.email);
      setMessage("Password reset email sent. Check your inbox.");
    } catch {
      setMessage("Couldn’t send the reset email. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="merchant-dashboard">
    <header className="merchant-dashboard-intro"><h1>Account Settings</h1><p className="merchant-description">Manage your profile, payments and delivery.</p></header>
    <section className="merchant-settings-panel account-settings">
      <div className="merchant-inline-icon"><UserRound size={21} aria-hidden="true" /><h2>Your profile</h2></div>
      <dl><dt>Name</dt><dd>{user.displayName || "Name unavailable"}</dd><dt>Sign-in email</dt><dd>{user.email || "Email unavailable"}</dd></dl>
      <button className="merchant-logout" type="button" disabled={busy || !user.email} onClick={() => void reset()}>
        {busy ? <Spinner /> : <KeyRound size={17} aria-hidden="true" />} Send password reset email
      </button>
      {message && <p role="status">{message}</p>}
    </section>
    <PaymentSettings user={user}/>
  </main>;
}

export function MerchantAccount() {
  return <Workspace>{(user) => <AccountPanel key={user.uid} user={user} />}</Workspace>;
}
