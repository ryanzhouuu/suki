"use client";

import { RouteError } from "@/components/ui/route-error";

export default function RankingError({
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
      title="Rankings couldn’t be loaded"
      description="We couldn’t prepare your ranking right now. Try again, or return to your library."
      links={[
        { href: "/library", label: "Go to library" },
        { href: "/home", label: "Go home" },
      ]}
    />
  );
}
