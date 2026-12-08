"use client";

import { RouteError } from "@/components/ui/route-error";

export default function RecommendationsError({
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
      title="Recommendations are temporarily unavailable"
      description="We couldn’t load your recommendations. Try again, or browse your library for now."
      links={[
        { href: "/library", label: "Go to library" },
        { href: "/home", label: "Go home" },
      ]}
    />
  );
}
