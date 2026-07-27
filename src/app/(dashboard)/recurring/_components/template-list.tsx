"use client";

import { useState } from "react";
import {
  Play,
  MoreVertical,
  CalendarClock,
  Pencil,
  Copy,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { formatCurrency, formatShortDate } from "@/lib/utils";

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

  const total = template.items.reduce((s, i) => s + i.amount, 0);
  // The schedule that is actively auto-applying, or null when auto-apply is off.
  const activeSchedule = template.autoApplyEnabled ? template.schedule : null;
  const scheduleNext = activeSchedule
    ? nextOccurrenceOrNull(activeSchedule, new Date())
    : null;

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
          <p className="font-semibold text-sm text-foreground">
            {template.name}
          </p>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">
              {template.items.length} item{template.items.length !== 1 && "s"}{" "}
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

        {/* Items list */}
        <div className="flex-1 divide-y divide-border">
          {template.items.map((item, i) => (
            <div key={i} className="px-5 py-2.5 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{item.where}</p>
                <p className="text-xs text-muted-foreground">
                  {item.tagIds.map((id) => tagMap.get(id) ?? "Unknown").join(", ")}
                  {item.notes && ` — ${item.notes}`}
                </p>
              </div>
              <PersonBadge {...badgeProps(item.paidBy, personMap)} className="shrink-0" />
              <span className="shrink-0 text-sm font-semibold tabular-nums w-20 text-right">
                {formatCurrency(item.amount)}
              </span>
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className="border-t border-primary/10 bg-muted/50 px-5 py-3 flex items-center gap-2 justify-end">
          <Button
            size="sm"
            className="gap-1.5"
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
        template={template}
        tags={tags}
        closedMonths={closedMonths}
        open={applyOpen}
        onOpenChange={setApplyOpen}
      />
    </>
  );
}
