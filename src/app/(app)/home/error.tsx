"use client";

import { RouteError } from "@/components/ui/route-error";

export default function HomeError({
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
      title="Home is temporarily unavailable"
      description="We couldn’t load your home page. Try again, or open your library instead."
      links={[{ href: "/library", label: "Go to library" }]}
    />
  );
}
