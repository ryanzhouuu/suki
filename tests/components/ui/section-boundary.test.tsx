import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import { cleanup, render, screen } from "@testing-library/react";

import { SectionBoundary } from "@/components/ui/section-boundary";

function Broken(): never {
  throw new Error("Weekly digest snapshot was not persisted");
}

describe("SectionBoundary", () => {
  afterEach(cleanup);

  it("renders its children when nothing throws", () => {
    render(
      <SectionBoundary>
        <p>Recommendations</p>
      </SectionBoundary>,
    );
    screen.getByText("Recommendations");
  });

  it("keeps sibling content when a section throws", () => {
    const originalError = console.error;
    console.error = () => {};
    try {
      render(
        <div>
          <p>In progress</p>
          <SectionBoundary>
            <Broken />
          </SectionBoundary>
        </div>,
      );
    } finally {
      console.error = originalError;
    }
    screen.getByText("In progress");
    assert.equal(screen.queryByText(/not persisted/), null);
  });

  it("renders the given fallback when a section throws", () => {
    const originalError = console.error;
    console.error = () => {};
    try {
      render(
        <SectionBoundary fallback={<p>Hero placeholder</p>}>
          <Broken />
        </SectionBoundary>,
      );
    } finally {
      console.error = originalError;
    }
    screen.getByText("Hero placeholder");
  });
});
