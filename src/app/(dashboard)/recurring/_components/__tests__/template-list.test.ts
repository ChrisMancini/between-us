import { getTemplateCardActionMenuItems } from "../template-list";

describe("template card action menu", () => {
  it("exposes the expected secondary actions", () => {
    expect(getTemplateCardActionMenuItems()).toEqual(["Edit", "Clone", "Delete"]);
  });
});
