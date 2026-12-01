import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ useSession: vi.fn() }));
vi.mock("@tanstack/react-start/server", () => ({ useSession: mocks.useSession }));
import { exigirAdmin, exigirEscopo, loginAdministrativoPermitido, podeAdministrar } from "./painel.server";

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("SESSION_SECRET", "test-only-session-password-with-enough-length");
});

describe("admin exclusivo do proprietário", () => {
  it("Victor não pode iniciar um login administrativo", () => {
    expect(loginAdministrativoPermitido("victor")).toBe(false);
  });
  it("Fabrício pode usar seu usuário ou o alias admin", () => {
    expect(loginAdministrativoPermitido("fabricio")).toBe(true);
    expect(loginAdministrativoPermitido("admin")).toBe(true);
  });
  it("somente a sessão verificada de Fabrício recebe administração", () => {
    expect(podeAdministrar({ barbeiro: "fabricio", adminAccess: 2 })).toBe(true);
    expect(podeAdministrar({ barbeiro: "fabricio" })).toBe(false);
    expect(podeAdministrar({ barbeiro: "victor", adminAccess: 2 })).toBe(false);
    expect(podeAdministrar({ barbeiro: "admin" })).toBe(false);
  });
  it("Victor não pode consultar a agenda de Fabrício", async () => {
    mocks.useSession.mockResolvedValue({ data: { barbeiro: "victor" } });
    await expect(exigirEscopo("Fabrício")).rejects.toThrow("NAO_AUTORIZADO");
  });
  it("Victor pode bloquear apenas a própria agenda", async () => {
    mocks.useSession.mockResolvedValue({ data: { barbeiro: "victor" } });
    await expect(exigirEscopo("Victor Paz")).resolves.toMatchObject({ barbeiro: "Victor Paz", perfil: { admin: false } });
  });
  it("Fabrício no painel pessoal não pode bloquear a agenda de Victor", async () => {
    mocks.useSession.mockResolvedValue({ data: { barbeiro: "fabricio", adminAccess: 0 } });
    await expect(exigirEscopo("Victor Paz")).rejects.toThrow("NAO_AUTORIZADO");
    await expect(exigirEscopo("Fabrício")).resolves.toMatchObject({ barbeiro: "Fabrício" });
  });
  it("Victor não pode realizar operações de administração", async () => {
    mocks.useSession.mockResolvedValue({ data: { barbeiro: "victor", adminAccess: 2 } });
    await expect(exigirAdmin()).rejects.toThrow("NAO_AUTORIZADO");
  });
  it("sessões admin anteriores não mantêm acesso total", async () => {
    mocks.useSession.mockResolvedValue({ data: { barbeiro: "admin" } });
    await expect(exigirAdmin()).rejects.toThrow("NAO_AUTORIZADO");
  });
  it("Fabrício autorizado pode monitorar ambos", async () => {
    mocks.useSession.mockResolvedValue({ data: { barbeiro: "fabricio", adminAccess: 2 } });
    await expect(exigirEscopo(null)).resolves.toMatchObject({ barbeiro: null, perfil: { admin: true } });
    await expect(exigirEscopo("Victor Paz")).resolves.toMatchObject({ barbeiro: "Victor Paz" });
  });
});