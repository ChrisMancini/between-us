"use client";

import { useState } from "react";
import {
  Play,
  MoreVertical,
  CalendarClock,
  Pencil,
  Copy,
  Pause,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PersonBadge } from "@/components/person-badge";
import { usePersons } from "@/components/persons-context";
import { badgeProps } from "@/lib/person-utils";
import type { SerializedTag } from "@/lib/models/tag";
import type { SerializedRecurringTemplate } from "@/lib/models/recurring-template";
import { TemplateFormDialog } from "./template-form-dialog";
import { DeleteDialog } from "@/components/delete-dialog";
import { ApplyTemplateDialog } from "./apply-template-dialog";
import {
  describeSchedule,
  nextOccurrenceOrNull,
} from "@/lib/recurring-schedule";
import { activityGlyphLabel } from "@/lib/activity-glyph";
import { cn, formatCurrency, formatShortDate } from "@/lib/utils";
import { useTemplateToggle } from "./use-template-toggle";

export function getTemplateCardActionMenuItems() {
  return ["Edit", "Clone", "Delete"] as const;
}

interface TemplateListProps {
  templates: SerializedRecurringTemplate[];
  tags: SerializedTag[];
  closedMonths: string[];
  paidBy: string;
}

export function TemplateList({
  templates,
  tags,
  closedMonths,
  paidBy,
}: TemplateListProps) {
  const tagMap = new Map(tags.map((t) => [t._id, t.path]));

  if (templates.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-primary/20 bg-card py-12 text-center">
        <p className="text-sm text-muted-foreground">
          No recurring templates yet. Create one to speed up monthly expense
          entry.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {templates.map((template) => (
        <TemplateCard
          key={template._id}
          template={template}
          tags={tags}
          tagMap={tagMap}
          closedMonths={closedMonths}
          paidBy={paidBy}
        />
      ))}
    </div>
  );
}

function TemplateCard({
  template,
  tags,
  tagMap,
  closedMonths,
  paidBy,
}: {
  template: SerializedRecurringTemplate;
  tags: SerializedTag[];
  tagMap: Map<string, string>;
  closedMonths: string[];
  paidBy: string;
}) {
  const { personMap } = usePersons();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [applyOpen, setApplyOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<"edit" | "clone">("edit");

  const { toggle, pending } = useTemplateToggle(template._id);

  const activeItems = template.items.filter((i) => i.enabled);
  const total = activeItems.reduce((s, i) => s + i.amount, 0);
  // The schedule configured for auto-apply, or null when auto-apply is off.
  const configuredSchedule = template.autoApplyEnabled ? template.schedule : null;
  // Only a template that isn't paused is actually auto-applying.
  const activeSchedule = template.enabled ? configuredSchedule : null;
  const scheduleNext = activeSchedule
    ? nextOccurrenceOrNull(activeSchedule, new Date())
    : null;

  async function toggleTemplate(enabled: boolean) {
    if (await toggle(enabled)) {
      toast.success(enabled ? "Template resumed" : "Template paused");
    }
  }

  const openDialog = (mode: "edit" | "clone") => {
    setDialogMode(mode);
    setDialogOpen(true);
    setMenuOpen(false);
  };

  return (
    <>
      <div className="rounded-xl border border-primary/10 bg-card shadow-sm overflow-hidden flex flex-col">
        {/* Header */}
        <div className="border-b border-primary/10 bg-primary/5 px-5 py-3 flex items-start justify-between">
          <div className="flex min-w-0 items-center gap-2">
            <p
              className={cn(
                "font-semibold text-sm text-foreground",
                !template.enabled && "text-muted-foreground"
              )}
            >
              {template.name}
            </p>
            {!template.enabled && (
              <span className="flex shrink-0 items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <Pause className="h-3 w-3" aria-hidden />
                Paused
              </span>
            )}
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">
              {activeItems.length === template.items.length
                ? `${template.items.length} item${template.items.length !== 1 ? "s" : ""}`
                : `${activeItems.length} of ${template.items.length} items on`}{" "}
              &middot; {formatCurrency(total)}
            </p>
            <p className="text-xs text-muted-foreground/70 mt-0.5">
              {template.lastAppliedAt
                ? `Last applied ${formatShortDate(template.lastAppliedAt, { omitCurrentYear: true })} · ${template.applyCount} time${template.applyCount !== 1 ? "s" : ""}`
                : "Never applied"}
            </p>
          </div>
        </div>

        {/* Auto-apply schedule */}
        {activeSchedule && (
          <div className="flex items-center gap-2 border-b border-primary/10 bg-indigo-50/60 dark:bg-indigo-950/20 px-5 py-2">
            <span
              className="flex shrink-0 items-center gap-1 rounded-md bg-indigo-100 dark:bg-indigo-900/40 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300"
              title={activityGlyphLabel("recurring_auto_apply")}
            >
              <CalendarClock className="h-3 w-3" aria-hidden />
              Auto
            </span>
            <p className="min-w-0 flex-1 text-xs text-muted-foreground">
              {describeSchedule(activeSchedule)}
              {scheduleNext && (
                <span className="text-foreground">
                  {" · Next "}
                  {formatShortDate(scheduleNext, { omitCurrentYear: true })}
                </span>
              )}
            </p>
          </div>
        )}

        {/* Auto-apply is configured but the template is paused */}
        {configuredSchedule && !template.enabled && (
          <div className="flex items-center gap-2 border-b border-primary/10 bg-muted/60 px-5 py-2">
            <span className="flex shrink-0 items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <Pause className="h-3 w-3" aria-hidden />
              Auto paused
            </span>
            <p className="min-w-0 flex-1 text-xs text-muted-foreground">
              {describeSchedule(configuredSchedule)}
            </p>
          </div>
        )}

        {/* Items list */}
        <div className="flex-1 divide-y divide-border">
          {template.items.map((item, i) => {
            const isLastEnabled = item.enabled && activeItems.length === 1;
            return (
              <div
                key={i}
                className={cn(
                  "px-5 py-2.5 flex items-center gap-3",
                  (!item.enabled || !template.enabled) && "opacity-60"
                )}
              >
                <Switch
                  size="sm"
                  checked={item.enabled}
                  disabled={pending || isLastEnabled}
                  onCheckedChange={(checked) => void toggle(checked, i)}
                  aria-label={`Include ${item.where} when applying`}
                  title={
                    isLastEnabled
                      ? "Keep at least one item on, or pause the template"
                      : undefined
                  }
                />
                <div className="flex-1 min-w-0">
                  <p
                    className={cn(
                      "text-sm font-medium truncate",
                      !item.enabled && "line-through"
                    )}
                  >
                    {item.where}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {item.tagIds.map((id) => tagMap.get(id) ?? "Unknown").join(", ")}
                    {item.notes && ` — ${item.notes}`}
                  </p>
                </div>
                <PersonBadge {...badgeProps(item.paidBy, personMap)} className="shrink-0" />
                <span
                  className={cn(
                    "shrink-0 text-sm font-semibold tabular-nums w-20 text-right",
                    !item.enabled && "line-through"
                  )}
                >
                  {formatCurrency(item.amount)}
                </span>
              </div>
            );
          })}
        </div>

        {/* Actions */}
        <div className="border-t border-primary/10 bg-muted/50 px-5 py-3 flex items-center gap-2 justify-end">
          <label className="mr-auto flex cursor-pointer items-center gap-2 text-xs font-medium text-muted-foreground">
            <Switch
              size="sm"
              checked={template.enabled}
              disabled={pending}
              onCheckedChange={(checked) => void toggleTemplate(checked)}
              aria-label={`${template.name} is active`}
            />
            {template.enabled ? "Active" : "Paused"}
          </label>
          <Button
            size="sm"
            className="gap-1.5"
            disabled={!template.enabled}
            onClick={() => setApplyOpen(true)}
          >
            <Play className="h-3.5 w-3.5" />
            Apply
          </Button>
          <Popover open={menuOpen} onOpenChange={setMenuOpen}>
            <PopoverTrigger
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[min(var(--radius-md),12px)] border border-border bg-background text-sm font-medium transition-all hover:bg-muted hover:text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              aria-label="Open template actions"
            >
              <MoreVertical className="h-3.5 w-3.5" />
            </PopoverTrigger>
            <PopoverContent align="end" className="w-36 p-1">
              <div className="flex flex-col">
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted"
                  onClick={(event) => {
                    event.stopPropagation();
                    openDialog("edit");
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted"
                  onClick={(event) => {
                    event.stopPropagation();
                    openDialog("clone");
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                  Clone
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-destructive hover:bg-destructive/10"
                  onClick={() => {
                    setMenuOpen(false);
                    setDeleteOpen(true);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      <TemplateFormDialog
        tags={tags}
        paidBy={paidBy}
        template={template}
        mode={dialogMode}
        open={dialogOpen}
        onOpenChange={(next) => {
          setDialogOpen(next);
          if (!next) {
            setDialogMode("edit");
          }
        }}
      />

      <DeleteDialog
        endpoint={`/api/recurring/${template._id}`}
        itemType="template"
        itemLabel={template.name}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
      />

      <ApplyTemplateDialog
        // The dialog's form is built once from the enabled items, so rebuild it when that set changes.
        key={template.items.map((i) => (i.enabled ? 1 : 0)).join("")}
        template={template}
        tags={tags}
        closedMonths={closedMonths}
        open={applyOpen}
        onOpenChange={setApplyOpen}
      />
    </>
  );
}
