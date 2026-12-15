"use client";
import { useEffect, useRef } from "react";
import catalog from "./tools/catalog.json";

export function privateMode() {
  return (
    navigator.doNotTrack === "1" ||
    (navigator as Navigator & { globalPrivacyControl?: boolean })
      .globalPrivacyControl === true
  );
}
export function track(
  event: "start" | "success" | "export" | "app",
  tool: string,
) {
  if (privateMode()) return;
  void fetch("/api/events", {
    method: "POST",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event, tool }),
  }).catch(() => {});
}

// Count the first edit and first valid preview once per mounted generator.
export function useGeneratorMetrics(tool: string, valid: boolean) {
  const started = useRef(false);
  const completed = useRef(false);
  function complete() {
    if (!completed.current) {
      track("success", tool);
      completed.current = true;
    }
  }
  useEffect(() => {
    if (started.current && valid && !completed.current) {
      track("success", tool);
      completed.current = true;
    }
  });
  return (exporting = false) => {
    if (!started.current) {
      track("start", tool);
      started.current = true;
    }
    if (exporting && valid) complete();
  };
}

export function ConversionEvents() {
  useEffect(() => {
    function follow(e: MouseEvent) {
      const link = e.target instanceof Element ? e.target.closest("a") : null;
      if (!link || link.origin !== "https://app.openduty.com") return;
      const tool = catalog.find(
        (t) => "/tools/" + t.slug === location.pathname,
      );
      track("app", tool?.id ?? "site");
    }
    document.addEventListener("click", follow, true);
    return () => document.removeEventListener("click", follow, true);
  }, []);
  return null;
}
