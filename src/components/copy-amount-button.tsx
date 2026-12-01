"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

interface CopyAmountButtonProps {
  cents: number;
  formatted: string;
}

async function writeToClipboard(text: string): Promise<void> {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  // The Clipboard API is unavailable over plain HTTP (e.g. the NAS's LAN address).
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  try {
    if (!document.execCommand("copy")) throw new Error("Copy command failed");
  } finally {
    document.body.removeChild(textarea);
  }
}

export function CopyAmountButton({ cents, formatted }: CopyAmountButtonProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function handleCopy() {
    try {
      await writeToClipboard((cents / 100).toFixed(2));
      setCopied(true);
      toast.success(`Copied ${formatted}`);
    } catch {
      toast.error("Couldn't copy to clipboard");
    }
  }

  const Icon = copied ? Check : Copy;

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      className="ml-1 size-6 align-middle text-muted-foreground hover:text-foreground"
      onClick={handleCopy}
      aria-label={`Copy amount ${formatted}`}
      title="Copy amount"
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
    </Button>
  );
}
