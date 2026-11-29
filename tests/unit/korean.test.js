import { describe, expect, it } from "vitest";
import { hasHangul, romanizeHangul } from "../../src/korean.js";
import { operatorName } from "../../src/operators.js";

describe("romanizeHangul", () => {
  it("follows the Revised Romanization of station signs", () => {
    expect(romanizeHangul("서울")).toBe("Seoul");
    expect(romanizeHangul("부산")).toBe("Busan");
    expect(romanizeHangul("대전")).toBe("Daejeon");
    expect(romanizeHangul("광명")).toBe("Gwangmyeong");
    expect(romanizeHangul("신경주")).toBe("Singyeongju");
    expect(romanizeHangul("별래")).toBe("Byeollae");
  });

  it("leaves other characters and capitalises each word", () => {
    expect(romanizeHangul("KTX-산천 317")).toBe("KTX-Sancheon 317");
    expect(hasHangul("서울")).toBe(true);
    expect(hasHangul("Seoul")).toBe(false);
  });
});

describe("operatorName", () => {
  const seoul = { lat: 37.55, lon: 126.97 };
  const beijing = { lat: 39.9, lon: 116.4 };

  it("gives the official Latin name of known operators", () => {
    expect(operatorName("中国国家铁路集团有限公司", beijing, "fr")).toBe(
      "China Railway",
    );
    expect(operatorName("코레일", seoul, "fr")).toBe("Korail");
  });

  it("spells unknown ones when the script allows, and leaves Chinese to its readers", () => {
    expect(operatorName("서울교통공사", seoul, "fr")).toBe(
      "Seoulgyotonggongsa",
    );
    expect(operatorName("中国国家铁路集团有限公司", beijing, "zh")).toBe(
      "中国国家铁路集团有限公司",
    );
    expect(operatorName("SNCF", { lat: 48.8, lon: 2.3 }, "fr")).toBe("SNCF");
  });
});
