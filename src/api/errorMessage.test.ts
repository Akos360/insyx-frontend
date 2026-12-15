import { describe, expect, it } from "vitest";
import { apiErrorCode, apiErrorMessage } from "./errorMessage";

const axiosError = (data: unknown) => ({ response: { data } });

describe("apiErrorMessage", () => {
  it("returns the backend message", () => {
    expect(apiErrorMessage(axiosError({ message: "Email taken" }))).toBe("Email taken");
  });

  it("joins validation message arrays", () => {
    expect(apiErrorMessage(axiosError({ message: ["a too short.", "b missing."] }))).toBe("a too short. b missing.");
  });

  it("falls back for non-API errors", () => {
    expect(apiErrorMessage(new Error("network"), "Fallback")).toBe("Fallback");
    expect(apiErrorMessage(undefined)).toBe("Something went wrong. Please try again.");
  });
});

describe("apiErrorCode", () => {
  it("reads the code, if any", () => {
    expect(apiErrorCode(axiosError({ code: "EMAIL_NOT_VERIFIED" }))).toBe("EMAIL_NOT_VERIFIED");
    expect(apiErrorCode(new Error("x"))).toBeUndefined();
  });
});
