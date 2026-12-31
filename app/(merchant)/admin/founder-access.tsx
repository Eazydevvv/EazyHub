"use client";

import { LoadingView } from "@/app/_components/loading-view";
import type { User } from "firebase/auth";
import { LockKeyhole } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/lib/auth-context";
import { Brand, RetryNotice } from "../_components/brand";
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
    return <LoadingView message="Checking founder access…" />;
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
    return <LoadingView message="Checking your session…" />;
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

import {BellBox} from "@/app/_alerts/bell";
export function FounderHeader() {
  const session=useAuth();
  return (
    <header className="founder-header">
      <Brand />
      {session.status==="ready"&&session.user&&<BellBox key={session.user.uid} user={session.user} founder/>}
      <nav aria-label="Founder navigation"><Link href="/admin">Businesses</Link></nav>
      <LogoutButton />
    </header>
  );
}
