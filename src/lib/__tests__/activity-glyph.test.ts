import {
  activityGlyphLabel,
  ACTION_ICONS,
  ACTION_COLORS,
  UNKNOWN_ACTION_ICON,
  UNKNOWN_ACTION_COLOR,
} from "@/lib/activity-glyph";
import type { ActivityAction } from "@/lib/models/activity";

describe("activityGlyphLabel", () => {
  // The template card (recurring page) and the activity feed both render the
  // auto-apply glyph and must speak the same color-blind-safe language. Pin the
  // shared labels so the two surfaces can never drift apart (issue #79).
  it("labels an automatic recurring apply", () => {
    expect(activityGlyphLabel("recurring_auto_apply")).toBe(
      "Automatic recurring apply"
    );
  });

  it("labels an auto-apply alert distinctly from a normal apply", () => {
    expect(activityGlyphLabel("recurring_auto_apply_alert")).toBe(
      "Auto-apply alert"
    );
    expect(activityGlyphLabel("recurring_auto_apply_alert")).not.toBe(
      activityGlyphLabel("recurring_auto_apply")
    );
  });

  it("returns undefined for actions whose summary text already says everything", () => {
    expect(activityGlyphLabel("expense_created")).toBeUndefined();
    expect(activityGlyphLabel("month_settled")).toBeUndefined();
  });
});

describe("UNKNOWN_ACTION_ICON / UNKNOWN_ACTION_COLOR fallback", () => {
  // Legacy documents can carry an `action` value outside the current
  // ActivityAction enum (a renamed or retired action type). Consumers look up
  // ACTION_ICONS/ACTION_COLORS and fall back to these for an unrecognized key,
  // instead of throwing (issue #121 follow-up).
  it("is distinct from every known action's icon and color", () => {
    const legacyAction = "actionable_create" as ActivityAction;
    expect(ACTION_ICONS[legacyAction] ?? UNKNOWN_ACTION_ICON).toBe(UNKNOWN_ACTION_ICON);
    expect(ACTION_COLORS[legacyAction] ?? UNKNOWN_ACTION_COLOR).toEqual(UNKNOWN_ACTION_COLOR);
  });

  it("leaves known actions unaffected", () => {
    const known: ActivityAction = "expense_create";
    expect(ACTION_ICONS[known] ?? UNKNOWN_ACTION_ICON).toBe(ACTION_ICONS.expense_create);
    expect(ACTION_COLORS[known] ?? UNKNOWN_ACTION_COLOR).toEqual(ACTION_COLORS.expense_create);
  });
});
