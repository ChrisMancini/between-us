import {
  normalizeTemplateItemTagIds,
  serializeTemplate,
  isItemEnabled,
  isTemplateEnabled,
} from "../recurring-template-utils";

describe("normalizeTemplateItemTagIds", () => {
  it("collapses each item's tagIds independently", () => {
    const pathById = new Map([
      ["bills", "Bills"],
      ["electric", "Bills/Electric"],
      ["groceries", "Groceries"],
    ]);

    const items = [
      { name: "Electric", tagIds: ["bills", "electric"] },
      { name: "Groceries", tagIds: ["groceries"] },
    ];

    const result = normalizeTemplateItemTagIds(items, pathById);

    expect(result).toEqual([
      { name: "Electric", tagIds: ["electric"] },
      { name: "Groceries", tagIds: ["groceries"] },
    ]);
  });

  it("does not collapse tags across separate items", () => {
    const pathById = new Map([
      ["bills", "Bills"],
      ["electric", "Bills/Electric"],
    ]);

    const items = [
      { tagIds: ["bills"] },
      { tagIds: ["electric"] },
    ];

    const result = normalizeTemplateItemTagIds(items, pathById);

    expect(result).toEqual([{ tagIds: ["bills"] }, { tagIds: ["electric"] }]);
  });
});


describe("enabled flags", () => {
  it("treats a missing flag as enabled and only an explicit false as disabled", () => {
    expect(isItemEnabled({})).toBe(true);
    expect(isItemEnabled({ enabled: true })).toBe(true);
    expect(isItemEnabled({ enabled: false })).toBe(false);
    expect(isTemplateEnabled({})).toBe(true);
    expect(isTemplateEnabled({ enabled: false })).toBe(false);
  });

  it("serializes documents saved before the flags existed as enabled", () => {
    const serialized = serializeTemplate({
      _id: "t1",
      name: "Monthly Bills",
      items: [
        {
          paidBy: "john",
          tagIds: [],
          amount: 100,
          where: "FPL",
          splitType: "split",
          settlementType: "deferred",
        },
      ],
      lastAppliedAt: null,
      applyCount: 0,
      createdAt: new Date("2026-01-01"),
      updatedAt: new Date("2026-01-01"),
    } as unknown as Parameters<typeof serializeTemplate>[0]);

    expect(serialized.enabled).toBe(true);
    expect(serialized.items[0].enabled).toBe(true);
  });

  it("serializes paused templates and disabled items", () => {
    const serialized = serializeTemplate({
      _id: "t1",
      name: "Monthly Bills",
      enabled: false,
      items: [
        {
          paidBy: "john",
          tagIds: [],
          amount: 100,
          where: "FPL",
          splitType: "split",
          settlementType: "deferred",
          enabled: false,
        },
      ],
      lastAppliedAt: null,
      applyCount: 0,
      createdAt: new Date("2026-01-01"),
      updatedAt: new Date("2026-01-01"),
    } as unknown as Parameters<typeof serializeTemplate>[0]);

    expect(serialized.enabled).toBe(false);
    expect(serialized.items[0].enabled).toBe(false);
  });
});
