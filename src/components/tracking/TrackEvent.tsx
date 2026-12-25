"use client";

import { useEffect, useRef } from "react";

const TRACKING_ENDPOINT = "/api/tracking/event";

export interface SearchEventPayload {
  queryText?: string;
  filtersJson?: Record<string, unknown>;
  resultCount?: number;
  clickedDoctorId?: string;
}

export function trackSearchEvent(payload: SearchEventPayload): void {
  const body = JSON.stringify({
    type: "SEARCH",
    ...payload,
  });

  try {
    void fetch(TRACKING_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {
      // Non-blocking analytics call; swallow network errors gracefully.
    });
  } catch {
    // Ignore client tracking failures.
  }
}

export function TrackProfileView({
  entityType,
  entityId,
}: {
  entityType: "DOCTOR" | "HOSPITAL";
  entityId: string;
}) {
  const startedAtRef = useRef<number>(0);
  const maxScrollPctRef = useRef<number>(0);
  const beaconSentRef = useRef<boolean>(false);

  useEffect(() => {
    startedAtRef.current = Date.now();
    maxScrollPctRef.current = 0;
    beaconSentRef.current = false;

    const initialPayload = JSON.stringify({
      type: "PROFILE_VIEW",
      entityType,
      entityId,
      durationSeconds: 0,
      maxScrollPct: 0,
    });

    void fetch(TRACKING_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: initialPayload,
      keepalive: true,
    }).catch(() => {
      // Non-blocking analytics call.
    });

    const handleScroll = () => {
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      if (scrollable <= 0) {
        maxScrollPctRef.current = 100;
        return;
      }
      const pct = Math.min(
        100,
        Math.max(0, Math.round((window.scrollY / scrollable) * 100)),
      );
      if (pct > maxScrollPctRef.current) {
        maxScrollPctRef.current = pct;
      }
    };

    const sendExitBeacon = () => {
      if (beaconSentRef.current) return;
      beaconSentRef.current = true;

      const durationSeconds = Math.max(
        0,
        Math.round((Date.now() - startedAtRef.current) / 1000),
      );
      const payload = JSON.stringify({
        type: "PROFILE_VIEW",
        entityType,
        entityId,
        durationSeconds,
        maxScrollPct: maxScrollPctRef.current,
      });

      if (typeof navigator !== "undefined" && navigator.sendBeacon) {
        const blob = new Blob([payload], { type: "application/json" });
        navigator.sendBeacon(TRACKING_ENDPOINT, blob);
      } else {
        void fetch(TRACKING_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          keepalive: true,
        }).catch(() => {
          // Ignore unmount beacon error.
        });
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        sendExitBeacon();
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    document.addEventListener("visibilitychange", handleVisibilityChange);
    handleScroll();

    return () => {
      window.removeEventListener("scroll", handleScroll);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      sendExitBeacon();
    };
  }, [entityType, entityId]);

  return null;
}
