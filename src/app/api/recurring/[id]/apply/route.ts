import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { RecurringTemplate, type IRecurringTemplateItem } from "@/lib/models/recurring-template";
import { Tag } from "@/lib/models/tag";
import { applyTemplateSchema } from "@/lib/validations/recurring-template";
import { withAuth } from "@/lib/auth-guard";
import { validationError, invalidId } from "@/lib/api-utils";
import { assertMonthsOpen } from "@/lib/settlement-guard";
import { applyTemplateCore } from "@/lib/recurring-apply-core";
import { isItemEnabled, isTemplateEnabled } from "@/lib/recurring-template-utils";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export const POST = withAuth<RouteContext>(async (req, session, context) => {
  const { id } = await context.params;
  const idErr = invalidId(id);
  if (idErr) return idErr;

  const body = await req.json();
  const parsed = applyTemplateSchema.safeParse(body);

  if (!parsed.success) return validationError(parsed);

  const { date, items: overrides } = parsed.data;

  await connectToDatabase();

  const template = await RecurringTemplate.findOne({
    _id: id,
    createdBy: session.user.id,
  }).lean();

  if (!template) {
    return NextResponse.json(
      { error: "Template not found" },
      { status: 404 },
    );
  }

  if (!isTemplateEnabled(template)) {
    return NextResponse.json(
      { error: "This template is paused. Resume it to apply." },
      { status: 422 },
    );
  }

  // Disabled items are skipped; amounts line up with the enabled items in order.
  const activeItems: IRecurringTemplateItem[] = template.items.filter(isItemEnabled);

  if (overrides.length !== activeItems.length) {
    return NextResponse.json(
      { error: "Items count does not match template" },
      { status: 400 },
    );
  }

  const settlementError = await assertMonthsOpen([date]);
  if (settlementError) return settlementError;

  // Validate all tags still exist
  const allTagIds = [
    ...new Set(activeItems.flatMap((i) => i.tagIds.map((id) => id.toString()))),
  ];
  const existingTags = await Tag.find({
    _id: { $in: allTagIds },
  }).lean();
  if (existingTags.length !== allTagIds.length) {
    return NextResponse.json(
      { error: "One or more tags in the template no longer exist" },
      { status: 422 },
    );
  }

  const pathById = new Map(existingTags.map((t) => [String(t._id), t.path as string]));

  const { count } = await applyTemplateCore({
    templateId: id,
    templateName: template.name,
    items: activeItems,
    amounts: overrides.map((o) => o.amount),
    pathById,
    date: new Date(date),
    actorKey: session.user.paidByKey,
  });

  return NextResponse.json({ count }, { status: 201 });
});
