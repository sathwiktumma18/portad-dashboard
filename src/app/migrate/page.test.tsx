import {
  render,
  screen,
  fireEvent,
  cleanup,
  within,
} from "@testing-library/react";
import { describe, it, expect, afterEach, vi } from "vitest";
import React from "react";
import Migrate from "./page";

// Mock motion/react so AnimatePresence renders synchronously in jsdom.
// The real library waits for exit animations to complete before showing the
// next child (mode="wait"), which never happens in a headless test environment.
vi.mock("motion/react", () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
  motion: {
    div: ({
      children,
      ...props
    }: React.ComponentProps<"div"> & Record<string, unknown>) => {
      const motionKeys = new Set([
        "initial",
        "animate",
        "exit",
        "transition",
        "variants",
        "whileHover",
        "whileTap",
        "whileFocus",
        "whileDrag",
        "whileInView",
        "viewport",
        "onAnimationStart",
        "onAnimationComplete",
        "layout",
        "layoutId",
      ]);
      const domProps = Object.fromEntries(
        Object.entries(props).filter(([k]) => !motionKeys.has(k)),
      );
      return React.createElement("div", domProps, children);
    },
  },
  useReducedMotion: () => false,
}));

afterEach(() => {
  cleanup();
});

/* ─── helpers ─────────────────────────────────────────────────────── */

/** Advance the wizard to a given step with default selections.          */
function advanceToStep(step: number) {
  render(<Migrate />);

  if (step >= 1) {
    fireEvent.click(screen.getByRole("button", { name: /notion/i }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
  }
  if (step >= 2) {
    fireEvent.click(screen.getByRole("button", { name: /huly/i }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
  }
  if (step >= 3) {
    const fileInput = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    const file = new File(["payload"], "demo.portad", {
      type: "application/zip",
    });
    fireEvent.change(fileInput, { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  }
}

/* ═══════════════════════════════════════════════════════════════════ */
/*  Step 0 — Source selection                                         */
/* ═══════════════════════════════════════════════════════════════════ */
describe("Migrate wizard", () => {
  describe("Step 0 — Source selection", () => {
    it("starts on the Source step and shows the step counter", () => {
      render(<Migrate />);
      expect(screen.getByText("Choose a source")).toBeInTheDocument();
      expect(screen.getByText("step 1 / 4")).toBeInTheDocument();
    });

    it("disables the Back button on the first step", () => {
      render(<Migrate />);
      expect(screen.getByRole("button", { name: "Back" })).toBeDisabled();
    });

    it("disables the Next button until a source is selected", () => {
      render(<Migrate />);
      expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    });
    it("shows a validation message when no source is selected", () => {
      render(<Migrate />);

      expect(
        screen.getByText(
          "A source platform is required to proceed to the target step.",
        ),
      ).toBeInTheDocument();

      expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    });

    it("keeps planned sources disabled and unselectable", () => {
      render(<Migrate />);
      expect(screen.getByRole("button", { name: /trello/i })).toBeDisabled();
      expect(screen.getByRole("button", { name: /clickup/i })).toBeDisabled();
    });

    it("enables the Next button once a source is selected", () => {
      render(<Migrate />);
      fireEvent.click(screen.getByRole("button", { name: /notion/i }));
      expect(screen.getByRole("button", { name: "Next" })).toBeEnabled();
    });

    it("allows selecting Fixtures demo as a source", () => {
      render(<Migrate />);
      fireEvent.click(screen.getByRole("button", { name: /fixtures demo/i }));
      expect(screen.getByRole("button", { name: "Next" })).toBeEnabled();
    });

    it("renders detail text for each source option", () => {
      render(<Migrate />);
      expect(
        screen.getByText("Pages, databases, attachments"),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Synthetic workspace, no account needed"),
      ).toBeInTheDocument();
      expect(screen.getByText("Planned (0.3)")).toBeInTheDocument();
      expect(screen.getByText("Planned (0.4)")).toBeInTheDocument();
    });

    it("displays 'planned' badges on disabled sources", () => {
      render(<Migrate />);
      const badges = screen.getAllByText("planned");
      // Trello and ClickUp are planned
      expect(badges).toHaveLength(2);
    });
  });

  /* ═══════════════════════════════════════════════════════════════════ */
  /*  Step 1 — Target selection                                        */
  /* ═══════════════════════════════════════════════════════════════════ */
  describe("Step 1 — Target selection", () => {
    it("advances to the Target step and updates the counter", () => {
      render(<Migrate />);
      fireEvent.click(screen.getByRole("button", { name: /notion/i }));
      fireEvent.click(screen.getByRole("button", { name: "Next" }));
      expect(screen.getByText("Choose a target")).toBeInTheDocument();
      expect(screen.getByText("step 2 / 4")).toBeInTheDocument();
    });

    it("can go back from the Target step to the Source step", () => {
      render(<Migrate />);
      fireEvent.click(screen.getByRole("button", { name: /notion/i }));
      fireEvent.click(screen.getByRole("button", { name: "Next" }));
      fireEvent.click(screen.getByRole("button", { name: "Back" }));
      expect(screen.getByText("Choose a source")).toBeInTheDocument();
      expect(screen.getByText("step 1 / 4")).toBeInTheDocument();
    });

    it("shows a validation message when no target is selected", () => {
      render(<Migrate />);

      fireEvent.click(screen.getByRole("button", { name: /notion/i }));
      fireEvent.click(screen.getByRole("button", { name: "Next" }));

      expect(
        screen.getByText(
          "A destination platform is required to proceed to package upload.",
        ),
      ).toBeInTheDocument();

      expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    });

    it("disables Next on the Target step until a target is selected", () => {
      render(<Migrate />);
      fireEvent.click(screen.getByRole("button", { name: /notion/i }));
      fireEvent.click(screen.getByRole("button", { name: "Next" }));
      expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    });

    it("keeps planned targets disabled and unselectable", () => {
      render(<Migrate />);
      fireEvent.click(screen.getByRole("button", { name: /notion/i }));
      fireEvent.click(screen.getByRole("button", { name: "Next" }));

      // Notion target is planned (not ready)
      const notionTarget = screen.getByRole("button", {
        name: /round-trip import planned/i,
      });
      expect(notionTarget).toBeDisabled();
    });

    it("enables Next after selecting Huly as target", () => {
      render(<Migrate />);
      fireEvent.click(screen.getByRole("button", { name: /notion/i }));
      fireEvent.click(screen.getByRole("button", { name: "Next" }));
      fireEvent.click(screen.getByRole("button", { name: /huly/i }));
      expect(screen.getByRole("button", { name: "Next" })).toBeEnabled();
    });

    it("shows target detail text", () => {
      render(<Migrate />);
      fireEvent.click(screen.getByRole("button", { name: /notion/i }));
      fireEvent.click(screen.getByRole("button", { name: "Next" }));
      expect(
        screen.getByText("Unified Import Format workspace"),
      ).toBeInTheDocument();
      expect(screen.getByText("Round-trip import planned")).toBeInTheDocument();
    });
  });

  /* ═══════════════════════════════════════════════════════════════════ */
  /*  Step 2 — Package upload                                          */
  /* ═══════════════════════════════════════════════════════════════════ */
  describe("Step 2 — Package upload", () => {
    it("advances to the Package step after selecting a target", () => {
      render(<Migrate />);
      fireEvent.click(screen.getByRole("button", { name: /notion/i }));
      fireEvent.click(screen.getByRole("button", { name: "Next" }));
      fireEvent.click(screen.getByRole("button", { name: /huly/i }));
      fireEvent.click(screen.getByRole("button", { name: "Next" }));
      expect(screen.getByText("Attach a package")).toBeInTheDocument();
      expect(screen.getByText("step 3 / 4")).toBeInTheDocument();
    });

    it("shows the Continue button label on the Package step", () => {
      advanceToStep(2);
      expect(
        screen.getByRole("button", { name: "Continue" }),
      ).toBeInTheDocument();
    });

    it("disables Continue until a file is attached", () => {
      advanceToStep(2);
      expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    });

    it("shows a validation message when no package is selected", () => {
      advanceToStep(2);

      expect(
        screen.getByText(
          "A .portad or .zip package archive is required to advance.",
        ),
      ).toBeInTheDocument();

      expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    });

    it("shows default upload prompt text", () => {
      advanceToStep(2);
      expect(
        screen.getByText("Click to choose a .zip or .portad package."),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/or run portad export to create one/i),
      ).toBeInTheDocument();
    });

    it("displays uploaded file name and enables Continue after upload", () => {
      advanceToStep(2);

      const fileInput = document.querySelector(
        'input[type="file"]',
      ) as HTMLInputElement;
      const file = new File(["payload"], "workspace.portad", {
        type: "application/zip",
      });
      fireEvent.change(fileInput, { target: { files: [file] } });

      expect(screen.getByText("workspace.portad")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled();
    });

    it("shows a package preview tree after file upload", () => {
      advanceToStep(2);

      const fileInput = document.querySelector(
        'input[type="file"]',
      ) as HTMLInputElement;
      const file = new File(["payload"], "export.portad", {
        type: "application/zip",
      });
      fireEvent.change(fileInput, { target: { files: [file] } });

      expect(screen.getByText(/preview · export\.portad/)).toBeInTheDocument();
      // Verify tree items are rendered
      expect(screen.getByText(/notion\.portad\//)).toBeInTheDocument();
      expect(screen.getByText(/manifest\.json/)).toBeInTheDocument();
      expect(screen.getByText(/report\.json/)).toBeInTheDocument();
      expect(screen.getByText(/pages\.json/)).toBeInTheDocument();
      expect(screen.getByText(/databases\.json/)).toBeInTheDocument();
      expect(screen.getByText(/comments\.json/)).toBeInTheDocument();
    });

    it("accepts .zip and .portad file types", () => {
      advanceToStep(2);

      const fileInput = document.querySelector(
        'input[type="file"]',
      ) as HTMLInputElement;
      expect(fileInput.accept).toBe(".zip,.portad");
      const validFile = new File(["payload"], "sample.zip", {
        type: "application/zip",
      });

      fireEvent.change(fileInput, { target: { files: [validFile] } });

      expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled();
    });

    it("clears the previous valid file when an invalid file is selected", () => {
      advanceToStep(2);

      const fileInput = document.querySelector(
        'input[type="file"]',
      ) as HTMLInputElement;

      const validFile = new File(["payload"], "sample.zip", {
        type: "application/zip",
      });

      fireEvent.change(fileInput, { target: { files: [validFile] } });

      expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled();

      const invalidFile = new File(["payload"], "sample.txt", {
        type: "text/plain",
      });

      fireEvent.change(fileInput, { target: { files: [invalidFile] } });

      expect(screen.getByRole("alert")).toHaveTextContent(
        "Invalid file type. Please upload a valid .portad or .zip package archive.",
      );
      expect(screen.queryByText("sample.zip")).not.toBeInTheDocument();

      expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    });
    it("rejects files with unsupported extensions", () => {
      advanceToStep(2);

      const fileInput = document.querySelector(
        'input[type="file"]',
      ) as HTMLInputElement;

      const file = new File(["payload"], "sample.txt", {
        type: "text/plain",
      });

      fireEvent.change(fileInput, { target: { files: [file] } });

      expect(screen.getByRole("alert")).toHaveTextContent(
        "Invalid file type. Please upload a valid .portad or .zip package archive.",
      );

      expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    });

    it("can go back from the Package step to the Target step", () => {
      advanceToStep(2);
      fireEvent.click(screen.getByRole("button", { name: "Back" }));
      expect(screen.getByText("Choose a target")).toBeInTheDocument();
      expect(screen.getByText("step 2 / 4")).toBeInTheDocument();
    });
  });

  /* ═══════════════════════════════════════════════════════════════════ */
  /*  Step 3 — Run the migration                                       */
  /* ═══════════════════════════════════════════════════════════════════ */
  describe("Step 3 — Run the migration", () => {
    it("shows the Run step and keeps the hosted run button disabled", () => {
      advanceToStep(3);
      expect(screen.getByText("Run the migration")).toBeInTheDocument();
      expect(screen.getByText("step 4 / 4")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Run hosted migration" }),
      ).toBeDisabled();
    });

    it("displays CLI commands on the Run step", () => {
      advanceToStep(3);
      expect(screen.getByText("portad export notion")).toBeInTheDocument();
      expect(
        screen.getByText("portad transform --target huly"),
      ).toBeInTheDocument();
      expect(
        screen.getByText("portad import huly workspace.portad --resume"),
      ).toBeInTheDocument();
    });

    it("shows the hosted execution warning message", () => {
      advanceToStep(3);
      expect(
        screen.getByText(/hosted execution not enabled yet/i),
      ).toBeInTheDocument();
    });

    it("shows a terminal UI chrome on the Run step", () => {
      advanceToStep(3);
      expect(screen.getByText("terminal")).toBeInTheDocument();
    });

    it("disables Next button on the last step", () => {
      advanceToStep(3);
      // On the last step, the next/continue button should not advance further.
      // The button that would be "Next" is now disabled because step === 3.
      // We find it by its text — on step 3 it shows "Next" (not "Continue")
      const nextBtn = screen.getByRole("button", { name: "Next" });
      expect(nextBtn).toBeDisabled();
    });

    it("can go back from the Run step to the Package step", () => {
      advanceToStep(3);
      fireEvent.click(screen.getByRole("button", { name: "Back" }));
      expect(screen.getByText("Attach a package")).toBeInTheDocument();
      expect(screen.getByText("step 3 / 4")).toBeInTheDocument();
    });
  });

  /* ═══════════════════════════════════════════════════════════════════ */
  /*  Stepper indicator                                                */
  /* ═══════════════════════════════════════════════════════════════════ */
  describe("Stepper indicator", () => {
    it("renders all four step labels in the stepper", () => {
      render(<Migrate />);
      const stepper = screen.getByRole("list");
      const items = within(stepper).getAllByRole("listitem");
      expect(items).toHaveLength(4);

      expect(within(stepper).getByText("Source")).toBeInTheDocument();
      expect(within(stepper).getByText("Target")).toBeInTheDocument();
      expect(within(stepper).getByText("Package")).toBeInTheDocument();
      expect(within(stepper).getByText("Run")).toBeInTheDocument();
    });

    it("shows step numbers 1–4 on initial load", () => {
      render(<Migrate />);
      const stepper = screen.getByRole("list");
      expect(within(stepper).getByText("1")).toBeInTheDocument();
      expect(within(stepper).getByText("2")).toBeInTheDocument();
      expect(within(stepper).getByText("3")).toBeInTheDocument();
      expect(within(stepper).getByText("4")).toBeInTheDocument();
    });

    it("shows a checkmark for completed steps", () => {
      // Advance to step 2 (Target) — step 0 (Source) should show ✓
      render(<Migrate />);
      fireEvent.click(screen.getByRole("button", { name: /notion/i }));
      fireEvent.click(screen.getByRole("button", { name: "Next" }));

      const stepper = screen.getByRole("list");
      expect(within(stepper).getByText("✓")).toBeInTheDocument();
    });
  });

  /* ═══════════════════════════════════════════════════════════════════ */
  /*  Page header                                                      */
  /* ═══════════════════════════════════════════════════════════════════ */
  describe("Page header", () => {
    it("renders the page heading and subtitle", () => {
      render(<Migrate />);
      expect(screen.getByText("New migration")).toBeInTheDocument();
      expect(
        screen.getByText("Four steps, zero surprises"),
      ).toBeInTheDocument();
    });

    it("renders the CLI info description", () => {
      render(<Migrate />);
      expect(
        screen.getByText(/hosted execution is not enabled yet/i),
      ).toBeInTheDocument();
    });
  });

  /* ═══════════════════════════════════════════════════════════════════ */
  /*  Full wizard flow                                                  */
  /* ═══════════════════════════════════════════════════════════════════ */
  describe("Full wizard flow", () => {
    it("completes the entire wizard flow from Source to Run", () => {
      render(<Migrate />);

      // Step 0: Source
      expect(screen.getByText("step 1 / 4")).toBeInTheDocument();
      expect(screen.getByText("Choose a source")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: /notion/i }));
      fireEvent.click(screen.getByRole("button", { name: "Next" }));

      // Step 1: Target
      expect(screen.getByText("step 2 / 4")).toBeInTheDocument();
      expect(screen.getByText("Choose a target")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: /huly/i }));
      fireEvent.click(screen.getByRole("button", { name: "Next" }));

      // Step 2: Package
      expect(screen.getByText("step 3 / 4")).toBeInTheDocument();
      expect(screen.getByText("Attach a package")).toBeInTheDocument();
      const fileInput = document.querySelector(
        'input[type="file"]',
      ) as HTMLInputElement;
      const file = new File(["payload"], "migration.portad", {
        type: "application/zip",
      });
      fireEvent.change(fileInput, { target: { files: [file] } });
      fireEvent.click(screen.getByRole("button", { name: "Continue" }));

      // Step 3: Run
      expect(screen.getByText("step 4 / 4")).toBeInTheDocument();
      expect(screen.getByText("Run the migration")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Run hosted migration" }),
      ).toBeDisabled();
      expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    });

    it("navigates backward through all steps", () => {
      advanceToStep(3);

      // Step 3 → Step 2
      fireEvent.click(screen.getByRole("button", { name: "Back" }));
      expect(screen.getByText("Attach a package")).toBeInTheDocument();

      // Step 2 → Step 1
      fireEvent.click(screen.getByRole("button", { name: "Back" }));
      expect(screen.getByText("Choose a target")).toBeInTheDocument();

      // Step 1 → Step 0
      fireEvent.click(screen.getByRole("button", { name: "Back" }));
      expect(screen.getByText("Choose a source")).toBeInTheDocument();

      // Cannot go before step 0
      expect(screen.getByRole("button", { name: "Back" })).toBeDisabled();
    });

    it("announces step status for screen readers and updates as wizard advances", () => {
      render(<Migrate />);

      // Step 0: Step 1 is current, rest are upcoming
      expect(screen.getByText("Step 1, current step")).toBeInTheDocument();
      expect(screen.getByText("Step 2, upcoming")).toBeInTheDocument();
      expect(screen.getByText("Step 3, upcoming")).toBeInTheDocument();
      expect(screen.getByText("Step 4, upcoming")).toBeInTheDocument();

      // Advance to Step 1
      fireEvent.click(screen.getByRole("button", { name: /notion/i }));
      fireEvent.click(screen.getByRole("button", { name: "Next" }));

      // Step 1 is completed, Step 2 is current
      expect(screen.getByText("Step 1 completed")).toBeInTheDocument();
      expect(screen.getByText("Step 2, current step")).toBeInTheDocument();
      expect(screen.getByText("Step 3, upcoming")).toBeInTheDocument();
    });

    it("displays an accessible error message and blocks advancement when an invalid file is uploaded", () => {
      advanceToStep(2);

      const fileInput = screen.getByLabelText(
        /choose a \.zip or \.portad package/i,
      );
      const invalidFile = new File(["fake content"], "malicious.exe", {
        type: "application/x-msdownload",
      });

      fireEvent.change(fileInput, { target: { files: [invalidFile] } });

      // Error message should be in the document with role="alert"
      const alert = screen.getByRole("alert");
      expect(alert).toHaveTextContent(/invalid file type/i);

      // "Continue" button must remain disabled
      const continueButton = screen.getByRole("button", { name: "Continue" });
      expect(continueButton).toBeDisabled();

      // Tree preview should NOT be rendered
      expect(
        screen.queryByText(/preview · malicious\.exe/i),
      ).not.toBeInTheDocument();
    });

    it("allows advancement and renders preview when a valid .portad package is uploaded", () => {
      advanceToStep(2);

      const fileInput = screen.getByLabelText(
        /choose a \.zip or \.portad package/i,
      );
      const validFile = new File(["valid content"], "workspace.portad", {
        type: "application/zip",
      });

      fireEvent.change(fileInput, { target: { files: [validFile] } });

      // No error alert should exist
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();

      // "Continue" button should be enabled
      const continueButton = screen.getByRole("button", { name: "Continue" });
      expect(continueButton).not.toBeDisabled();

      // Tree preview is rendered
      expect(
        screen.getByText(/preview · workspace\.portad/i),
      ).toBeInTheDocument();
    });

    it("displays a warning status when a large package (>250MB) is attached", () => {
      advanceToStep(2);

      const fileInput = screen.getByLabelText(
        /choose a \.zip or \.portad package/i,
      );
      const largeFile = new File(["large"], "giant_workspace.zip", {
        type: "application/zip",
      });
      Object.defineProperty(largeFile, "size", { value: 300 * 1024 * 1024 });

      fireEvent.change(fileInput, { target: { files: [largeFile] } });

      // Warning message should be rendered with role="status"
      const status = screen.getByRole("status");
      expect(status).toHaveTextContent(/large package detected/i);

      // Continue button should still be allowed since it's just a warning, not a blocking error
      const continueButton = screen.getByRole("button", { name: "Continue" });
      expect(continueButton).not.toBeDisabled();
    });

    it("displays an accessible requirement hint when source is unselected and clears it upon selection", () => {
      render(<Migrate />);

      // Initial state: hint is visible explaining source requirement
      expect(
        screen.getByText(
          /a source platform is required to proceed to the target step/i,
        ),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();

      // User selects Notion
      fireEvent.click(screen.getByRole("button", { name: /notion/i }));

      // Requirement hint is cleared
      expect(
        screen.queryByText(
          /a source platform is required to proceed to the target step/i,
        ),
      ).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Next" })).not.toBeDisabled();
    });

    it("displays an accessible requirement hint when target is unselected and clears it upon selection", () => {
      advanceToStep(1);

      // Initial step 1 state: hint is visible explaining target requirement
      expect(
        screen.getByText(
          /a destination platform is required to proceed to package upload/i,
        ),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();

      // User selects Huly
      fireEvent.click(screen.getByRole("button", { name: /huly/i }));

      // Requirement hint is cleared
      expect(
        screen.queryByText(
          /a destination platform is required to proceed to package upload/i,
        ),
      ).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Next" })).not.toBeDisabled();
    });

    it("clears file errors when correcting an invalid file upload with a valid one", () => {
      advanceToStep(2);

      const fileInput = screen.getByLabelText(
        /choose a \.zip or \.portad package/i,
      );
      const invalidFile = new File(["bad"], "document.pdf", {
        type: "application/pdf",
      });

      // Upload invalid file
      fireEvent.change(fileInput, { target: { files: [invalidFile] } });
      expect(screen.getByRole("alert")).toHaveTextContent(/invalid file type/i);
      expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();

      // Correct by uploading valid file
      const validFile = new File(["good"], "backup.portad", {
        type: "application/zip",
      });
      fireEvent.change(fileInput, { target: { files: [validFile] } });

      // Error message is removed and Continue is enabled
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Continue" }),
      ).not.toBeDisabled();
    });

    it("preserves previously selected source and target when navigating back from step 2", () => {
      advanceToStep(2);

      // Go back to Target step
      fireEvent.click(screen.getByRole("button", { name: "Back" }));
      expect(screen.getByText("Choose a target")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Next" })).not.toBeDisabled();

      // Go back to Source step
      fireEvent.click(screen.getByRole("button", { name: "Back" }));
      expect(screen.getByText("Choose a source")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Next" })).not.toBeDisabled();
    });

    it("associates source control group fieldset with requirement hint when unselected", () => {
      render(<Migrate />);
      const fieldset = screen.getByRole("group", {
        name: /source platform choices/i,
      });
      expect(fieldset).toHaveAttribute(
        "aria-describedby",
        "source-requirement-hint",
      );
    });

    it("associates destination control group fieldset with requirement hint when unselected", () => {
      advanceToStep(1);
      const fieldset = screen.getByRole("group", {
        name: /destination platform choices/i,
      });
      expect(fieldset).toHaveAttribute(
        "aria-describedby",
        "target-requirement-hint",
      );
    });

    it("associates empty-package requirement hint with file input via aria-describedby and displays hint", () => {
      advanceToStep(2);

      const fileInput = screen.getByLabelText(
        /choose a \.zip or \.portad package/i,
      );
      expect(fileInput).toHaveAttribute(
        "aria-describedby",
        "file-requirement-hint",
      );

      const requirementHint = screen.getByText(
        /a \.portad or \.zip package archive is required to advance/i,
      );
      expect(requirementHint).toBeInTheDocument();
      expect(requirementHint).toHaveAttribute("id", "file-requirement-hint");
      expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    });

    it("opens discard confirmation dialog and cancels without modifying state", () => {
      advanceToStep(1);

      // Discard button is visible
      const discardButton = screen.getByRole("button", { name: "Discard" });
      fireEvent.click(discardButton);

      // Alert dialog is displayed
      const dialog = screen.getByRole("alertdialog");
      expect(dialog).toBeInTheDocument();
      expect(
        screen.getByRole("heading", {
          name: /discard migration in progress\?/i,
        }),
      ).toBeInTheDocument();

      // Click "Keep editing"
      fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));

      // Dialog closes and step remains intact
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
      expect(screen.getByText("Choose a target")).toBeInTheDocument();
      expect(screen.getByText("step 2 / 4")).toBeInTheDocument();
    });

    it("confirms discard, resets wizard to step 0, and clears all inputs", () => {
      advanceToStep(2);

      // Click Discard
      const discardButton = screen.getByRole("button", { name: "Discard" });
      fireEvent.click(discardButton);

      // Click "Discard and restart"
      const confirmButton = screen.getByRole("button", {
        name: "Discard and restart",
      });
      fireEvent.click(confirmButton);

      // Reset to Step 0 with source requirement hint visible
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
      expect(screen.getByText("Choose a source")).toBeInTheDocument();
      expect(screen.getByText("step 1 / 4")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
      expect(
        screen.getByText(/migration configuration discarded and reset/i),
      ).toBeInTheDocument();
    });

    it("rejects empty 0-byte package files and keeps Continue disabled", () => {
      advanceToStep(2);

      const fileInput = screen.getByLabelText(
        /click to choose a \.zip or \.portad package/i,
      );
      const emptyFile = new File([], "empty.portad", {
        type: "application/zip",
      });

      fireEvent.change(fileInput, { target: { files: [emptyFile] } });

      expect(screen.getByRole("alert")).toHaveTextContent(
        /selected package file is empty/i,
      );
      expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
      expect(
        screen.queryByText(/preview · empty\.portad/i),
      ).not.toBeInTheDocument();
    });

    it("resets valid progression immediately when a valid file is replaced with an invalid file", () => {
      advanceToStep(2);

      const fileInput = screen.getByLabelText(
        /click to choose a \.zip or \.portad package/i,
      );
      const validFile = new File(["payload"], "good.portad", {
        type: "application/zip",
      });
      const badFile = new File(["bad"], "notes.txt", { type: "text/plain" });

      fireEvent.change(fileInput, { target: { files: [validFile] } });
      expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled();
      expect(screen.getByText(/preview · good\.portad/i)).toBeInTheDocument();

      fireEvent.change(fileInput, { target: { files: [badFile] } });
      expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
      expect(screen.getByRole("alert")).toHaveTextContent(/invalid file type/i);
    });
  });
});
