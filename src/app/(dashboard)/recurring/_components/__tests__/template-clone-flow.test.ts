import { getTemplateFormDefaults } from "../template-form-schema";

describe("clone flow defaults", () => {
  const template = {
    name: "Monthly Bills",
    items: [
      {
        paidBy: "partner-a",
        tagIds: ["tag-1"],
        amount: 1250,
        where: "Publix",
        notes: "Groceries",
        splitType: "split" as const,
        settlementType: "deferred" as const,
      },
    ],
    autoApplyEnabled: true,
    schedule: { type: "day_of_month" as const, day: 15, weekendAdjustment: "none" as const },
  };

  it("prefills clone state from the source template", () => {
    const values = getTemplateFormDefaults(template, { mode: "clone" });

    expect(values.name).toBe("Copy of Monthly Bills");
    expect(values.autoApplyEnabled).toBe(false);
    expect(values.items[0]).toMatchObject({
      amount: "12.50",
      where: "Publix",
      notes: "Groceries",
      splitType: "split",
      settlementType: "deferred",
    });
    expect(values.scheduleType).toBe("day_of_month");
    expect(values.scheduleDay).toBe("15");
  });

  it("keeps edit mode on the original template values", () => {
    const values = getTemplateFormDefaults(template, { mode: "edit" });

    expect(values.name).toBe("Monthly Bills");
    expect(values.autoApplyEnabled).toBe(true);
  });

  it("treats cancel as a no-op by leaving the original record unchanged", () => {
    const cloneValues = getTemplateFormDefaults(template, { mode: "clone" });
    const originalValues = getTemplateFormDefaults(template, { mode: "edit" });

    expect(cloneValues.name).not.toBe(originalValues.name);
    expect(cloneValues.autoApplyEnabled).toBe(false);
    expect(originalValues.autoApplyEnabled).toBe(true);
  });
});
