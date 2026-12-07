import { describe, expect, it } from "vitest";

import { PRODUCT_FIELD_LABELS, PRODUCT_FIELDS_BY_TAB } from "./product-form-fields";

describe("product form fields", () => {
  it("names every field that lives in a tab", () => {
    const inTabs = Object.values(PRODUCT_FIELDS_BY_TAB).flat().filter((f) => f !== "status");
    for (const field of inTabs) {
      expect(PRODUCT_FIELD_LABELS[field], field).toBeTruthy();
    }
  });

  it("puts every labelled field in some tab, so the submit can lead to it", () => {
    const inTabs = new Set<string>(Object.values(PRODUCT_FIELDS_BY_TAB).flat());
    for (const field of Object.keys(PRODUCT_FIELD_LABELS)) {
      expect(inTabs.has(field), field).toBe(true);
    }
  });
});
