"use client";

import { Button, toast, useDocumentInfo } from "@payloadcms/ui";
import { useState } from "react";

// Admin button on a Result Class: pulls results from CEMS now.
// First click for a class = Snapshot (everyone); later clicks = Delta (changes).
export default function ResultsSync() {
  const [loading, setLoading] = useState(false);
  const { id } = useDocumentInfo();

  const run = async () => {
    if (!id) {
      toast.info("Save this class first, then sync.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/results/sync", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classId: id }),
      });
      const data = await res.json().catch(() => ({}));
      const r = data?.results?.[0];
      if (res.ok && data?.success && r) {
        toast.success(`${r.status}. Reload to see updated state.`);
      } else {
        toast.error(r?.error || data?.error || "Sync failed.");
      }
    } catch {
      toast.error("Sync failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ marginBottom: "1rem" }}>
      <Button buttonStyle="secondary" onClick={run} disabled={loading}>
        {loading ? "Syncing…" : "↻ Sync results now"}
      </Button>
      <p style={{ fontSize: 12, opacity: 0.7, marginTop: 6 }}>
        Pulls this class’s results from CEMS — creates missing students, updates existing ones. Safe to run again anytime; the status shows ✓ when CEMS’s count matches ours.
      </p>
    </div>
  );
}
