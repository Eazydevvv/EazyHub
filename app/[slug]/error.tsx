"use client";

import Link from "next/link";

export default function ShopError({ unstable_retry }: { unstable_retry: () => void }) {
  return (
    <main className="mx-auto grid max-w-md gap-4 px-5 py-16">
      <h1 className="text-3xl font-semibold">We couldn’t load this shop</h1>
      <p>Please try again in a moment.</p>
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" className="rounded-md bg-[#235640] px-4 py-3 text-white" onClick={unstable_retry}>Try again</button>
        <Link className="underline" href="/">Back to EazyHub</Link>
      </div>
    </main>
  );
}
