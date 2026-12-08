"use client";

import { RouteError } from "@/components/ui/route-error";

export default function LibraryError({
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
      title="Your library couldn’t be loaded"
      description="Your library data is still safe. Try loading it again, or import a list while you wait."
      links={[
        { href: "/home", label: "Go home" },
        { href: "/import", label: "Import a list" },
      ]}
    />
  );
}
