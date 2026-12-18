import "fake-indexeddb/auto";
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { Modal } from "@/components/ui/modal";
import {
  clearAllOfflineData,
  getOfflineDB,
  listHistorical,
  pruneExpiredHistorical,
  putHistoricalBatch,
} from "@/lib/data/offline/db";
import { ENTITY_TABLE_MAP } from "@/lib/sync/mappers";
import { SYNC_SELECT_COLUMNS, getSelectColumns } from "@/lib/sync/select-columns";
import type { MutationEntity } from "@/lib/data/offline/types";

describe("Phase 2A Explicit Column Projections", () => {
  it("defines explicit column projections without '*' for every synced entity", () => {
    const entities = Object.keys(ENTITY_TABLE_MAP) as MutationEntity[];
    expect(entities.length).toBeGreaterThan(20);

    for (const entity of entities) {
      const projection = getSelectColumns(entity);
      expect(projection).toBe(SYNC_SELECT_COLUMNS[entity]);
      expect(projection).not.toContain("*");
      expect(projection.split(",").length).toBeGreaterThanOrEqual(3);
      expect(projection.split(",")).toContain("id");
    }
  });
});

describe("Phase 2A Layered Offline Store (historial_consultado)", () => {
  beforeEach(async () => {
    await clearAllOfflineData();
  });

  it("stores historical records separately, prunes expired entries, and clears on full wipe", async () => {
    await putHistoricalBatch("pedido", [
      { id: "hist-1", data: { id: "hist-1", total: 50 }, version: 1 },
      { id: "hist-2", data: { id: "hist-2", total: 80 }, version: 1 },
    ]);

    const rows = await listHistorical<{ id: string; total: number }>("pedido");
    expect(rows).toHaveLength(2);

    // Backdate hist-1 beyond 30 days directly in IndexedDB
    const db = await getOfflineDB();
    const record = await db.get("historial_consultado", "pedido:hist-1");
    expect(record).toBeDefined();
    if (record) {
      record.cached_at = new Date(Date.now() - 35 * 86_400_000).toISOString();
      await db.put("historial_consultado", record);
    }

    const prunedCount = await pruneExpiredHistorical(30);
    expect(prunedCount).toBe(1);

    const remaining = await listHistorical<{ id: string }>("pedido");
    expect(remaining.map((r) => r.id)).toEqual(["hist-2"]);

    await clearAllOfflineData();
    const afterWipe = await listHistorical("pedido");
    expect(afterWipe).toHaveLength(0);
  });
});

function ModalHarness() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir modal
      </button>
      <Modal open={open} title="Confirmación" onClose={() => setOpen(false)}>
        <input aria-label="Campo prueba" />
        <button type="button" onClick={() => setOpen(false)}>
          Aceptar
        </button>
      </Modal>
    </div>
  );
}

describe("Phase 2A Modal Focus Trap & Focus Restoration", () => {
  it("moves focus inside dialog on open, traps Tab/Shift+Tab, and restores trigger focus on close", () => {
    render(<ModalHarness />);

    const trigger = screen.getByRole("button", { name: "Abrir modal" });
    trigger.focus();
    expect(document.activeElement).toBe(trigger);

    fireEvent.click(trigger);

    const closeBtn = screen.getByRole("button", { name: "Cerrar" });
    const input = screen.getByLabelText("Campo prueba");
    const acceptBtn = screen.getByRole("button", { name: "Aceptar" });

    // Initial focus enters the dialog
    expect(document.activeElement).toBe(closeBtn);

    // Shift+Tab from first element wraps to last focusable element inside modal
    fireEvent.keyDown(window, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(acceptBtn);

    // Tab from last element wraps back to first focusable element inside modal
    fireEvent.keyDown(window, { key: "Tab" });
    expect(document.activeElement).toBe(closeBtn);

    // Focus stays managed inside modal and restores trigger on Escape
    input.focus();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});
