"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useForm, useFieldArray, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { TagPicker } from "@/components/tag-picker";
import { SettlementTypeSelect } from "@/components/settlement-type-select";
import { usePersons } from "@/components/persons-context";
import type { SerializedTag } from "@/lib/models/tag";
import type { SerializedRecurringTemplate } from "@/lib/models/recurring-template";
import { ScheduleConfigFields } from "./schedule-config-fields";
import {
  buildSchedulePayload,
  formSchema,
  getTemplateFormDefaults,
  scheduleToFormDefaults,
  type FormValues,
} from "./template-form-schema";

interface TemplateFormDialogProps {
  tags: SerializedTag[];
  paidBy: string;
  template?: SerializedRecurringTemplate;
  trigger?: React.ReactElement;
  mode?: "create" | "edit" | "clone";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function TemplateFormDialog({
  tags: initialTags,
  paidBy,
  template,
  trigger,
  mode = "create",
  open: controlledOpen,
  onOpenChange,
}: TemplateFormDialogProps) {
  const isEdit = mode === "edit";
  const isClone = mode === "clone";
  const { personMap } = usePersons();
  const router = useRouter();
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const [tags, setTags] = useState(initialTags);
  const open = controlledOpen ?? uncontrolledOpen;

  const defaultValues = useMemo(() => {
    if (template) {
      return getTemplateFormDefaults(
        {
          name: template.name,
          items: template.items.map((item) => ({
            paidBy: item.paidBy,
            tagIds: item.tagIds,
            amount: item.amount,
            where: item.where,
            notes: item.notes,
            splitType: item.splitType,
            settlementType: item.settlementType,
            enabled: item.enabled,
          })),
          autoApplyEnabled: template.autoApplyEnabled,
          schedule: template.schedule,
        },
        {
          mode,
          defaultAutoApplyEnabled: template.autoApplyEnabled,
        }
      );
    }

    return {
      name: "",
      items: [
        {
          paidBy,
          tagIds: [],
          amount: "",
          where: "",
          notes: "",
          splitType: "split" as const,
          settlementType: "deferred" as const,
          enabled: true,
        },
      ],
      autoApplyEnabled: false,
      ...scheduleToFormDefaults(null),
    };
  }, [paidBy, template, mode]);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues,
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items",
  });

  useEffect(() => {
    if (!open || !isClone) return;

    const frame = window.requestAnimationFrame(() => {
      nameInputRef.current?.focus();
      nameInputRef.current?.select();
    });

    return () => window.cancelAnimationFrame(frame);
  }, [open, isClone]);

  useEffect(() => {
    if (!open) return;

    reset(defaultValues);
  }, [open, reset, defaultValues]);

  function handleOpenChange(next: boolean) {
    if (!controlledOpen) {
      setUncontrolledOpen(next);
    }
    onOpenChange?.(next);
  }

  async function onSubmit(values: FormValues) {
    const body = {
      name: values.name,
      items: values.items.map((item) => ({
        paidBy: item.paidBy,
        tagIds: item.tagIds,
        amount: Math.round(parseFloat(item.amount) * 100),
        where: item.where,
        notes: item.notes || undefined,
        splitType: item.splitType,
        settlementType: item.settlementType,
        enabled: item.enabled ?? true,
      })),
      autoApplyEnabled: values.autoApplyEnabled,
      schedule: buildSchedulePayload(values),
    };

    const url = isEdit ? `/api/recurring/${template!._id}` : "/api/recurring";
    const method = isEdit ? "PUT" : "POST";
    const successMessage = isEdit
      ? "Template updated"
      : isClone
        ? "Template cloned"
        : "Template created";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      // A 500 may have an empty body — don't let res.json() throw an unhandled
      // rejection; fall back to a generic message.
      const err = await res.json().catch(() => null);
      toast.error(err?.error ?? "Failed to save template");
      return;
    }

    toast.success(successMessage);
    if (!controlledOpen) {
      setUncontrolledOpen(false);
    }
    onOpenChange?.(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {trigger ? <DialogTrigger render={trigger} /> : null}
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit Template" : isClone ? "Clone Template" : "New Template"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update the template name and items."
              : isClone
                ? "Create a new template from this one."
                : "Create a group of recurring expenses."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          {/* Template name */}
          <div className="space-y-1.5">
            <Label htmlFor="template-name">Template Name</Label>
            {(() => {
              const { ref: nameRef, ...nameFieldProps } = register("name");
              return (
                <Input
                  id="template-name"
                  ref={(element) => {
                    nameInputRef.current = element;
                    nameRef(element);
                  }}
                  placeholder="e.g. Monthly Bills"
                  {...nameFieldProps}
                  className={cn(errors.name && "border-destructive")}
                />
              );
            })()}
            {errors.name && (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            )}
          </div>

          {/* Items */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Items</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() =>
                  append({
                    paidBy,
                    tagIds: [],
                    amount: "",
                    where: "",
                    notes: "",
                    splitType: "split",
                    settlementType: "deferred",
                    enabled: true,
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Add Item
              </Button>
            </div>

            {errors.items?.root && (
              <p className="text-xs text-destructive">
                {errors.items.root.message}
              </p>
            )}

            <div className="space-y-3">
              {fields.map((field, index) => (
                <div
                  key={field.id}
                  className="rounded-lg border border-border bg-muted/50 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Item {index + 1}
                    </span>
                    {fields.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="size-11 sm:size-7 text-muted-foreground hover:text-destructive"
                        onClick={() => remove(index)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>

                  {/* Where + Amount */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor={`items.${index}.where`}>Where</Label>
                      <Input
                        id={`items.${index}.where`}
                        placeholder="FPL, Spectrum…"
                        {...register(`items.${index}.where`)}
                        className={cn(
                          errors.items?.[index]?.where && "border-destructive"
                        )}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`items.${index}.amount`}>Amount</Label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                          $
                        </span>
                        <Input
                          id={`items.${index}.amount`}
                          type="text"
                          inputMode="decimal"
                          placeholder="0.00"
                          {...register(`items.${index}.amount`)}
                          className={cn(
                            "pl-6",
                            errors.items?.[index]?.amount && "border-destructive"
                          )}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Tags + Paid By */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>Tags</Label>
                      <Controller
                        control={control}
                        name={`items.${index}.tagIds`}
                        render={({ field: f }) => (
                          <TagPicker
                            tags={tags}
                            selectedTagIds={f.value}
                            onSelectedChange={f.onChange}
                            onTagCreated={(tag) =>
                              setTags((prev) => [...prev, tag])
                            }
                            error={!!errors.items?.[index]?.tagIds}
                          />
                        )}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Paid By</Label>
                      <Input
                        value={personMap.get(paidBy)?.displayName ?? paidBy}
                        disabled
                        className="bg-muted"
                      />
                    </div>
                  </div>

                  {/* Settlement Type */}
                  <div className="space-y-1.5">
                    <Label>Settlement Type</Label>
                    <Controller
                      control={control}
                      name={`items.${index}.settlementType`}
                      render={({ field: f }) => (
                        <SettlementTypeSelect
                          value={f.value}
                          onChange={f.onChange}
                        />
                      )}
                    />
                  </div>

                  {/* Notes + Split */}
                  <div className="flex items-end gap-3">
                    <div className="flex-1 space-y-1.5">
                      <Label htmlFor={`items.${index}.notes`}>
                        Notes{" "}
                        <span className="text-muted-foreground font-normal">
                          (optional)
                        </span>
                      </Label>
                      <Input
                        id={`items.${index}.notes`}
                        placeholder="Add a note…"
                        {...register(`items.${index}.notes`)}
                      />
                    </div>
                    <Controller
                      control={control}
                      name={`items.${index}.splitType`}
                      render={({ field: f }) => (
                        <div className="flex items-center gap-2 pb-2">
                          <Checkbox
                            id={`items.${index}.splitType`}
                            checked={f.value === "split"}
                            onCheckedChange={(checked) =>
                              f.onChange(checked ? "split" : "full")
                            }
                          />
                          <Label
                            htmlFor={`items.${index}.splitType`}
                            className="font-normal cursor-pointer whitespace-nowrap"
                          >
                            50/50
                          </Label>
                        </div>
                      )}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <ScheduleConfigFields
            control={control}
            register={register}
            errors={errors}
          />

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
              {isSubmitting
                ? "Saving…"
                : isEdit
                  ? "Save Changes"
                  : "Create Template"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
