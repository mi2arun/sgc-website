"use client";

import { Button, toast, useDocumentInfo, useFormFields } from "@payloadcms/ui";
import { useState } from "react";

// Admin button on a Result Class: one click to publish (reveal on the public site)
// or unpublish (hide). The `published` flag is the real gate; this just flips it.
export default function ResultsPublish() {
  const [loading, setLoading] = useState(false);
  const { id } = useDocumentInfo();
  const published = useFormFields(([fields]) => Boolean(fields?.published?.value));

  const toggle = async () => {
    if (!id) {
      toast.info("Save this class first, then publish.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/results/publish", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classId: id, published: !published }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) {
        toast.success(data.published ? "Published — results are now live." : "Unpublished — results are hidden.");
        // Reload so the readOnly flag + status reflect the new state.
        setTimeout(() => window.location.reload(), 600);
      } else {
        toast.error(data?.error || "Could not change publish state.");
      }
    } catch {
      toast.error("Could not change publish state. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ marginBottom: "1rem" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
        <span
          style={{
            display: "inline-block", width: 10, height: 10, borderRadius: "50%",
            background: published ? "#16a34a" : "#9ca3af",
          }}
        />
        <strong>{published ? "Published — live on the website" : "Not published — hidden from students"}</strong>
      </div>
      <Button
        buttonStyle={published ? "secondary" : "primary"}
        onClick={toggle}
        disabled={loading}
      >
        {loading ? "Saving…" : published ? "Unpublish (hide results)" : "Publish results"}
      </Button>
      <p style={{ fontSize: 12, opacity: 0.7, marginTop: 6 }}>
        Until published, students see “not published yet”. Set an optional window below to auto-hide after a date.
      </p>
    </div>
  );
}
