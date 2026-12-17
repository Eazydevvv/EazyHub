"use client";

import type { User } from "firebase/auth";
import { LockKeyhole } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/lib/auth-context";
import { Brand, RetryNotice, Spinner } from "../_components/brand";
import { LogoutButton } from "../_components/logout-button";

function CheckFounder({ user, children }: { user: User; children: (user: User) => ReactNode }) {
  const [access, setAccess] = useState<"checking" | "granted" | "denied" | "error">("checking");

  useEffect(() => {
    let active = true;
    user.getIdTokenResult(true).then(
      (result) => { if (active) setAccess(result.claims.founder === true ? "granted" : "denied"); },
      () => { if (active) setAccess("error"); },
    );
    return () => { active = false; };
  }, [user]);

  if (access === "granted") return <>{children(user)}</>;
  if (access === "checking") {
    return <main className="merchant-gate"><p className="merchant-inline-icon" role="status"><Spinner /> Checking founder access…</p></main>;
  }
  if (access === "error") {
    return <main className="merchant-gate"><RetryNotice message="Couldn’t verify founder access. Please try again." /></main>;
  }

  return (
    <main className="merchant-gate">
      <div className="grid max-w-md justify-items-start gap-3">
        <LockKeyhole size={23} aria-hidden="true" />
        <h1>Founder access required</h1>
        <Link href="/dashboard" className="merchant-button">Back to dashboard</Link>
        <LogoutButton />
      </div>
    </main>
  );
}

export function FounderAccess({ children }: { children: (user: User) => ReactNode }) {
  const session = useAuth();
  if (session.status === "loading") {
    return <main className="merchant-gate"><p className="merchant-inline-icon" role="status"><Spinner /> Checking your session…</p></main>;
  }
  if (session.status === "unavailable") {
    return <main className="merchant-gate"><RetryNotice message="Couldn’t connect to EazyHub. Please try again." /></main>;
  }
  if (!session.user) {
    return (
      <main className="merchant-gate">
        <div className="grid max-w-md justify-items-start gap-3">
          <LockKeyhole size={23} aria-hidden="true" />
          <h1>Founder sign-in</h1>
          <Link href="/login" className="merchant-button">Log in</Link>
        </div>
      </main>
    );
  }

  return <CheckFounder key={session.user.uid} user={session.user}>{children}</CheckFounder>;
}

export function FounderHeader() {
  return (
    <header className="founder-header">
      <Brand />
      <nav aria-label="Founder navigation"><Link href="/admin">Businesses</Link></nav>
      <LogoutButton />
    </header>
  );
}
