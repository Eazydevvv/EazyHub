"use client";

import { LaunchReport } from "./launch-report";
import type { User } from "firebase/auth";
import { ArrowLeft, ArrowRight, Check, Clock3, ExternalLink, Eye, Globe2, Pause, Search, Store, Wallet } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { SHOP_DOMAIN, type Business } from "@/lib/business";
import {
  parseSubscriptionDate, recordSubscriptionPayment, reviewShop, setModeration, watchFounderRecords, type FounderApproval,
  type FounderRecords, type FounderSubscription, type ModerationState,
} from "@/lib/founder-store";
import { LoadingCards, RetryNotice, Spinner } from "../_components/brand";
import { FounderAccess, FounderHeader } from "./founder-access";

const PAGE_SIZE = 12;
const statuses = { draft: "Draft", live: "Live", paused: "Paused" } as const;

type Owner = { uid: string; name?: string; email?: string };
type OwnerLookup = { status: "loading" | "ready" | "unavailable"; owners: Record<string, Owner> };

const dateFormat = new Intl.DateTimeFormat("en-NG", {
  dateStyle: "medium", timeZone: "Africa/Lagos",
});

function useFounderRecords() {
  const [records, setRecords] = useState<FounderRecords>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let stop: (() => void) | undefined;

    function fail() { if (active) setFailed(true); }
    watchFounderRecords((next) => { if (active) setRecords(next); }, fail).then((unsubscribe) => {
      if (active) stop = unsubscribe;
      else unsubscribe();
    }).catch(fail);

    return () => { active = false; stop?.(); };
  }, []);
  return { records, failed };
}

function useOwners(user: User, ownerKey: string) {
  const [lookup, setLookup] = useState<OwnerLookup>({ status: "loading", owners: {} });

  useEffect(() => {
    if (!ownerKey) return;
    const controller = new AbortController();

    async function load() {
      const owners: Record<string, Owner> = {};
      try {
        const token = await user.getIdToken();
        const uids = ownerKey.split(",");
        for (let start = 0; start < uids.length; start += 50) {
          const response = await fetch("/api/admin/owners", {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify({ owners: uids.slice(start, start + 50) }),
            signal: controller.signal,
          });
          if (!response.ok) throw new Error("Owner lookup unavailable");
          const data: { owners: Owner[] } = await response.json();
          for (const owner of data.owners) owners[owner.uid] = owner;
          if (!controller.signal.aborted) setLookup({ status: "loading", owners: { ...owners } });
        }

        if (!controller.signal.aborted) setLookup({ status: "ready", owners });
      } catch {
        if (!controller.signal.aborted) setLookup({ status: "unavailable", owners });
      }
    }

    void load();
    return () => controller.abort();
  }, [ownerKey, user]);

  return lookup;
}

function SubscriptionForm({ user, business }: { user: User; business: Business }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);

  async function record(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const start = parseSubscriptionDate(String(fields.get("startsAt") ?? ""));
    const expiry = parseSubscriptionDate(String(fields.get("expiresAt") ?? ""));
    const reference = String(fields.get("reference") ?? "").trim();

    setSaved(false);
    if (!start || !expiry || expiry <= start) {
      setMessage("Enter a start date and an expiry date after it.");
      return;
    }
    setMessage("");
    setBusy(true);
    try {
      await recordSubscriptionPayment(user.uid, business.ownerId, start, expiry, reference);
      form.reset();
      setSaved(true);
    } catch {
      setMessage("Couldn’t record the payment. Check founder access and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="founder-payment">
      <summary><Wallet size={17} aria-hidden="true" /> Confirm manual payment</summary>
      <form className="business-form merchant-form" onSubmit={record} onChange={() => setSaved(false)}>
        <label className="merchant-field">Start date<input type="date" name="startsAt" required /></label>
        <label className="merchant-field">Expiry date<input type="date" name="expiresAt" required /></label>
        <label className="merchant-field business-form-wide">
          Payment reference (optional)<input name="reference" maxLength={120} autoComplete="off" />
        </label>
        {message && <p className="merchant-notice merchant-notice--error business-form-wide" role="alert">{message}</p>}
        {saved && <p className="merchant-notice business-form-wide" role="status">Payment recorded.</p>}
        <button type="submit" className="merchant-button" disabled={busy}>
          {busy ? <Spinner /> : <Check size={16} aria-hidden="true" />} {busy ? "Recording…" : "Record payment"}
        </button>
      </form>
    </details>
  );
}

import { planNames } from "@/lib/plans";

function BusinessCard({ user, business, owner, approval, subscription, hold }: {
  user: User;
  business: Business;
  owner?: Owner;
  approval?: FounderApproval;
  subscription?: FounderSubscription;
  hold?: ModerationState;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function act(action: Parameters<typeof reviewShop>[2]) {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      if (action === "approve") {
        const response = await fetch("/api/admin/approvals", {
          method: "POST",
          headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
          body: JSON.stringify({ ownerId: business.ownerId }),
        });
        if (!response.ok) throw new Error("Approval was not recorded.");
      } else {
        await reviewShop(user.uid, business.ownerId, action);
      }
    } catch {
      setError("Couldn’t change this shop. Check the current status and your founder access.");
    } finally {
      setBusy(false);
    }
  }

  async function moderate(state: ModerationState | "clear") {
    if (busy || !window.confirm(state === "clear" ? "Clear this website hold?" : `Mark ${business.name} as ${state} and take it offline?`)) return;
    setError("");
    setBusy(true);
    try { await setModeration(user.uid, business.ownerId, state); }
    catch { setError("Couldn’t update this website hold. Check your founder access and try again."); }
    finally { setBusy(false); }
  }

  const action = business.status === "draft" ? "publish" : business.status === "live" ? "pause" : "reactivate";
  const actionLabel = { publish: "Publish", pause: "Pause", reactivate: "Reactivate" }[action];
  return (
    <li className="founder-card">
      <header>
        <div>
          <h2>{business.name}</h2>
          {business.status === "live" && !hold ? (
            <a className="founder-url" href={`/${business.slug}`} target="_blank" rel="noopener noreferrer">
              {SHOP_DOMAIN}/{business.slug} <ExternalLink size={15} aria-hidden="true" />
            </a>
          ) : <p className="founder-url">{SHOP_DOMAIN}/{business.slug}</p>}
        </div>
        <span className="merchant-shop-status" data-hold={Boolean(hold) || undefined}>{hold === "blocked" ? "Blocked" : hold === "flagged" ? "Flagged" : statuses[business.status]}</span>
      </header>
      <dl>
        <div><dt>Plan</dt><dd>{planNames[business.plan]}</dd></div>
        <div>
          <dt>Owner</dt>
          {owner?.name && <dd>{owner.name}</dd>}
          {owner?.email && <dd>{owner.email}</dd>}
          <dd className="founder-owner-id">{business.ownerId}</dd>
        </div>
        <div>
          <dt>Registered</dt>
          <dd>{business.createdAt ? dateFormat.format(business.createdAt.toDate()) : "Date unavailable"}</dd>
        </div>
        <div>
          <dt>Approval</dt>
          <dd>{approval ? "Approved" : "Pending review"}</dd>
        </div>
        <div>
          <dt>Subscription</dt>
          <dd>{subscription
            ? `${dateFormat.format(subscription.payment.startsAt.toDate())} to ${dateFormat.format(subscription.payment.expiresAt.toDate())}`
            : "No payment recorded"}</dd>
          {subscription && <dd>{subscription.payment.confirmedBy === "paystack" ? "Paystack" : "Manually confirmed"}</dd>}
        </div>
      </dl>
      <div className="founder-actions">
        <Link href={`/admin/preview/${encodeURIComponent(business.ownerId)}`} className="merchant-logout">
          <Eye size={17} aria-hidden="true" /> Preview
        </Link>
        {!approval && business.status === "draft" && (
          <button type="button" className="merchant-logout" disabled={busy} onClick={() => { void act("approve"); }}>
            <Check size={17} aria-hidden="true" /> Approve
          </button>
        )}
        <button type="button" className="merchant-button" disabled={busy || (Boolean(hold) && action !== "pause")}
          onClick={() => {
            if (window.confirm(`${actionLabel} ${business.name}?`)) void act(action);
          }}>
          {busy ? <Spinner /> : action === "pause" ? <Pause size={17} aria-hidden="true" /> : <Globe2 size={17} aria-hidden="true" />}
          {actionLabel}
        </button>
      </div>
      <details className="founder-moderation">
        <summary>Website moderation</summary>
        <div className="merchant-action-row">
          {hold !== "flagged" && <button type="button" className="merchant-logout" disabled={busy} onClick={() => void moderate("flagged")}>Flag for review</button>}
          {hold !== "blocked" && <button type="button" className="merchant-danger" disabled={busy} onClick={() => void moderate("blocked")}>Block website</button>}
          {hold && <button type="button" className="merchant-logout" disabled={busy} onClick={() => void moderate("clear")}>Clear hold</button>}
        </div>
      </details>
      {error && <p className="merchant-notice merchant-notice--error" role="alert">{error}</p>}
      <SubscriptionForm user={user} business={business} />
    </li>
  );
}

function BusinessList({ user, records }: { user: User; records: FounderRecords }) {
  const ownerKey = records.businesses.map((shop) => shop.ownerId).sort().join(",");
  const lookup = useOwners(user, ownerKey);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<Business["status"] | "all">("all");
  const [page, setPage] = useState(0);
  const searchTerm = search.trim().toLowerCase();

  const results = records.businesses.filter((shop) => {
    const owner = lookup.owners[shop.ownerId];
    return (status === "all" || shop.status === status)
      && [shop.name, shop.slug, shop.ownerId, owner?.name, owner?.email].join(" ").toLowerCase().includes(searchTerm);
  });
  const pageCount = Math.ceil(results.length / PAGE_SIZE);
  const activePage = Math.min(page, Math.max(0, pageCount - 1));
  const visible = results.slice(activePage * PAGE_SIZE, (activePage + 1) * PAGE_SIZE);

  return (
    <>
      <div className="founder-filters">
        <div className="merchant-field founder-search">
          <label htmlFor="founder-search">Search businesses</label>
          <div className="business-input-icon"><Search size={18} aria-hidden="true" />
            <input id="founder-search" type="search" placeholder="Business name, slug or owner" value={search}
              onChange={(event) => { setSearch(event.target.value); setPage(0); }} />
          </div>
        </div>
        <div className="merchant-field">
          <label htmlFor="founder-status">Shop status</label>
          <select id="founder-status" value={status} onChange={(event) => {
            setStatus(event.target.value as typeof status); setPage(0);
          }}>
            <option value="all">All statuses</option>
            {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
      </div>
      {lookup.status === "unavailable" && (
        <p className="merchant-notice">Owner names and emails are unavailable. Firebase account IDs are shown.</p>
      )}
      {visible.length ? (
        <ul className="founder-list">
          {visible.map((shop) => (
            <BusinessCard business={shop} owner={lookup.owners[shop.ownerId]} approval={records.approvals[shop.ownerId]}
              subscription={records.subscriptions[shop.ownerId]} hold={records.holds[shop.ownerId]} user={user} key={shop.ownerId} />
          ))}
        </ul>
      ) : (
        <p className="merchant-setup merchant-inline-icon"><Store size={20} aria-hidden="true" />
          {records.businesses.length ? "No businesses match these filters." : "No businesses have registered yet."}
        </p>
      )}
      {pageCount > 1 && (
        <nav className="founder-pagination" aria-label="Business list pages">
          <button className="merchant-logout" type="button" disabled={activePage === 0} onClick={() => setPage(activePage - 1)}>
            <ArrowLeft size={16} aria-hidden="true" /> Previous
          </button>
          <span>{activePage + 1} of {pageCount}</span>
          <button className="merchant-logout" type="button" disabled={activePage === pageCount - 1} onClick={() => setPage(activePage + 1)}>
            Next <ArrowRight size={16} aria-hidden="true" />
          </button>
        </nav>
      )}
    </>
  );
}

function FounderBusinesses({ user }: { user: User }) {
  const { records, failed } = useFounderRecords();

  return (
    <>
      <FounderHeader />
      <main className="merchant-dashboard founder-main">
        <header className="merchant-dashboard-intro">
          <p className="merchant-eyebrow">Founder dashboard</p>
          <h1>Businesses</h1>
          <p className="merchant-description"><Clock3 className="inline" size={17} aria-hidden="true" /> Review shops, manage publishing and record subscriptions.</p>
        </header>
        <LaunchReport key={user.uid} user={user} />
        {failed ? <RetryNotice message="Couldn’t load businesses. Check that the latest founder rules are published." />
          : records ? <BusinessList user={user} records={records} />
            : <LoadingCards label="Loading businesses" />}
      </main>
    </>
  );
}

export function FounderDashboard() {
  return <FounderAccess>{(user) => <FounderBusinesses user={user} />}</FounderAccess>;
}
