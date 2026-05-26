import { describe, it, expect } from "vitest";
import * as Enums from "../src/enums/generated.js";
import { ENUMS } from "../src/enums/generated.js";

describe("enums", () => {
  it("ENUMS exports >= 100 enum tables (SSOT count guard)", () => {
    expect(Object.keys(ENUMS).length).toBeGreaterThanOrEqual(100);
  });

  it("AccountKind has expected values", () => {
    expect(Enums.AccountKindValues).toContain("anonymous");
    expect(Enums.AccountKindValues).toContain("email");
  });

  it("AccountStatus is state_machine", () => {
    expect(Enums.AccountStatusValues).toEqual(["active", "frozen", "deleted", "absorbed"]);
  });

  it("every enum value array is non-empty", () => {
    for (const [name, vals] of Object.entries(ENUMS)) {
      expect(vals.length, `${name} should have at least 1 value`).toBeGreaterThan(0);
    }
  });
});
