"use client";
import {PolicyLinks} from "@/app/_policies/links";

import { recordSignup } from "@/app/_components/campaign";
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import { ArrowRight, ArrowUpRight, Check, Eye, EyeOff, LockKeyhole, LogIn, Mail, Send, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/lib/auth-context";
import { authErrorCode, authErrorMessage } from "@/lib/auth-errors";
import { AuthUnavailable, Brand, Spinner } from "./brand";

const fields = {
  fullName: { label: "Full name", type: "text", autoComplete: "name", placeholder: "e.g. Ada Okafor" },
  email: { label: "Email address", type: "email", autoComplete: "email", placeholder: "you@example.com" },
  password: { label: "Password", type: "password", autoComplete: "new-password" },
  confirmPassword: { label: "Confirm password", type: "password", autoComplete: "new-password" },
};

type Field = keyof typeof fields;
const fieldIcons = { fullName: UserRound, email: Mail, password: LockKeyhole, confirmPassword: LockKeyhole };
type FieldErrors = Partial<Record<Field, string>>;

const screens = {
  signup: {
    title: "Start your business",
    description: "Create your online shop today.",
    fields: ["fullName", "email", "password", "confirmPassword"],
    action: "Create account",
    pending: "Creating account…",
    fallback: "We couldn’t create your account. Please try again.",
  },
  login: {
    title: "Welcome back",
    description: "Log in to manage your business.",
    fields: ["email", "password"],
    action: "Log in",
    pending: "Logging in…",
    fallback: "We couldn’t log you in. Please try again.",
  },
  reset: {
    title: "Reset your password",
    description: "Enter your account email to get a password reset link.",
    fields: ["email"],
    action: "Send reset link",
    pending: "Sending link…",
    fallback: "We couldn’t send the reset link. Please try again.",
  },
} satisfies Record<string, {
  title: string;
  description: string;
  fields: Field[];
  action: string;
  pending: string;
  fallback: string;
}>;

type Mode = keyof typeof screens;

export function AuthForm({ mode }: { mode: Mode }) {
  const screen = screens[mode];
  const session = useAuth();
  const router = useRouter();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [requestError, setRequestError] = useState("");
  const [visiblePasswords, setVisiblePasswords] = useState<Partial<Record<Field, boolean>>>({});
  const [resetSent, setResetSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [complete, setComplete] = useState(false);
  const [createdUserId, setCreatedUserId] = useState<string | null>(null);

  useEffect(() => {
    if (!complete || session.status !== "ready" || !session.user) {
      return;
    }

    let cancelled = false;

    void session.user.getIdTokenResult(true)
      .then(({ claims }) => {
        if (!cancelled) {
          router.replace(claims.founder === true ? "/admin" : "/dashboard");
        }
      })
      .catch(() => {
        if (!cancelled) router.replace("/dashboard");
      });

    return () => {
      cancelled = true;
    };
  }, [complete, router, session]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (session.status !== "ready" || submitting || complete) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const emailInput = form.elements.namedItem("email") as HTMLInputElement;
    const email = emailInput.value.trim();
    const fullName = String(data.get("fullName") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const errors: FieldErrors = {};

    if (!email || emailInput.validity.typeMismatch) errors.email = "Enter a valid email address.";
    if (mode === "login" && !password) errors.password = "Enter your password.";

    if (mode === "signup") {
      if (!fullName) errors.fullName = "Enter your full name.";
      if (!createdUserId) {
        if (password.length < 6) errors.password = "Use at least 6 characters.";
        if (!data.get("confirmPassword")) {
          errors.confirmPassword = "Enter your password again.";
        } else if (data.get("confirmPassword") !== password) {
          errors.confirmPassword = "The passwords don’t match.";
        }
      }
    }

    setFieldErrors(errors);
    setRequestError("");
    setResetSent(false);

    const firstInvalid = screen.fields.find((field) => errors[field]);
    if (firstInvalid) {
      (form.elements.namedItem(firstInvalid) as HTMLInputElement).focus();
      return;
    }

    const { auth } = session;
    setSubmitting(true);

    try {
      if (mode === "reset") {
        try {
          await sendPasswordResetEmail(auth, email);
        } catch (error) {
          if (authErrorCode(error) !== "auth/user-not-found") throw error;
        }
        setResetSent(true);
        return;
      }

      if (mode === "signup") {
        const profileToRetry = auth.currentUser;
        if (createdUserId && profileToRetry?.uid !== createdUserId) {
          setRequestError("Your account was created. Log in again to open your dashboard.");
          return;
        }

        const user = createdUserId && profileToRetry
          ? profileToRetry
          : (await createUserWithEmailAndPassword(auth, email, password)).user;
        setCreatedUserId(user.uid);
        void recordSignup(user);

        try {
          await updateProfile(user, { displayName: fullName });
        } catch {
          setRequestError("Your account was created. We couldn’t save your name. Please try again.");
          return;
        }
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }

      setComplete(true);
    } catch (error) {
      if (process.env.NODE_ENV === "development") {
        console.warn("EAZYHUB AUTH ERROR", {
          code: authErrorCode(error),
          project: auth.app.options.projectId,
          mode,
        });
      }
      setRequestError(authErrorMessage(error, screen.fallback));
    } finally {
      setSubmitting(false);
    }
  }

  const ActionIcon = mode === "reset" ? Send : mode === "login" ? LogIn : ArrowRight;
  let buttonLabel = createdUserId ? "Save name" : screen.action;
  if (session.status === "loading") buttonLabel = "Connecting…";
  if (submitting) buttonLabel = createdUserId ? "Saving name…" : screen.pending;
  if (complete) buttonLabel = "Opening dashboard…";

  return (
    <main className="merchant-auth">
      <div className="merchant-auth-main">
        <header><Brand href="/" /></header>
        <section className="merchant-auth-card" aria-labelledby="auth-title">
          <h1 id="auth-title">{screen.title}</h1>
          <p className="merchant-description">{screen.description}</p>

          <form className="merchant-form" noValidate onSubmit={handleSubmit}>
            {screen.fields
              .filter((name) => !createdUserId || (name !== "password" && name !== "confirmPassword"))
              .map((name) => {
                const field = fields[name];
                const FieldIcon = fieldIcons[name];
                const error = fieldErrors[name];
                const showPasswordHint = mode === "signup" && name === "password";
                return (
                  <div className="merchant-field" key={name}>
                    <label htmlFor={name}>{field.label}</label>
                    <div className="business-input-icon">
                      <FieldIcon aria-hidden="true" size={17} />
                      <input
                        id={name}
                        name={name}
                        type={field.type === "password" && visiblePasswords[name] ? "text" : field.type}
                        autoComplete={mode === "login" && name === "password" ? "current-password" : field.autoComplete}
                        placeholder={"placeholder" in field ? field.placeholder : undefined}
                        required
                        readOnly={createdUserId !== null && name === "email"}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={error || showPasswordHint ? `${name}-description` : undefined}
                      />
                      {field.type === "password" && (
                        <button
                          type="button"
                          className="auth-password-toggle"
                          aria-label={visiblePasswords[name] ? `Hide ${field.label.toLowerCase()}` : `Show ${field.label.toLowerCase()}`}
                          onClick={() =>
                            setVisiblePasswords((previous) => ({
                              ...previous,
                              [name]: !previous[name],
                            }))
                          }
                        >
                          {visiblePasswords[name] ? (
                            <EyeOff size={19} aria-hidden="true" />
                          ) : (
                            <Eye size={19} aria-hidden="true" />
                          )}
                        </button>
                      )}
                    </div>
                    {(error || showPasswordHint) && (
                      <p id={`${name}-description`} className={error ? "merchant-field-error" : "merchant-field-hint"}>
                        {error ?? "Use at least 6 characters."}
                      </p>
                    )}
                  </div>
                );
              })}

            {mode === "login" && (
              <Link className="merchant-forgot" href="/forgot-password">Forgot password?</Link>
            )}
            {session.status === "unavailable" && <AuthUnavailable />}
            {requestError && <p className="merchant-notice merchant-notice--error" role="alert">{requestError}</p>}
            {resetSent && (
              <p className="merchant-notice merchant-inline-icon" role="status">
                <Check aria-hidden="true" size={18} />
                If an account exists for that email, you’ll receive a reset link. Check your inbox and spam folder.
              </p>
            )}

            {mode === "signup" && <PolicyLinks signup />}
            <button
              className="merchant-button"
              disabled={session.status !== "ready" || submitting || complete}
              type="submit"
            >
              {session.status === "loading" || submitting || complete
                ? <Spinner />
                : <ActionIcon aria-hidden="true" size={17} />}
              {buttonLabel}
            </button>
          </form>

          <p className="merchant-auth-footer">
            {mode === "signup" && <>Already registered? <Link href="/login">Log in</Link></>}
            {mode === "login" && <>New to EazyHub? <Link href="/signup">Create an account</Link></>}
            {mode === "reset" && <Link href="/login">Back to log in</Link>}
          </p>
        </section>
      </div>
      <aside className="merchant-auth-aside">
        <div className="merchant-auth-aside-copy">
          <p className="merchant-aside-title">Your shop.<br />On your terms.</p>
          <p>Give your customers one place to browse and order through WhatsApp.</p>
        </div>
        <Link href="/demo">Explore the sample storefront <ArrowUpRight aria-hidden="true" size={18} /></Link>
      </aside>
    </main>
  );
}
