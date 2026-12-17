"use client";

import { LoaderCircle, RotateCw } from "lucide-react";
import Link from "next/link";

export function Brand({ href = "/" }: { href?: "/" | "/dashboard" }) {
  return (
    <Link className="merchant-brand" href={href} aria-label="EazyHub">
      eazyhub<span aria-hidden="true">.</span>
    </Link>
  );
}

export function Spinner() {
  return <LoaderCircle className="merchant-spinner" aria-hidden="true" />;
}

export function LoadingCards({ label }: { label: string }) {
  return <div className="skeleton-list" role="status" aria-label={label}>
    <div className="merchant-skeleton" /><div className="merchant-skeleton" /><div className="merchant-skeleton" />
  </div>;
}

export function RetryNotice({
  message,
  detail,
  onRetry,
}: {
  message: string;
  detail?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="merchant-notice merchant-notice--error" role="alert">
      <p>{message}</p>
      {detail && <p className="mt-2 text-xs">{detail}</p>}
      <button
        className="merchant-text-button merchant-inline-icon"
        type="button"
        onClick={onRetry ?? (() => window.location.reload())}
      >
        <RotateCw aria-hidden="true" size={15} /> {onRetry ? "Try again" : "Refresh page"}
      </button>
    </div>
  );
}

export function AuthUnavailable() {
  return <RetryNotice message="We couldn’t connect to EazyHub. Refresh the page to try again." />;
}
