import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseMode } from "@/lib/supabase/config";

export interface TransferPortfolioInput {
  clienteIds: string[];
  supervisorDestinoId: string;
  motivo: string;
}

export interface TransferPortfolioResult {
  transferredCount: number;
  error: string | null;
}

/**
 * Transfers one or more customers (along with full historical order/payment visibility)
 * to a target supervisor via atomic PostgreSQL RPC `rpc_transfer_customer_portfolio`.
 */
export async function transferCustomerPortfolio(
  input: TransferPortfolioInput,
): Promise<TransferPortfolioResult> {
  if (input.clienteIds.length === 0) {
    return { transferredCount: 0, error: "Selecciona al menos un cliente o zona con clientes." };
  }
  if (!input.supervisorDestinoId) {
    return { transferredCount: 0, error: "Selecciona el supervisor destino." };
  }
  const cleanReason = input.motivo.trim();
  if (cleanReason.length < 3) {
    return { transferredCount: 0, error: "Indica un motivo válido (mínimo 3 caracteres)." };
  }

  if (!isSupabaseMode()) {
    return { transferredCount: input.clienteIds.length, error: null };
  }

  try {
    const supabase = createSupabaseBrowserClient();
    const { data, error } = await supabase.rpc("rpc_transfer_customer_portfolio", {
      p_cliente_ids: input.clienteIds,
      p_supervisor_destino_id: input.supervisorDestinoId,
      p_motivo: cleanReason,
    });

    if (error) {
      return {
        transferredCount: 0,
        error: "No se pudo completar el traspaso de cartera. Verifica tus permisos e intenta de nuevo.",
      };
    }

    return {
      transferredCount: typeof data === "number" ? data : input.clienteIds.length,
      error: null,
    };
  } catch {
    return {
      transferredCount: 0,
      error: "Sin conexión para registrar el traspaso de cartera.",
    };
  }
}
