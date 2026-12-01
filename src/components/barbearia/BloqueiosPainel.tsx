import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Ban, Unlock } from "lucide-react";
import { criarBloqueio, removerBloqueio } from "@/lib/admin.functions";
import { configuracaoDoBarbeiro, gradeDosTurnos } from "@/lib/horarios";
import { useHorarios } from "@/lib/useHorarios";
import { useHojeIso } from "@/lib/statusDia";
import { formatarData } from "@/lib/painel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

type Bloqueio = { id: string; data: string; hora: string | null; motivo: string | null };

export function BloqueiosPainel({ nome, bloqueios, atualizar }: {
  nome: string;
  bloqueios: Bloqueio[];
  atualizar: () => void;
}) {
  const hoje = useHojeIso();
  const [dia, setDia] = useState(hoje);
  const [aberto, setAberto] = useState(false);
  const [inteiro, setInteiro] = useState(false);
  const [horas, setHoras] = useState<string[]>([]);
  const [motivo, setMotivo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const doBloquear = useServerFn(criarBloqueio);
  const doLiberar = useServerFn(removerBloqueio);
  const horarios = useHorarios();
  const config = configuracaoDoBarbeiro(nome, dia, horarios.data);
  const grade = [...new Set([...gradeDosTurnos(config.turnos), ...config.extras])].sort();
  const doDia = bloqueios.filter((b) => b.data === dia);

  async function salvar() {
    setOcupado(true);
    setMensagem("");
    try {
      const res = await doBloquear({ data: { barbeiro: nome, data: dia, horas, diaInteiro: inteiro, motivo } });
      if (!res.ok) { setMensagem("Selecione ao menos um horário."); return; }
      atualizar();
      setAberto(false);
      setMensagem("Bloqueio salvo. Agendamentos existentes foram mantidos.");
    } catch {
      setMensagem("Não foi possível salvar o bloqueio. Tente novamente.");
    } finally { setOcupado(false); }
  }

  async function liberar(id: string) {
    setOcupado(true);
    try {
      await doLiberar({ data: { id } });
      atualizar();
      setMensagem("Horário liberado.");
    } catch { setMensagem("Não foi possível liberar o horário. Tente novamente."); }
    finally { setOcupado(false); }
  }

  return (
    <section aria-label="Meus bloqueios" className="space-y-4 border-b border-border pb-6 text-foreground">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><Ban className="size-5 text-destructive" /> Meus bloqueios</h2>
          <label htmlFor="dia-bloqueios" className="block text-sm text-muted-foreground">Data dos bloqueios</label>
          <Input id="dia-bloqueios" type="date" className="w-auto max-w-full" value={dia} onChange={(e) => { setDia(e.target.value); setHoras([]); }} />
        </div>
        <Button onClick={() => { setHoras([]); setInteiro(false); setMotivo(""); setMensagem(""); setAberto(true); }}><Ban /> Bloqueio de emergência</Button>
      </div>
      {mensagem && !aberto && <p role="status" className="text-sm text-muted-foreground">{mensagem}</p>}
      {doDia.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum bloqueio em {formatarData(dia)}.</p> : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {doDia.map((b) => <li key={b.id} className="flex min-w-0 items-center justify-between gap-3 rounded-md border border-border p-3">
            <span className="min-w-0 break-words text-sm">{b.hora ?? "Dia inteiro"}{b.motivo && <span className="text-muted-foreground"> · {b.motivo}</span>}</span>
            <Button variant="outline" size="sm" disabled={ocupado} onClick={() => liberar(b.id)}><Unlock /> Liberar</Button>
          </li>)}
        </ul>
      )}
      <Dialog open={aberto} onOpenChange={(v) => { if (!ocupado) setAberto(v); }}>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-lg">
          <DialogTitle>Bloqueio de emergência</DialogTitle>
          <DialogDescription>{nome} · {formatarData(dia)}</DialogDescription>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={inteiro} onChange={(e) => setInteiro(e.target.checked)} /> Bloquear o dia inteiro</label>
          {!inteiro && <>
            <div className="flex flex-wrap gap-2">
              {config.turnos.map((turno, index) => {
                const faixa = gradeDosTurnos([turno]);
                const selecionado = faixa.every((h) => horas.includes(h));
                return <Button key={`${turno[0]}-${turno[1]}`} variant={selecionado ? "default" : "outline"} aria-pressed={selecionado} onClick={() => setHoras((prev) => selecionado ? prev.filter((h) => !faixa.includes(h)) : [...new Set([...prev, ...faixa])])}><ClockLabel index={index} />{turno[0]}–{turno[1]}</Button>;
              })}
            </div>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {grade.map((h) => <Button key={h} variant={horas.includes(h) ? "default" : "outline"} className="px-1 tabular-nums" aria-pressed={horas.includes(h)} onClick={() => setHoras((prev) => prev.includes(h) ? prev.filter((x) => x !== h) : [...prev, h])}>{h}</Button>)}
            </div>
            {grade.length === 0 && <p className="text-sm text-muted-foreground">Sem turnos nesta data.</p>}
          </>}
          <div className="space-y-2"><label htmlFor="motivo-bloqueio" className="text-sm">Motivo (opcional)</label><Input id="motivo-bloqueio" value={motivo} maxLength={200} onChange={(e) => setMotivo(e.target.value)} /></div>
          {mensagem && <p role="alert" className="text-sm text-destructive">{mensagem}</p>}
          <div className="flex justify-end gap-2"><Button variant="outline" disabled={ocupado} onClick={() => setAberto(false)}>Fechar</Button><Button disabled={ocupado || !dia || (!inteiro && horas.length === 0)} onClick={salvar}><Ban />{ocupado ? "Salvando…" : "Bloquear"}</Button></div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function ClockLabel({ index }: { index: number }) {
  return <span>Turno {index + 1} ·</span>;
}