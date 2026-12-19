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

  it("shows only GitHub sign-in and removes email, Google and preview options", () => {
    vi.spyOn(authModule, "useAuth").mockReturnValue({ ready: true, session: null });

    render(<Account />);

    expect(screen.getByRole("heading", { name: "Sign in to PortaD" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue with GitHub" })).toBeEnabled();

    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /google/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /preview/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /create an account/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/preview/i)).not.toBeInTheDocument();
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

  it("shows a friendly error for failed GitHub sign-in and clears it on retry", async () => {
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
        provider: "github.com",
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

    expect(screen.getByText("GitHub")).toBeInTheDocument();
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
