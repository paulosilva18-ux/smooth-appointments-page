import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const loginInput = z.object({
  slug: z.string().min(1).max(20),
  senha: z.string().min(1).max(200),
});

const slugInput = z.object({
  slug: z.string().min(1).max(20),
});

const acaoInput = slugInput.extend({
  id: z.string().uuid(),
});

const remarcarInput = acaoInput.extend({
  data: z.string().min(1).max(10),
  hora: z.string().min(1).max(10),
});

const servicoBarbeiroInput = slugInput.extend({
  id: z.string().uuid().nullable().optional(),
  nome: z.string().trim().min(1).max(120),
  categoria: z.string().trim().min(1).max(80),
  duracao_min: z.number().int().min(5).max(600),
  preco: z.number().min(0).max(100000),
  descricao: z.string().max(300).nullable().optional(),
  ativo: z.boolean(),
  ordem: z.number().int().min(0).max(999),
});

export const entrarPainel = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => loginInput.parse(data))
  .handler(async ({ data }) => {
    const { SLUG_SENHA, senhaConfere, sessaoPainel } = await import("@/lib/painel.server");
    const envName = SLUG_SENHA[data.slug];
    if (!envName || (data.slug !== "fabricio" && data.slug !== "victor")) return { ok: false as const };
    const esperada = process.env[envName];
    if (!esperada || !senhaConfere(data.senha, esperada)) return { ok: false as const };
    const sess = await sessaoPainel();
    await sess.update({ barbeiro: data.slug, adminAccess: 0 });
    return { ok: true as const };
  });

export const sairPainel = createServerFn({ method: "POST" }).handler(async () => {
  const { sessaoPainel } = await import("@/lib/painel.server");
  const sess = await sessaoPainel();
  await sess.clear();
  return { ok: true as const };
});

export const statusPainel = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => slugInput.parse(data))
  .handler(async ({ data }) => {
    const { sessaoPainel } = await import("@/lib/painel.server");
    const sess = await sessaoPainel();
    return { autenticado: sess.data.barbeiro === data.slug };
  });

export const agendaDoBarbeiro = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => slugInput.parse(data))
  .handler(async ({ data }) => {
    const { exigirBarbeiro } = await import("@/lib/painel.server");
    const nome = await exigirBarbeiro(data.slug);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("agendamentos")
      .select("id, nome, telefone, servico, barbeiro, data, hora, created_at")
      .eq("barbeiro", nome)
      .order("data", { ascending: true })
      .order("hora", { ascending: true });
    if (error) throw new Error(error.message);
    const { data: bloqueios, error: erroBloqueios } = await supabaseAdmin
      .from("bloqueios")
      .select("id, data, hora, motivo")
      .eq("barbeiro", nome)
      .order("data", { ascending: true })
      .limit(1000);
    if (erroBloqueios) throw new Error(erroBloqueios.message);
    return { nome, agendamentos: rows ?? [], bloqueios: bloqueios ?? [] };
  });

export const cancelarComoBarbeiro = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => acaoInput.parse(data))
  .handler(async ({ data }) => {
    const { exigirBarbeiro } = await import("@/lib/painel.server");
    const nome = await exigirBarbeiro(data.slug);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("agendamentos")
      .delete()
      .eq("id", data.id)
      .eq("barbeiro", nome);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const remarcarComoBarbeiro = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => remarcarInput.parse(data))
  .handler(async ({ data }) => {
    const { exigirBarbeiro } = await import("@/lib/painel.server");
    const nome = await exigirBarbeiro(data.slug);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: atual } = await supabaseAdmin.from("agendamentos")
      .select("servico").eq("id", data.id).eq("barbeiro", nome).maybeSingle();
    if (!atual) return { ok: false as const, motivo: "inexistente" as const };
    const { conflitoNaAgenda } = await import("./agenda-horarios.server");
    if (await conflitoNaAgenda(nome, data.data, data.hora, atual.servico, data.id))
      return { ok: false as const, motivo: "ocupado" as const };
    const { data: row, error } = await supabaseAdmin
      .from("agendamentos")
      .update({ data: data.data, hora: data.hora })
      .eq("id", data.id)
      .eq("barbeiro", nome)
      .select("id, nome, telefone, servico, barbeiro, data, hora, created_at")
      .maybeSingle();
    if (error) {
      if (error.code === "23505") return { ok: false as const, motivo: "ocupado" as const };
      throw new Error(error.message);
    }
    if (!row) return { ok: false as const, motivo: "inexistente" as const };
    return { ok: true as const, agendamento: row };
  });

export const listarServicosBarbeiro = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => slugInput.parse(data))
  .handler(async ({ data }) => {
    const { exigirBarbeiro } = await import("@/lib/painel.server");
    await exigirBarbeiro(data.slug);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: servicos, error } = await supabaseAdmin
      .from("servicos")
      .select("id, nome, categoria, duracao_min, preco, descricao, ativo, ordem")
      .order("ordem", { ascending: true });
    if (error) throw new Error(error.message);
    return { servicos: servicos ?? [] };
  });

export const salvarServicoBarbeiro = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => servicoBarbeiroInput.parse(data))
  .handler(async ({ data }) => {
    const { exigirBarbeiro } = await import("@/lib/painel.server");
    await exigirBarbeiro(data.slug);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const payload = {
      nome: data.nome,
      categoria: data.categoria,
      duracao_min: data.duracao_min,
      preco: data.preco,
      descricao: data.descricao ?? null,
      ativo: data.ativo,
      ordem: data.ordem,
    };
    const { error } = data.id
      ? await supabaseAdmin.from("servicos").update(payload).eq("id", data.id)
      : await supabaseAdmin.from("servicos").insert(payload);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const removerServicoBarbeiro = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => acaoInput.parse(data))
  .handler(async ({ data }) => {
    const { exigirBarbeiro } = await import("@/lib/painel.server");
    await exigirBarbeiro(data.slug);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("servicos").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
