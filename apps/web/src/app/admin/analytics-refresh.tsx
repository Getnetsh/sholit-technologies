"use client";

import { useEffect, useTransition, useState } from "react";
import { useRouter } from "next/navigation";

type RefreshInterval = "off" | "30" | "60" | "300";

export default function AnalyticsRefresh() {
  const router = useRouter();

  const [pending, startTransition] = useTransition();

  const [interval, setIntervalValue] =
    useState<RefreshInterval>("off");

  function refreshData() {
    if (pending) {
      return;
    }

    startTransition(() => {
      router.refresh();
    });
  }

  useEffect(() => {
    if (interval === "off" || pending) {
      return;
    }

    const timer = window.setTimeout(() => {
      if (document.visibilityState === "visible") {
        startTransition(() => {
          router.refresh();
        });
      }
    }, Number(interval) * 1000);

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        startTransition(() => {
          router.refresh();
        });
      }
    }

    document.addEventListener(
      "visibilitychange",
      handleVisibility,
    );

    return () => {
      window.clearTimeout(timer);

      document.removeEventListener(
        "visibilitychange",
        handleVisibility,
      );
    };
  }, [interval, pending, router, startTransition]);

  return (
    <div
      className="sholit-analytics-refresh"
      aria-label="Analytics refresh controls"
    >
      <label className="sholit-refresh-interval">
        Auto-refresh

        <select
          value={interval}
          onChange={(event) =>
            setIntervalValue(
              event.target.value as RefreshInterval,
            )
          }
        >
          <option value="off">Off</option>
          <option value="30">Every 30 seconds</option>
          <option value="60">Every minute</option>
          <option value="300">Every 5 minutes</option>
        </select>
      </label>

      <button
        type="button"
        className="sholit-refresh-button"
        onClick={refreshData}
        disabled={pending}
        aria-busy={pending}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={pending ? "is-refreshing" : undefined}
        >
          <path d="M20 7v5h-5" />
          <path d="M4 17v-5h5" />
          <path d="M6.1 8a7 7 0 0 1 11.6-2L20 12" />
          <path d="M4 12l2.3 6A7 7 0 0 0 18 16" />
        </svg>

        {pending ? "Refreshing..." : "Refresh data"}
      </button>

      <span
        className="sholit-sr-only"
        role="status"
      >
        {pending
          ? "Updating dashboard data."
          : "Dashboard refresh ready."}
      </span>
    </div>
  );
}
