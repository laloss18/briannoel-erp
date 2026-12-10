import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { MockDataProvider } from "@/lib/data/mock-provider";
import { dataCache } from "@/lib/data/cache";

const mockRequireAdminCaller = vi.fn();

vi.mock("@/lib/supabase/require-admin", () => ({
  requireAdminCaller: () => mockRequireAdminCaller(),
}));

import { DELETE, PATCH, POST } from "@/app/api/admin/users/[id]/route";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";
const CALLER_UUID = "22222222-2222-4222-8222-222222222222";

function makeRequest(method: string, body?: unknown): NextRequest {
  return new NextRequest(`http://localhost:3000/api/admin/users/${VALID_UUID}`, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("MockDataProvider self-registration & review workflow", () => {
  beforeEach(() => {
    dataCache.clear();
  });

  it("registers a pending profile, prevents duplicate email, and excludes it from role selectors", async () => {
    const provider = new MockDataProvider();
    const created = await provider.registerPendingProfile({
      name: "  Pedro Solicitante  ",
      email: "Pedro.Nuevo@Briannoel.com",
      phone: "0414-5551234",
    });

    expect(created.name).toBe("Pedro Solicitante");
    expect(created.email).toBe("pedro.nuevo@briannoel.com");
    expect(created.role).toBe("promotor");
    expect(created.activo).toBe(false);
    expect(created.estado_registro).toBe("pendiente");

    // Duplicate email (case-insensitive) rejected
    await expect(
      provider.registerPendingProfile({
        name: "Otro Nombre",
        email: "PEDRO.NUEVO@briannoel.com",
        phone: "0414-0000000",
      }),
    ).rejects.toThrow(/Ya existe/);

    // Operational role filter excludes pending profiles
    const promotores = await provider.listProfiles("promotor");
    expect(promotores.some((p) => p.id === created.id)).toBe(false);

    // Full directory still includes pending profiles for admin review
    const all = await provider.listProfiles();
    expect(all.some((p) => p.id === created.id)).toBe(true);
  });

  it("approves, rejects with reason, and deletes only rejected registrations", async () => {
    const provider = new MockDataProvider();

    const p1 = await provider.registerPendingProfile({
      name: "Luisa Aprobada",
      email: "luisa.aprobada@briannoel.com",
      phone: "0412-1112233",
    });
    const approved = await provider.reviewRegistration(p1.id, {
      action: "approve",
      role: "cobrador",
      reviewerId: CALLER_UUID,
    });
    expect(approved?.estado_registro).toBe("aprobado");
    expect(approved?.activo).toBe(true);
    expect(approved?.role).toBe("cobrador");
    expect(approved?.revisado_por).toBe(CALLER_UUID);

    // Now visible in cobrador operational selector
    const cobradores = await provider.listProfiles("cobrador");
    expect(cobradores.some((p) => p.id === p1.id)).toBe(true);

    // Approved user cannot be rejected or deleted
    await expect(
      provider.reviewRegistration(p1.id, { action: "reject", reason: "No aplica" }),
    ).rejects.toThrow();
    await expect(
      provider.reviewRegistration(p1.id, { action: "delete" }),
    ).rejects.toThrow();

    // Reject & delete flow
    const p2 = await provider.registerPendingProfile({
      name: "Carlos Rechazado",
      email: "carlos.rechazado@briannoel.com",
      phone: "0416-9998877",
    });
    await expect(
      provider.reviewRegistration(p2.id, { action: "delete" }),
    ).rejects.toThrow();

    const rejected = await provider.reviewRegistration(p2.id, {
      action: "reject",
      reason: "No pertenece al equipo",
      reviewerId: CALLER_UUID,
    });
    expect(rejected?.estado_registro).toBe("rechazado");
    expect(rejected?.activo).toBe(false);
    expect(rejected?.motivo_rechazo).toBe("No pertenece al equipo");

    const deleted = await provider.reviewRegistration(p2.id, { action: "delete" });
    expect(deleted).toBeNull();
    const afterDelete = await provider.listProfiles();
    expect(afterDelete.some((p) => p.id === p2.id)).toBe(false);
  });
});

describe("API /api/admin/users/[id] registration approval, rejection & deletion", () => {
  beforeEach(() => {
    mockRequireAdminCaller.mockReset();
  });

  function buildMockAdmin(targetProfile: Record<string, unknown>, deletedRows: unknown[] = []) {
    const updateUserById = vi.fn().mockResolvedValue({ error: null });
    const deleteUser = vi.fn().mockResolvedValue({ error: null });

    const from = vi.fn().mockImplementation(() => ({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: targetProfile, error: null }),
        }),
      }),
      update: vi.fn().mockImplementation((payload: Record<string, unknown>) => ({
        eq: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: { ...targetProfile, ...payload },
              error: null,
            }),
          }),
        }),
      })),
      delete: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            select: vi.fn().mockResolvedValue({ data: deletedRows, error: null }),
          }),
        }),
      }),
    }));

    return {
      from,
      auth: { admin: { updateUserById, deleteUser } },
    };
  }

  it("approves a pending user with role and enables email_confirm + unban", async () => {
    const admin = buildMockAdmin({
      id: VALID_UUID,
      role: "promotor",
      activo: false,
      estado_registro: "pendiente",
    });
    mockRequireAdminCaller.mockResolvedValue({
      admin,
      caller: { id: CALLER_UUID, role: "owner", activo: true, estado_registro: "aprobado" },
    });

    const res = await PATCH(
      makeRequest("PATCH", { estado_registro: "aprobado", role: "supervisor" }),
      { params: Promise.resolve({ id: VALID_UUID }) },
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as { profile: Record<string, unknown> };
    expect(json.profile.estado_registro).toBe("aprobado");
    expect(json.profile.activo).toBe(true);
    expect(json.profile.role).toBe("supervisor");
    expect(json.profile.revisado_por).toBe(CALLER_UUID);
    expect(admin.auth.admin.updateUserById).toHaveBeenCalledWith(VALID_UUID, {
      ban_duration: "none",
      email_confirm: true,
    });
  });

  it("rejects a pending user with mandatory reason and bans in Auth", async () => {
    const admin = buildMockAdmin({
      id: VALID_UUID,
      role: "promotor",
      activo: false,
      estado_registro: "pendiente",
    });
    mockRequireAdminCaller.mockResolvedValue({
      admin,
      caller: { id: CALLER_UUID, role: "admin", activo: true, estado_registro: "aprobado" },
    });

    const badRes = await PATCH(
      makeRequest("PATCH", { estado_registro: "rechazado", motivo_rechazo: "no" }),
      { params: Promise.resolve({ id: VALID_UUID }) },
    );
    expect(badRes.status).toBe(400);

    const okRes = await PATCH(
      makeRequest("PATCH", {
        estado_registro: "rechazado",
        motivo_rechazo: "No reconocido en nómina",
      }),
      { params: Promise.resolve({ id: VALID_UUID }) },
    );
    expect(okRes.status).toBe(200);
    expect(admin.auth.admin.updateUserById).toHaveBeenCalledWith(VALID_UUID, {
      ban_duration: "876000h",
    });
  });

  it("blocks rejecting an already approved user (409) and blocks password reset on pending user (409)", async () => {
    const approvedAdmin = buildMockAdmin({
      id: VALID_UUID,
      role: "promotor",
      activo: true,
      estado_registro: "aprobado",
    });
    mockRequireAdminCaller.mockResolvedValue({
      admin: approvedAdmin,
      caller: { id: CALLER_UUID, role: "owner", activo: true, estado_registro: "aprobado" },
    });

    const rejectApproved = await PATCH(
      makeRequest("PATCH", {
        estado_registro: "rechazado",
        motivo_rechazo: "Intento inválido",
      }),
      { params: Promise.resolve({ id: VALID_UUID }) },
    );
    expect(rejectApproved.status).toBe(409);

    const pendingAdmin = buildMockAdmin({
      id: VALID_UUID,
      role: "promotor",
      activo: false,
      estado_registro: "pendiente",
    });
    mockRequireAdminCaller.mockResolvedValue({
      admin: pendingAdmin,
      caller: { id: CALLER_UUID, role: "owner", activo: true, estado_registro: "aprobado" },
    });

    const resetPending = await POST(
      makeRequest("POST", { action: "reset_password" }),
      { params: Promise.resolve({ id: VALID_UUID }) },
    );
    expect(resetPending.status).toBe(409);
  });

  it("atomically deletes only rejected requests via DELETE", async () => {
    const nonRejectedAdmin = buildMockAdmin(
      { id: VALID_UUID, role: "promotor", activo: false, estado_registro: "pendiente" },
      [],
    );
    mockRequireAdminCaller.mockResolvedValue({
      admin: nonRejectedAdmin,
      caller: { id: CALLER_UUID, role: "owner", activo: true, estado_registro: "aprobado" },
    });

    const conflictRes = await DELETE(makeRequest("DELETE"), {
      params: Promise.resolve({ id: VALID_UUID }),
    });
    expect(conflictRes.status).toBe(409);
    expect(nonRejectedAdmin.auth.admin.deleteUser).not.toHaveBeenCalled();

    const rejectedAdmin = buildMockAdmin(
      { id: VALID_UUID, role: "promotor", activo: false, estado_registro: "rechazado" },
      [{ id: VALID_UUID }],
    );
    mockRequireAdminCaller.mockResolvedValue({
      admin: rejectedAdmin,
      caller: { id: CALLER_UUID, role: "owner", activo: true, estado_registro: "aprobado" },
    });

    const okRes = await DELETE(makeRequest("DELETE"), {
      params: Promise.resolve({ id: VALID_UUID }),
    });
    expect(okRes.status).toBe(200);
    expect(rejectedAdmin.auth.admin.deleteUser).toHaveBeenCalledWith(VALID_UUID);
  });
});
