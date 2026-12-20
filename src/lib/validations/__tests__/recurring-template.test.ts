import {
  recurringTemplateApiSchema,
  recurringTemplateToggleSchema,
} from "../recurring-template";

const item = {
  paidBy: "john",
  tagIds: ["tag-1"],
  amount: 10000,
  where: "FPL",
  splitType: "split" as const,
  settlementType: "deferred" as const,
};

describe("recurringTemplateApiSchema enabled flags", () => {
  it("defaults an item's enabled flag to true", () => {
    const parsed = recurringTemplateApiSchema.parse({ name: "Bills", items: [item] });
    expect(parsed.items[0].enabled).toBe(true);
  });

  it("keeps an explicit disabled flag", () => {
    const parsed = recurringTemplateApiSchema.parse({
      name: "Bills",
      items: [item, { ...item, where: "Netflix", enabled: false }],
    });
    expect(parsed.items.map((i) => i.enabled)).toEqual([true, false]);
  });

  it("rejects a template whose items are all disabled", () => {
    const result = recurringTemplateApiSchema.safeParse({
      name: "Bills",
      items: [{ ...item, enabled: false }],
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toMatch(/at least one item must stay enabled/i);
  });
});

describe("recurringTemplateToggleSchema", () => {
  it("accepts a template-level toggle", () => {
    expect(recurringTemplateToggleSchema.safeParse({ enabled: false }).success).toBe(true);
  });

  it("accepts an item-level toggle", () => {
    expect(
      recurringTemplateToggleSchema.safeParse({ enabled: true, itemIndex: 2 }).success
    ).toBe(true);
  });

  it("rejects a missing flag, a negative index and a fractional index", () => {
    expect(recurringTemplateToggleSchema.safeParse({}).success).toBe(false);
    expect(
      recurringTemplateToggleSchema.safeParse({ enabled: true, itemIndex: -1 }).success
    ).toBe(false);
    expect(
      recurringTemplateToggleSchema.safeParse({ enabled: true, itemIndex: 1.5 }).success
    ).toBe(false);
  });
});
