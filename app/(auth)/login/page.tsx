"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Info } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { getDataProvider } from "@/lib/data";
import { ROLE_LABELS } from "@/lib/utils/labels";
import { useSession } from "@/lib/session/session-provider";
import type { Profile } from "@/types";

export default function LoginPage() {
  const { user, ready, signIn } = useSession();
  const router = useRouter();
  const [profiles, setProfiles] = useState<Profile[] | null>(null);

  useEffect(() => {
    if (ready && user) {
      router.replace("/");
    }
  }, [ready, user, router]);

  useEffect(() => {
    let active = true;
    getDataProvider()
      .listProfiles()
      .then((list) => {
        if (active) setProfiles(list);
      });
    return () => {
      active = false;
    };
  }, []);

  function handleSelectProfile(profile: Profile) {
    signIn(profile);
    router.replace("/");
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-5 py-10">
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-xl font-bold text-primary-foreground">
          BN
        </span>
        <h1 className="text-2xl font-bold text-foreground">Briannoel ERP</h1>
        <p className="text-sm text-muted">Venta de campo en ruta — crédito y contado</p>
      </div>

      <div className="flex items-start gap-2 rounded-2xl bg-info-soft p-3.5 text-sm text-info">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <p>
          Modo demostración: elige un usuario para entrar. La autenticación real (Supabase) se
          conectará más adelante.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-muted">Usuarios de prueba</p>
        {profiles ? (
          <ul className="flex flex-col gap-2">
            {profiles.map((profile) => (
              <li key={profile.id}>
                <Card>
                  <button
                    type="button"
                    onClick={() => handleSelectProfile(profile)}
                    className="flex w-full min-h-16 items-center gap-3 p-3 text-left transition-colors hover:bg-surface-muted"
                  >
                    <Avatar nombre={profile.name} />
                    <div className="flex flex-col">
                      <span className="text-base font-semibold text-foreground">{profile.name}</span>
                      <span className="text-sm text-muted">{ROLE_LABELS[profile.role]}</span>
                    </div>
                  </button>
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex justify-center py-10">
            <Spinner className="h-7 w-7" />
          </div>
        )}
      </div>
    </div>
  );
}
