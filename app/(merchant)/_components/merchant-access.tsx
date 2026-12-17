"use client";

import { FirebaseError } from "firebase/app";
import type { User } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/lib/auth-context";
import type { Business } from "@/lib/business";
import { watchBusiness } from "@/lib/business-store";
import { AuthUnavailable, RetryNotice, Spinner } from "./brand";
import { LogoutButton } from "./logout-button";

type BusinessState =
  | { status: "loading" }
  | { status: "error"; code?: string }
  | { status: "ready"; business: Business | null };

const loadMessages: Partial<Record<string, string>> = {
  "permission-denied": "Firestore denied access to your shop details.",
  unauthenticated: "We couldn’t verify your sign-in. Log out and log in again.",
  "not-found": "We couldn’t find the Firestore database for EazyHub.",
  unavailable: "We couldn’t connect to Firestore. Check your internet connection and try again.",
  "deadline-exceeded": "Firestore took too long to respond. Please try again.",
};

const setupHints: Partial<Record<string, string>> = {
  "permission-denied": "Check that firestore.rules is published to the default database in the same Firebase project used for sign-in.",
  "not-found": "Check that the default Cloud Firestore database exists in your Firebase project.",
  "failed-precondition": "Check the default Cloud Firestore database and its configuration in the Firebase Console.",
  "invalid-argument": "Check that the app’s Firebase project configuration is complete.",
};

function LoadingGate({ message }: { message: string }) {
  return (
    <main className="merchant-gate">
      <p className="merchant-inline-icon" role="status"><Spinner /> {message}</p>
    </main>
  );
}

function BusinessAccess({
  user,
  onboarding,
  children,
}: {
  user: User;
  onboarding: boolean;
  children: (user: User, business: Business | null) => ReactNode;
}) {
  const router = useRouter();
  const [state, setState] = useState<BusinessState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    let stopWatching: (() => void) | undefined;

    function handleError(error: unknown) {
      if (active) {
        setState({ status: "error", code: error instanceof FirebaseError ? error.code : undefined });
      }
    }

    watchBusiness(user.uid, (business) => {
      if (active) setState({ status: "ready", business });
    }, handleError).then((unsubscribe) => {
      if (active) stopWatching = unsubscribe;
      else unsubscribe();
    }).catch(handleError);

    return () => {
      active = false;
      stopWatching?.();
    };
  }, [attempt, user.uid]);

  const redirect = state.status === "ready" && Boolean(state.business) === onboarding
    ? onboarding ? "/dashboard" : "/onboarding"
    : null;

  useEffect(() => {
    if (redirect) router.replace(redirect);
  }, [redirect, router]);

  if (state.status === "error") {
    const code = state.code ?? "unknown";
    const detail = process.env.NODE_ENV === "development"
      ? [`Firestore (${code}).`, setupHints[code]].filter(Boolean).join(" ")
      : undefined;

    return (
      <main className="merchant-gate">
        <div className="grid max-w-md gap-3">
          <RetryNotice
            message={loadMessages[code] ?? "We couldn’t load your business."}
            detail={detail}
            onRetry={() => {
              setState({ status: "loading" });
              setAttempt((previous) => previous + 1);
            }}
          />
          <LogoutButton />
        </div>
      </main>
    );
  }

  if (state.status === "loading") return <LoadingGate message="Checking your business…" />;
  if (redirect) {
    return <LoadingGate message={onboarding ? "Opening your dashboard…" : "Opening shop setup…"} />;
  }

  return children(user, state.business);
}

export function MerchantAccess({
  onboarding = false,
  children,
}: {
  onboarding?: boolean;
  children: (user: User, business: Business | null) => ReactNode;
}) {
  const session = useAuth();
  const router = useRouter();
  const signedOut = session.status === "ready" && !session.user;

  useEffect(() => {
    if (signedOut) router.replace("/login");
  }, [router, signedOut]);

  if (session.status === "unavailable") {
    return <main className="merchant-gate"><AuthUnavailable /></main>;
  }

  if (session.status === "loading" || !session.user) {
    return <LoadingGate message={signedOut ? "Taking you to log in…" : "Checking your session…"} />;
  }

  return (
    <BusinessAccess key={session.user.uid} user={session.user} onboarding={onboarding}>
      {children}
    </BusinessAccess>
  );
}
