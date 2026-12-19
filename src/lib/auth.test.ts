import { describe, expect, it } from "vitest";
import { friendlyAuthError } from "./auth";

describe("friendlyAuthError", () => {
  it("shows a helpful message for invalid credentials", () => {
    expect(friendlyAuthError({ code: "auth/invalid-credential" })).toBe(
      "Wrong email or password.",
    );
  });

  it("explains when an email is already registered", () => {
    expect(friendlyAuthError({ code: "auth/email-already-in-use" })).toBe(
      "This email is already registered — try signing in.",
    );
  });

  it("explains weak passwords", () => {
    expect(friendlyAuthError({ code: "auth/weak-password" })).toBe(
      "Password must be at least 6 characters.",
    );
  });

  it("explains invalid email addresses", () => {
    expect(friendlyAuthError({ code: "auth/invalid-email" })).toBe(
      "That email address doesn't look right.",
    );
  });

  it("shows a helpful message when the sign-in popup is closed", () => {
    expect(friendlyAuthError({ code: "auth/popup-closed-by-user" })).toBe(
      "Sign-in popup was closed before finishing.",
    );
  });

  it("explains when the sign-in popup is blocked", () => {
    expect(friendlyAuthError({ code: "auth/popup-blocked" })).toBe(
      "Popup blocked — allow popups for this site and retry.",
    );
  });

  it("explains when a sign-in method is not enabled in Firebase", () => {
    expect(friendlyAuthError({ code: "auth/operation-not-allowed" })).toBe(
      "This sign-in method isn't enabled yet in the Firebase project.",
    );
  });

  it("gives a helpful message for network failures", () => {
    expect(friendlyAuthError({ code: "auth/network-request-failed" })).toBe(
      "Network error — check your connection and retry.",
    );
  });

  it("does not mention preview mode when Firebase is not configured", () => {
    expect(friendlyAuthError({ code: "firebase-not-configured" })).toBe(
      "Firebase isn't configured yet — sign-in is unavailable.",
    );
  });

  it("does not expose unexpected technical error details", () => {
    expect(
      friendlyAuthError(new Error("Internal server error: sensitive diagnostic details")),
    ).toBe("Sign-in failed — please try again.");
  });

  it("handles unknown errors safely", () => {
    expect(friendlyAuthError(null)).toBe("Sign-in failed — please try again.");
  });
});
