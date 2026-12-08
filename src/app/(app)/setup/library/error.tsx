"use client";

import { RouteError } from "@/components/ui/route-error";

export default function LibrarySetupError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <RouteError
      error={error}
      retry={retry}
      title="Library setup couldn’t be loaded"
      description="We couldn’t check your setup progress. Try again, or return home."
      links={[{ href: "/home", label: "Go home" }]}
    />
  );
}
