"use client";

import { RouteError } from "@/components/ui/route-error";

export default function PublicProfileError({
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
      title="This profile couldn’t be loaded"
      description="The profile is temporarily unavailable. Try again, or return to Suki."
      links={[{ href: "/", label: "Back to Suki" }]}
    />
  );
}
