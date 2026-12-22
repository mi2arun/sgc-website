"use client";

import { Button, toast, useDocumentInfo, useFormFields } from "@payloadcms/ui";
import { useRouter } from "next/navigation";
import { useState } from "react";

// Admin button on a Result Class: delete the class AND all its student results,
// behind an explicit, blocking confirmation that spells out the consequences.
export default function DeleteResultClass() {
  const [loading, setLoading] = useState(false);
  const { id } = useDocumentInfo();
  const count = useFormFields(([fields]) => Number(fields?.studentCount?.value) || 0);
  const router = useRouter();

  const run = async () => {
    if (!id) {
      toast.info("Save the class first.");
      return;
    }
    const ok = window.confirm(
      `⚠ DELETE THIS CLASS?\n\n` +
        `This will PERMANENTLY delete this class and ALL ${count} student result(s) for it.\n\n` +
        `• The results will disappear from the website.\n` +
        `• This CANNOT be undone.\n` +
        `• The only way to get them back is to Sync again from CEMS.\n\n` +
        `Are you sure you want to continue?`,
    );
    if (!ok) return;

    setLoading(true);
    try {
      const res = await fetch(`/api/result-classes/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (res.ok) {
        toast.success(`Deleted — class and ${count} result(s) removed.`);
        router.push("/admin/collections/result-classes");
      } else {
        const d = await res.json().catch(() => ({}));
        toast.error(d?.errors?.[0]?.message || "Delete failed.");
      }
    } catch {
      toast.error("Delete failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ marginTop: "1.5rem", paddingTop: "1rem", borderTop: "1px solid var(--theme-elevation-100)" }}>
      <Button buttonStyle="secondary" onClick={run} disabled={loading}>
        <span style={{ color: "#b91c1c" }}>{loading ? "Deleting…" : "🗑 Delete class & all its results"}</span>
      </Button>
      <p style={{ fontSize: 12, opacity: 0.7, marginTop: 6 }}>
        Permanently removes this class and its {count} student result(s). Not revertable — recover only by re-syncing from CEMS.
      </p>
    </div>
  );
}
