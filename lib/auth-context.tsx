"use client";

import { onAuthStateChanged, type Auth, type User } from "firebase/auth";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type Session =
  | { status: "loading" }
  | { status: "unavailable" }
  | { status: "ready"; auth: Auth; user: User | null };

const AuthContext = createContext<Session>({ status: "loading" });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>({ status: "loading" });

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    import("./firebase")
      .then(({ auth }) => {
        if (active) {
          unsubscribe = onAuthStateChanged(auth, (user) => {
            setSession({ status: "ready", auth, user });
          });
        }
      })
      .catch(() => {
        if (active) setSession({ status: "unavailable" });
      });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  return <AuthContext.Provider value={session}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
