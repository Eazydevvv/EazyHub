"use client";

import { useEffect, useState } from "react";
import type { Product } from "@/lib/product";
import { watchProducts } from "@/lib/product-store";

type Catalog =
  | { status: "loading" }
  | { status: "error"; error: unknown }
  | { status: "ready"; products: Product[] };

export function useProducts(ownerId: string) {
  const [catalog, setCatalog] = useState<Catalog>({ status: "loading" });

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    function onError(error: unknown) {
      if (active) setCatalog({ status: "error", error });
    }

    watchProducts(ownerId, (products) => {
      if (active) setCatalog({ status: "ready", products });
    }, onError).then((stop) => {
      if (active) unsubscribe = stop;
      else stop();
    }).catch(onError);

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [ownerId]);

  return catalog;
}
