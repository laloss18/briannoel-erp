"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LoadingScreen } from "@/components/ui/spinner";
import { useSession } from "@/lib/session/session-provider";
import type { Role } from "@/types";

export function RoleGuard({ roles, children }: { roles: readonly Role[]; children: ReactNode }) {
  const { user, ready } = useSession();
  const router = useRouter();
  const permitido = user !== null && roles.includes(user.role);

  useEffect(() => {
    if (ready && user && !permitido) {
      router.replace("/");
    }
  }, [ready, user, permitido, router]);

  if (!permitido) {
    return <LoadingScreen label="Verificando permisos…" />;
  }

  return <>{children}</>;
}
