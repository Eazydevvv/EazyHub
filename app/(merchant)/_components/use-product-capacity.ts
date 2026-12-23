"use client";

import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { currentProductCapacity, type ProductCapacity } from "@/lib/product-capacity";

export function useProductCapacity(ownerId: string) {
  const [state, setState] = useState<ProductCapacity>({ limit: 10, expiresAt: null });
  useEffect(() => {
    let mounted = true;
    let stop: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    function update(raw: unknown) {
      if (!mounted) return;
      clearTimeout(timer);
      const capacity = currentProductCapacity(raw);
      setState(capacity);
      if (capacity.expiresAt) timer = setTimeout(() => update(raw),
        Math.min(2_147_483_647, Math.max(1, capacity.expiresAt - Date.now())));
    }
    void import("@/lib/firebase").then(({ db }) => {
      if (mounted) stop = onSnapshot(doc(db, "productCapacity", ownerId),
        (snapshot) => update(snapshot.data()), () => update(undefined));
    }).catch(() => update(undefined));
    return () => { mounted = false; stop?.(); clearTimeout(timer); };
  }, [ownerId]);
  return state;
}
