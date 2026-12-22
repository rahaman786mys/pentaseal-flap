import { describe, it, expect } from "vitest";
import { fmtUnits, fmtUsd, fmtEther, shortAddr } from "./format";

describe("format helpers", () => {
  it("formats 18-decimal quote amounts without floating point", () => {
    expect(fmtUsd(1000n * 10n ** 18n)).toBe("1000 test USD");
    expect(fmtUsd(1500n * 10n ** 18n)).toBe("1500 test USD");
    expect(fmtUsd(600n * 10n ** 18n)).toBe("600 test USD");
    expect(fmtEther(400_000_000_000_000_000n)).toBe("0.4 tBNB");
  });
  it("keeps integer precision for token amounts", () => {
    expect(fmtUnits(500_000n * 10n ** 18n, 18, 0)).toBe("500000");
  });
  it("shortens addresses", () => {
    expect(shortAddr("0xBbf400819174E856b5fFD944f3E21d329D10B9B6")).toBe("0xBbf4…B9B6");
  });
});
