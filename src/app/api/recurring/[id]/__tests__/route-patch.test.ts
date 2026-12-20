import {
  makeSession,
  asMock,
  makeJsonRequest,
  makeIdContext,
  makeParsedSuccess,
  makeParsedFailure,
  VALID_ID,
  VALID_ID_2,
  expectStatus,
  expectError,
} from "@/test/api-helpers";

jest.mock("@/auth", () => ({ auth: jest.fn() }));
jest.mock("@/lib/db", () => ({ connectToDatabase: jest.fn() }));
jest.mock("@/lib/models/recurring-template", () => ({
  RecurringTemplate: {
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
  },
}));
jest.mock("@/lib/models/tag", () => ({
  Tag: { find: jest.fn() },
}));
jest.mock("@/lib/validations/recurring-template", () => ({
  recurringTemplateApiSchema: { safeParse: jest.fn() },
  recurringTemplateToggleSchema: { safeParse: jest.fn() },
}));

import { auth } from "@/auth";
import { RecurringTemplate } from "@/lib/models/recurring-template";
import { recurringTemplateToggleSchema } from "@/lib/validations/recurring-template";
import { PATCH } from "../route";

const mockAuth = asMock(auth);
const mockSafeParse = asMock(recurringTemplateToggleSchema.safeParse);
const mockFindOneAndUpdate = asMock(RecurringTemplate.findOneAndUpdate);

function makeItem(where: string, enabled?: boolean) {
  return {
    paidBy: "john",
    tagIds: [VALID_ID_2],
    amount: 10000,
    where,
    splitType: "split",
    settlementType: "deferred",
    ...(enabled === undefined ? {} : { enabled }),
  };
}

function makeStored(overrides: Record<string, unknown> = {}) {
  return {
    _id: VALID_ID,
    name: "Monthly Bills",
    items: [makeItem("FPL"), makeItem("Netflix")],
    autoApplyEnabled: false,
    autoApplyEnabledAt: null,
    schedule: null,
    lastAppliedAt: null,
    applyCount: 0,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    ...overrides,
  };
}

function mockFindOne(doc: unknown) {
  asMock(RecurringTemplate.findOne).mockReturnValue({
    lean: jest.fn().mockResolvedValue(doc),
  });
}

function mockUpdateReturns(doc: unknown) {
  mockFindOneAndUpdate.mockReturnValue({
    lean: jest.fn().mockResolvedValue(doc),
  });
}

function patchRequest() {
  return makeJsonRequest(`/api/recurring/${VALID_ID}`, {}, "PATCH");
}

describe("PATCH /api/recurring/[id]", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuth.mockResolvedValue(makeSession());
  });

  it("returns 401 when not authenticated", async () => {
    mockAuth.mockResolvedValue(null);
    const res = await PATCH(patchRequest(), makeIdContext());
    await expectStatus(res, 401);
  });

  it("returns 400 for invalid ObjectId", async () => {
    const res = await PATCH(patchRequest(), makeIdContext("not-an-id"));
    await expectError(res, 400, "Invalid ID");
  });

  it("returns 400 when validation fails", async () => {
    mockSafeParse.mockReturnValue(makeParsedFailure());
    const res = await PATCH(patchRequest(), makeIdContext());
    await expectError(res, 400, "Validation failed");
  });

  it("returns 404 when the template is not found or not owned", async () => {
    mockSafeParse.mockReturnValue(makeParsedSuccess({ enabled: false }));
    mockFindOne(null);
    const res = await PATCH(patchRequest(), makeIdContext());
    await expectError(res, 404, "Template not found");
  });

  describe("whole template", () => {
    it("pauses the template and returns it serialized", async () => {
      mockSafeParse.mockReturnValue(makeParsedSuccess({ enabled: false }));
      mockFindOne(makeStored());
      mockUpdateReturns(makeStored({ enabled: false }));

      const res = await PATCH(patchRequest(), makeIdContext());
      const body = await expectStatus(res, 200);

      expect(mockFindOneAndUpdate).toHaveBeenCalledWith(
        { _id: VALID_ID, createdBy: "user-1" },
        { $set: { enabled: false } },
        { returnDocument: "after" }
      );
      expect(body.template.enabled).toBe(false);
    });

    it("re-anchors auto-apply when resuming so the paused stretch isn't backfilled", async () => {
      mockSafeParse.mockReturnValue(makeParsedSuccess({ enabled: true }));
      mockFindOne(
        makeStored({
          enabled: false,
          autoApplyEnabled: true,
          autoApplyEnabledAt: new Date("2026-01-01"),
          schedule: { type: "day_of_month", day: 10 },
        })
      );
      mockUpdateReturns(makeStored({ enabled: true, autoApplyEnabled: true }));

      await PATCH(patchRequest(), makeIdContext());

      const update = mockFindOneAndUpdate.mock.calls[0][1].$set;
      expect(update.enabled).toBe(true);
      expect(update.autoApplyEnabledAt).toBeInstanceOf(Date);
      expect(update.autoApplyEnabledAt.getTime()).toBeGreaterThan(
        new Date("2026-01-01").getTime()
      );
    });

    it("does not touch the auto-apply anchor when resuming a template without auto-apply", async () => {
      mockSafeParse.mockReturnValue(makeParsedSuccess({ enabled: true }));
      mockFindOne(makeStored({ enabled: false, autoApplyEnabled: false }));
      mockUpdateReturns(makeStored());

      await PATCH(patchRequest(), makeIdContext());

      expect(mockFindOneAndUpdate.mock.calls[0][1]).toEqual({ $set: { enabled: true } });
    });

    it("does not re-anchor when enabling a template that was never paused", async () => {
      mockSafeParse.mockReturnValue(makeParsedSuccess({ enabled: true }));
      mockFindOne(makeStored({ autoApplyEnabled: true }));
      mockUpdateReturns(makeStored());

      await PATCH(patchRequest(), makeIdContext());

      expect(mockFindOneAndUpdate.mock.calls[0][1]).toEqual({ $set: { enabled: true } });
    });
  });

  describe("single item", () => {
    it("disables the item at the given index", async () => {
      mockSafeParse.mockReturnValue(makeParsedSuccess({ enabled: false, itemIndex: 1 }));
      mockFindOne(makeStored());
      mockUpdateReturns(
        makeStored({ items: [makeItem("FPL"), makeItem("Netflix", false)] })
      );

      const res = await PATCH(patchRequest(), makeIdContext());
      const body = await expectStatus(res, 200);

      expect(mockFindOneAndUpdate).toHaveBeenCalledWith(
        { _id: VALID_ID, createdBy: "user-1" },
        { $set: { "items.1.enabled": false } },
        { returnDocument: "after" }
      );
      expect(body.template.items.map((i: { enabled: boolean }) => i.enabled)).toEqual([
        true,
        false,
      ]);
    });

    it("re-enables a disabled item", async () => {
      mockSafeParse.mockReturnValue(makeParsedSuccess({ enabled: true, itemIndex: 1 }));
      mockFindOne(makeStored({ items: [makeItem("FPL", false), makeItem("Netflix", false)] }));
      mockUpdateReturns(makeStored());

      await PATCH(patchRequest(), makeIdContext());

      expect(mockFindOneAndUpdate.mock.calls[0][1]).toEqual({
        $set: { "items.1.enabled": true },
      });
    });

    it("returns 404 when the item index is out of range", async () => {
      mockSafeParse.mockReturnValue(makeParsedSuccess({ enabled: false, itemIndex: 5 }));
      mockFindOne(makeStored());
      const res = await PATCH(patchRequest(), makeIdContext());
      await expectError(res, 404, "Item not found");
      expect(mockFindOneAndUpdate).not.toHaveBeenCalled();
    });

    it("returns 422 when disabling the last enabled item", async () => {
      mockSafeParse.mockReturnValue(makeParsedSuccess({ enabled: false, itemIndex: 0 }));
      mockFindOne(makeStored({ items: [makeItem("FPL"), makeItem("Netflix", false)] }));
      const res = await PATCH(patchRequest(), makeIdContext());
      await expectError(res, 422, "At least one item must stay enabled");
      expect(mockFindOneAndUpdate).not.toHaveBeenCalled();
    });
  });
});
