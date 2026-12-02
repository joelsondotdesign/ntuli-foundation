"use client";
// A home-page section's show/hide switch. It writes straight to Site settings
// — the same checkbox as Site settings → "Show or hide" — so the two can never
// disagree. Optimistic, with an honest rollback: if the save fails the switch
// goes back and says nothing changed.
import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@payloadcms/ui";
import { Switch } from "../ui/switch";

type Props = {
  field: "showHomeNews" | "showHomeEvents";
  section: string;
  initial: boolean;
};

export default function SectionSwitch({ field, section, initial }: Props) {
  const [on, setOn] = useState(initial);
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const id = useId();

  async function change(next: boolean) {
    setOn(next);
    setSaving(true);
    try {
      const res = await fetch("/api/globals/site-settings", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: next }),
      });
      if (!res.ok) throw new Error(String(res.status));
      toast.success(next ? `“${section}” is now on the home page.` : `“${section}” is now hidden from the home page.`);
      router.refresh();
    } catch {
      setOn(!next);
      toast.error(`Couldn't save, so nothing changed. Check your connection and try again.`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="tw:flex tw:items-center tw:gap-3">
      <label htmlFor={id} className="tw:cursor-pointer tw:text-[14px] tw:whitespace-nowrap tw:text-ink-2">
        Show on the home page
        {/* Both switches share the visible words, so the section name is
            appended for screen readers (name still starts with the visible
            label — WCAG 2.5.3). */}
        <span className="tw:sr-only">: {section}</span>
      </label>
      <Switch id={id} checked={on} onCheckedChange={change} disabled={saving} aria-busy={saving || undefined} />
    </div>
  );
}
