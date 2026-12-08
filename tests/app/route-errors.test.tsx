import assert from "node:assert/strict";
import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { afterEach, describe, it } from "node:test";

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentType } from "react";

const APP_DIR = join(process.cwd(), "src/app");

function findErrorFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return findErrorFiles(path);
    return entry === "error.tsx" ? [path] : [];
  });
}

/** The props Next's error boundary passes to an error.tsx component. */
type NextErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
  retry: () => void;
};

describe("route error pages", () => {
  afterEach(cleanup);

  const files = findErrorFiles(APP_DIR);

  it("finds the route error pages", () => {
    assert.ok(files.length > 0);
  });

  for (const file of files) {
    it(`${relative(APP_DIR, file)} retries when Try again is clicked`, async () => {
      const { default: ErrorPage } = (await import(file)) as {
        default: ComponentType<NextErrorProps>;
      };
      let retries = 0;
      render(
        <ErrorPage
          error={new Error("boom")}
          reset={() => {}}
          retry={() => {
            retries += 1;
          }}
        />,
      );

      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
      assert.equal(retries, 1);
    });
  }
});
