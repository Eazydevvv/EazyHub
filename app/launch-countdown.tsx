"use client";
import { useEffect, useState } from "react";

type Count = { limit: number; remaining: number; available: number; mode: "live" | "test" };

export function LaunchCountdown() {
  const [count, setCount] = useState<Count | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    async function update() {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/launch-spots", { signal: controller.signal });
        if (!res.ok) throw new Error();
        const next: Count = await res.json();
        if (!controller.signal.aborted) setCount(next);
      } catch {
        if (!controller.signal.aborted) setCount(null);
      }
    }
    void update();
    const timer = window.setInterval(update, 60000);
    document.addEventListener("visibilitychange", update);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  if (!count) return null;
  return (
    <div role="status" style={{ marginBlock: "1rem" }}>
      <strong>{count.mode === "test" ? "Test mode · " : ""}
        {count.remaining ? `${count.remaining} of ${count.limit} spots left` : "Launch offer closed"}
      </strong>
      <progress aria-label="Launch spots claimed" max={count.limit} value={count.limit - count.remaining}
        style={{ width: "100%", display: "block", height: "0.6rem", marginTop: "0.55rem", accentColor: "#91c4a4" }} />
      {count.remaining > 0 && !count.available && <small>All remaining spots are in checkout. Please check back shortly.</small>}
    </div>
  );
}
