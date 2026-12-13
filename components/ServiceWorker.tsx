"use client";

import { useEffect } from "react";

/** Rejestruje service workera (tylko w wersji produkcyjnej). */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    // Wersja w adresie sprawia, że nowe wdrożenie tworzy nową pamięć podręczną.
    navigator.serviceWorker
      .register(`/sw.js?v=${process.env.NEXT_PUBLIC_BUILD_ID}`)
      .catch(() => {});
  }, []);
  return null;
}
