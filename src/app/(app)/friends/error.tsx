"use client";

import { RouteError } from "@/components/ui/route-error";

export default function FriendsError({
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
      title="Friends couldn’t be loaded"
      description="We couldn’t load your social activity right now. Try again, or return home."
      links={[{ href: "/home", label: "Go home" }]}
    />
  );
}
