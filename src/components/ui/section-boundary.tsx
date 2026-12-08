"use client";

/**
 * Error boundary for one optional section of a page. A section that throws
 * renders `fallback` (nothing by default) instead of sending the whole route
 * to its `error.tsx`. The error is still logged where it was thrown.
 */

import { catchError } from "next/error";
import type { ReactNode } from "react";

function SectionFallback({ fallback = null }: { fallback?: ReactNode }) {
  return fallback;
}

export const SectionBoundary = catchError(SectionFallback);
