"use client";

import { signOut } from "firebase/auth";
import { LogOut } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { authErrorMessage } from "@/lib/auth-errors";
import { Spinner } from "./brand";

import {detach} from "@/app/_alerts/device";
export function LogoutButton() {
  const session = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");

  async function logout() {
    if (session.status !== "ready") return;
    setSigningOut(true);
    setError("");

    try {
      if(session.user)await detach(session.user).catch(()=>{});
      await signOut(session.auth);
    } catch (problem) {
      setError(authErrorMessage(problem, "We couldn’t log you out. Please try again."));
      setSigningOut(false);
    }
  }

  return (
    <div className="merchant-logout-control">
      <button className="merchant-logout" type="button" onClick={logout} disabled={signingOut}>
        {signingOut ? <Spinner /> : <LogOut aria-hidden="true" size={18} />}
        {signingOut ? "Logging out…" : "Log out"}
      </button>
      {error && <p className="merchant-notice merchant-notice--error" role="alert">{error}</p>}
    </div>
  );
}
