import type { SkipReason } from "@/lib/recurring-apply-core";

/** A skipped item's detail as shown in the popover: what it was and why it's worth noting. */
export interface SkippedItemDetail {
  where: string;
  amount: number;
  notes: string;
}

/**
 * The apply-run summary shown in an activity entry's popover, parsed from the
 * consolidated metadata written by `applyTemplateCore`. Pure and defensive: older
 * entries (or a hand-edited document) may be missing fields, so every field falls
 * back to a safe default rather than throwing in the render path.
 */
export interface ApplySummary {
  templateName: string;
  /** Occurrence date as stored, "YYYY-MM-DD"; empty when absent. */
  date: string;
  /** Number of expenses the run created. */
  addedCount: number;
  /** Items skipped as duplicates of a manual entry. */
  duplicates: SkippedItemDetail[];
  /** Items skipped because a tag was deleted. */
  flagged: SkippedItemDetail[];
}

function isSkipEntry(
  value: unknown
): value is {
  where?: unknown;
  amount?: unknown;
  notes?: unknown;
  reason?: SkipReason;
} {
  return typeof value === "object" && value !== null && "reason" in value;
}

function toDetail(entry: {
  where?: unknown;
  amount?: unknown;
  notes?: unknown;
}): SkippedItemDetail {
  return {
    where: typeof entry.where === "string" ? entry.where : "",
    amount: typeof entry.amount === "number" ? entry.amount : 0,
    notes: typeof entry.notes === "string" ? entry.notes : "",
  };
}

/** Build the popover summary from an apply activity's metadata. */
export function parseApplySummary(
  metadata: Record<string, unknown>
): ApplySummary {
  const rawSkipped = Array.isArray(metadata.skipped) ? metadata.skipped : [];
  const duplicates: SkippedItemDetail[] = [];
  const flagged: SkippedItemDetail[] = [];
  for (const entry of rawSkipped) {
    if (!isSkipEntry(entry)) continue;
    const detail = toDetail(entry);
    if (entry.reason === "deleted_tag") flagged.push(detail);
    else duplicates.push(detail);
  }

  return {
    templateName:
      typeof metadata.templateName === "string"
        ? metadata.templateName
        : "Template",
    date: typeof metadata.date === "string" ? metadata.date : "",
    addedCount: typeof metadata.count === "number" ? metadata.count : 0,
    duplicates,
    flagged,
  };
}
