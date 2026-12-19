import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import React from "react";

import Account from "./page";
import * as authModule from "@/lib/auth";

vi.mock("@/components/reveal", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/lib/firebase", () => ({
  firebaseEnabled: true,
  getFirebaseApi: () => null,
}));

describe("Account page", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("validates empty, malformed, and oversized credentials before calling auth", () => {
    vi.spyOn(authModule, "useAuth").mockReturnValue({ ready: true, session: null });
    const signInSpy = vi.spyOn(authModule, "signInEmail").mockResolvedValue();

    render(<Account />);

    const emailInput = screen.getByLabelText("Email");
    const passwordInput = screen.getByLabelText("Password");
    const submitBtn = screen.getByRole("button", { name: "Sign in" });

    // Empty submit
    fireEvent.click(submitBtn);
    expect(screen.getByRole("alert")).toHaveTextContent("Enter an email and password.");
    expect(signInSpy).not.toHaveBeenCalled();

    // Malformed email
    fireEvent.change(emailInput, { target: { value: "invalid-email" } });
    fireEvent.change(passwordInput, { target: { value: "secret123" } });
    fireEvent.click(submitBtn);
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid email address.");
    expect(signInSpy).not.toHaveBeenCalled();

    // Oversized password (>128 chars)
    fireEvent.change(emailInput, { target: { value: "user@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "a".repeat(129) } });
    fireEvent.click(submitBtn);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Password must be 128 characters or fewer.",
    );
    expect(signInSpy).not.toHaveBeenCalled();
  });

  it("enforces minimum password length on account creation", () => {
    vi.spyOn(authModule, "useAuth").mockReturnValue({ ready: true, session: null });
    const signUpSpy = vi.spyOn(authModule, "signUpEmail").mockResolvedValue();

    render(<Account />);

    fireEvent.click(screen.getByRole("button", { name: /new here\? create an account/i }));
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "new@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Password must be at least 6 characters.",
    );
    expect(signUpSpy).not.toHaveBeenCalled();
  });

  it("recovers UI state after failed sign-in and clears error on input edit", async () => {
    vi.spyOn(authModule, "useAuth").mockReturnValue({ ready: true, session: null });
    vi.spyOn(authModule, "signInEmail").mockRejectedValue({
      code: "auth/invalid-credential",
    });

    render(<Account />);

    const emailInput = screen.getByLabelText("Email");
    const passwordInput = screen.getByLabelText("Password");
    const submitBtn = screen.getByRole("button", { name: "Sign in" });

    fireEvent.change(emailInput, { target: { value: "user@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "wrongpass" } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Wrong email or password.");
    });
    expect(submitBtn).not.toBeDisabled();

    // Error clears when user modifies input
    fireEvent.change(passwordInput, { target: { value: "newpass123" } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("starts GitHub sign-in, shows busy state and blocks a second click", async () => {
    vi.spyOn(authModule, "useAuth").mockReturnValue({ ready: true, session: null });
    let resolveSignIn!: () => void;
    const signInPromise = new Promise<void>((resolve) => {
      resolveSignIn = resolve;
    });
    const githubSpy = vi.spyOn(authModule, "signInWithGitHub").mockReturnValue(signInPromise);

    render(<Account />);

    const button = screen.getByRole("button", { name: "Continue with GitHub" });
    fireEvent.click(button);

    expect(githubSpy).toHaveBeenCalledTimes(1);
    expect(button).toBeDisabled();

    fireEvent.click(button);
    expect(githubSpy).toHaveBeenCalledTimes(1);

    resolveSignIn();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Continue with GitHub" })).toBeEnabled();
    });
  });

  it("shows a friendly GitHub error and clears it on retry", async () => {
    vi.spyOn(authModule, "useAuth").mockReturnValue({ ready: true, session: null });
    const githubSpy = vi
      .spyOn(authModule, "signInWithGitHub")
      .mockRejectedValueOnce({ code: "auth/popup-closed-by-user" })
      .mockResolvedValueOnce();

    render(<Account />);

    const button = screen.getByRole("button", { name: "Continue with GitHub" });
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Sign-in popup was closed before finishing.",
      );
    });
    expect(button).toBeEnabled();

    fireEvent.click(button);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await waitFor(() => {
      expect(githubSpy).toHaveBeenCalledTimes(2);
    });
  });

  it("keeps email/password and GitHub sign-in while removing Google and preview options", () => {
    vi.spyOn(authModule, "useAuth").mockReturnValue({ ready: true, session: null });

    render(<Account />);

    expect(screen.getByRole("heading", { name: "Sign in to PortaD" })).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /new here\? create an account/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue with GitHub" })).toBeEnabled();

    expect(screen.queryByRole("button", { name: /google/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /preview/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/preview/i)).not.toBeInTheDocument();
  });

  it("renders signed-in session card, handles clipboard fallback, and disables repeat sign out", async () => {
    let resolveSignOut!: () => void;
    const signOutPromise = new Promise<void>((resolve) => {
      resolveSignOut = resolve;
    });
    const signOutSpy = vi.spyOn(authModule, "signOut").mockReturnValue(signOutPromise);

    vi.spyOn(authModule, "useAuth").mockReturnValue({
      ready: true,
      session: {
        email: "dev@portad.io",
        uid: "uid-123",
        provider: "password",
        mode: "firebase",
        since: "2026-11-10T10:00:00.000Z",
        expiresAt: "2026-11-10T11:00:00.000Z",
        token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9",
      },
    });

    // Simulate clipboard error
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn().mockRejectedValue(new Error("Denied")) },
      configurable: true,
    });

    render(<Account />);

    expect(screen.getByText("Email & password")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Copy ID token" }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Clipboard unavailable" })).toBeInTheDocument();
    });

    const signOutBtn = screen.getByRole("button", { name: "Sign out" });
    fireEvent.click(signOutBtn);
    fireEvent.click(signOutBtn);

    expect(signOutSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Signing out…" })).toBeDisabled();

    resolveSignOut();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Sign out" })).not.toBeDisabled();
    });
  });
});
