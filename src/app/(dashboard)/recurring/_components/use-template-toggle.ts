"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

/** Enable/disable a whole template, or one of its items when `itemIndex` is given. */
export function useTemplateToggle(templateId: string) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function toggle(enabled: boolean, itemIndex?: number): Promise<boolean> {
    setPending(true);
    try {
      const res = await fetch(`/api/recurring/${templateId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled, itemIndex }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        toast.error(data?.error ?? "Something went wrong");
        return false;
      }
      router.refresh();
      return true;
    } catch {
      toast.error("Something went wrong");
      return false;
    } finally {
      setPending(false);
    }
  }

  return { toggle, pending };
}
