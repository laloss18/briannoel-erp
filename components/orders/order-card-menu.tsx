"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { Eye } from "lucide-react";
import { CardMenu, type CardAction } from "@/components/ui/action-menu";
import { buildOrderMenuItems } from "@/components/orders/build-order-menu";
import { formatShortId } from "@/lib/domain/orders";
import { useCurrencyRef } from "@/lib/hooks/use-currency-ref";
import type { useOrderActions } from "@/lib/hooks/use-order-actions";
import type { Order, Profile } from "@/types";

export interface OrderCardMenuProps {
  order: Order;
  menuItems?: CardAction[];
  user?: Profile | null;
  orderActions?: ReturnType<typeof useOrderActions>;
  className?: string;
  ariaLabel?: string;
}

/**
 * Reusable contextual menu component for orders.
 * Encapsulates action rendering, role-based item generation and fallback detail navigation.
 * Can be used inside OrderCard or anywhere order items are rendered.
 */
export function OrderCardMenu({
  order,
  menuItems,
  user,
  orderActions,
  className,
  ariaLabel,
}: OrderCardMenuProps) {
  const router = useRouter();
  const { formatearRef } = useCurrencyRef();

  const effectiveItems = useMemo(() => {
    if (menuItems && menuItems.length > 0) {
      return menuItems;
    }

    if (user) {
      const generated = buildOrderMenuItems({
        order,
        user,
        orderActions,
        router,
        formatRef: formatearRef,
      });
      if (generated.length > 0) return generated;
    }

    return [
      {
        key: "ver_detalle",
        label: "Ver detalles",
        icon: Eye,
        ariaLabel: `Ver detalles del pedido ${formatShortId(order.id)}`,
        onSelect: () => router.push(`/pedidos/${order.id}`),
      },
    ];
  }, [menuItems, user, order, orderActions, router, formatearRef]);

  if (!effectiveItems || effectiveItems.length === 0) return null;

  return (
    <CardMenu
      items={effectiveItems}
      className={className}
      ariaLabel={ariaLabel || `Acciones para el pedido ${formatShortId(order.id)}`}
    />
  );
}

export default OrderCardMenu;
