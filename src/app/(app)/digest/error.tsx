"use client";

import { RouteError } from "@/components/ui/route-error";

export default function DigestError({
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
      title="Your weekly recap is temporarily unavailable"
      description="We couldn’t load the stable recap. Try again, or return home."
      links={[{ href: "/home", label: "Go home" }]}
    />
  );
}
