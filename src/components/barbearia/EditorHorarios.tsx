import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays,
  Check,
  Clock,
  Info,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Undo2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useHorarios } from "@/lib/useHorarios";
import { salvarHorarios, restaurarHorarios } from "@/lib/agenda-horarios.functions";
import {
  configuracaoDoBarbeiro,
  datasEspeciais,
  gradeDosTurnos,
  semanaDoBarbeiro,
} from "@/lib/horarios";
import { horarioEditadoSchema, type Turno } from "@/lib/agenda-config";
import { duracaoServico, horariosBloqueados } from "@/lib/duracao";
import { formatarData } from "@/lib/painel";

const dias = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
];
const campo =
  "h-12 min-w-0 w-full rounded-lg border border-input bg-background px-3 text-base text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20";
type Reserva = { data: string; hora: string; servico: string };
type Config = {
  chave: string;
  turnos: Turno[];
  ultimo_inicio: string | null;
  extras: string[];
  retirados: string[];
};

function TituloEtapa({
  numero,
  titulo,
  descricao,
}: {
  numero: number;
  titulo: string;
  descricao: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground"
      >
        {numero}
      </span>
      <div>
        <h3 className="text-xl leading-tight">{titulo}</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{descricao}</p>
      </div>
    </div>
  );
}

export function EditorHorarios({
  slug,
  nome,
  reservas,
}: {
  slug: "fabricio" | "victor";
  nome: string;
  reservas: Reserva[];
}) {
  const horarios = useHorarios();
  const [modo, setModo] = useState("data");
  const [data, setData] = useState(() =>
    new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10),
  );
  const [dia, setDia] = useState("1");
  const config =
    modo === "data"
      ? { chave: data, ...configuracaoDoBarbeiro(nome, data, horarios.data) }
      : semanaDoBarbeiro(nome, horarios.data)[Number(dia)];
  const hoje = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);

  return (
    <section aria-label={`Horários de ${nome}`} className="space-y-6 text-foreground">
      <div className="space-y-2">
        <h2 className="flex items-center gap-2 text-2xl">
          <Clock className="size-6 text-primary" /> Meus Horários · {nome}
        </h2>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Organize sua agenda sem complicação. Escolha o que quer mudar, faça os ajustes e clique em
          salvar no final.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="grid gap-5 lg:grid-cols-[1fr_0.8fr] lg:items-end">
          <div className="space-y-3">
            <div>
              <h3 className="text-lg">O que você quer organizar?</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Um dia específico muda só aquela data. A rotina da semana se repete toda semana.
              </p>
            </div>
            <Tabs value={modo} onValueChange={setModo}>
              <TabsList className="grid h-auto w-full grid-cols-2">
                <TabsTrigger value="data" className="min-h-11 gap-2 px-2">
                  <CalendarDays className="size-4" /> Um dia específico
                </TabsTrigger>
                <TabsTrigger value="semana" className="min-h-11 gap-2 px-2">
                  <RotateCcw className="size-4" /> Rotina da semana
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {modo === "data" ? (
            <label className="grid gap-2 text-sm font-medium">
              Qual data você quer alterar?
              <input
                aria-label="Data dos horários"
                type="date"
                value={data}
                onChange={(e) => setData(e.target.value)}
                className={campo}
              />
            </label>
          ) : (
            <label className="grid gap-2 text-sm font-medium">
              Qual dia da semana?
              <select
                aria-label="Dia da semana"
                value={dia}
                onChange={(e) => setDia(e.target.value)}
                className={campo}
              >
                {dias.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {modo === "data" &&
          datasEspeciais(nome, horarios.data).filter((d) => d >= hoje).length > 0 && (
            <div className="mt-5 border-t border-border pt-4">
              <p className="mb-3 text-sm text-muted-foreground">
                Atalhos para datas que já têm horários diferentes:
              </p>
              <div className="flex flex-wrap gap-2">
                {datasEspeciais(nome, horarios.data)
                  .filter((d) => d >= hoje)
                  .map((d) => (
                    <Button
                      key={d}
                      variant={d === data ? "secondary" : "outline"}
                      size="sm"
                      onClick={() => setData(d)}
                    >
                      {formatarData(d)}
                    </Button>
                  ))}
              </div>
            </div>
          )}
      </div>

      {horarios.isPending ? (
        <p className="rounded-xl border border-border bg-card p-5 text-muted-foreground">
          Carregando horários…
        </p>
      ) : horarios.isError ? (
        <p
          role="alert"
          className="rounded-xl border border-destructive bg-card p-5 text-destructive"
        >
          Não foi possível consultar os horários.{" "}
          <Button variant="link" onClick={() => horarios.refetch()}>
            Tentar novamente
          </Button>
        </p>
      ) : (
        config &&
        (modo !== "data" || /^\d{4}-\d{2}-\d{2}$/.test(data)) && (
          <Edicao
            key={`${slug}:${config.chave}`}
            slug={slug}
            config={config}
            reservas={modo === "data" ? reservas.filter((r) => r.data === data) : []}
            porData={modo === "data"}
            editado={
              horarios.data?.some((h) => h.slug === slug && h.chave === config.chave) ?? false
            }
          />
        )
      )}
    </section>
  );
}

function Edicao({
  slug,
  config,
  reservas,
  porData,
  editado,
}: {
  slug: "fabricio" | "victor";
  config: Config;
  reservas: Reserva[];
  porData: boolean;
  editado: boolean;
}) {
  const salvar = useServerFn(salvarHorarios);
  const restaurar = useServerFn(restaurarHorarios);
  const qc = useQueryClient();
  const [turnos, setTurnos] = useState<Turno[]>(config.turnos.map(([a, b]) => [a, b]));
  const [inclusivo, setInclusivo] = useState(config.ultimo_inicio !== null);
  const [extras, setExtras] = useState(config.extras);
  const [retirados, setRetirados] = useState(config.retirados);
  const [novaHora, setNovaHora] = useState("");
  const [erroHora, setErroHora] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState(false);
  const assinatura = JSON.stringify(config);

  function reporCampos(atual: Config) {
    setTurnos(atual.turnos.map(([a, b]) => [a, b]));
    setInclusivo(atual.ultimo_inicio !== null);
    setExtras(atual.extras);
    setRetirados(atual.retirados);
    setNovaHora("");
    setErroHora("");
    setMensagem("");
    setErro(false);
  }

  useEffect(() => {
    const atual = JSON.parse(assinatura) as Config;
    setTurnos(atual.turnos.map(([a, b]) => [a, b]));
    setInclusivo(atual.ultimo_inicio !== null);
    setExtras(atual.extras);
    setRetirados(atual.retirados);
    setNovaHora("");
    setErroHora("");
  }, [assinatura]);

  const grade = [
    ...new Set([
      ...gradeDosTurnos(turnos),
      ...extras,
      ...retirados,
      ...reservas.map((r) => r.hora),
    ]),
  ].sort();
  const reservados = horariosBloqueados(grade, reservas, 30);
  const payload = {
    chave: config.chave,
    turnos,
    ultimo_inicio: inclusivo ? (turnos[turnos.length - 1]?.[1] ?? null) : null,
    extras,
    retirados,
  };
  const original: Config = {
    chave: config.chave,
    turnos: config.turnos,
    ultimo_inicio: config.ultimo_inicio,
    extras: config.extras,
    retirados: config.retirados,
  };
  const alterado = JSON.stringify(payload) !== JSON.stringify(original);
  const fimUltimoTurno = turnos[turnos.length - 1]?.[1];

  function adicionarHora() {
    setErroHora("");
    if (!novaHora) {
      setErroHora("Escolha um horário antes de adicionar.");
      return;
    }
    if (reservados.includes(novaHora)) {
      setErroHora("Esse horário está reservado ou dentro do tempo de um atendimento.");
      return;
    }
    if ((grade.includes(novaHora) && !retirados.includes(novaHora)) || extras.includes(novaHora)) {
      setErroHora("Esse horário já está disponível na agenda.");
      return;
    }
    setExtras([...new Set([...extras, novaHora])].sort());
    setRetirados(retirados.filter((h) => h !== novaHora));
    setNovaHora("");
  }

  async function gravar() {
    const validado = horarioEditadoSchema.safeParse(payload);
    if (!validado.success) {
      setErro(true);
      setMensagem(validado.error.issues[0]?.message ?? "Confira os horários.");
      return;
    }
    setOcupado(true);
    setErro(false);
    setMensagem("");
    try {
      const result = await salvar({ data: { slug, horario: validado.data } });
      await qc.invalidateQueries({ queryKey: ["horarios-barbeiros"] });
      setMensagem(
        result.foraDoHorario
          ? `Horários salvos. ${result.foraDoHorario} reserva(s) existente(s) fora do novo expediente foram mantidas.`
          : "Pronto! Seus horários foram atualizados e os agendamentos existentes foram preservados.",
      );
    } catch {
      setErro(true);
      setMensagem("Não foi possível salvar os horários. Tente novamente.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="space-y-5">
      <section className="space-y-5 rounded-xl border border-border bg-card p-4 sm:p-5">
        <TituloEtapa
          numero={1}
          titulo="Defina os períodos de atendimento"
          descricao="Informe quando você começa e termina. Para pausar no almoço, deixe um intervalo entre um período e outro."
        />

        <div className="space-y-3">
          {turnos.length === 0 && (
            <div className="rounded-lg border border-dashed border-border bg-background/50 p-5 text-center">
              <p className="font-medium">Agenda fechada neste dia</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Adicione um período abaixo se quiser abrir horários para agendamento.
              </p>
            </div>
          )}
          {turnos.map(([a, b], i) => (
            <div key={i} className="rounded-xl border border-border bg-background/60 p-4">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">Período {i + 1}</p>
                  <p className="text-xs text-muted-foreground">
                    {i === 0 ? "Primeiro atendimento do dia" : "Atendimento após a pausa"}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Retirar período ${i + 1}`}
                  title={`Retirar período ${i + 1}`}
                  disabled={ocupado}
                  onClick={() => setTurnos(turnos.filter((_, n) => n !== i))}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 /> Excluir
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid min-w-0 gap-2 text-sm text-muted-foreground">
                  Começa às
                  <input
                    type="time"
                    aria-label={`Início do turno ${i + 1}`}
                    value={a}
                    className={campo}
                    onChange={(e) =>
                      setTurnos(turnos.map((t, n) => (n === i ? [e.target.value, t[1]] : t)))
                    }
                  />
                </label>
                <label className="grid min-w-0 gap-2 text-sm text-muted-foreground">
                  Termina às
                  <input
                    type="time"
                    aria-label={`Fim do turno ${i + 1}`}
                    value={b}
                    className={campo}
                    onChange={(e) =>
                      setTurnos(turnos.map((t, n) => (n === i ? [t[0], e.target.value] : t)))
                    }
                  />
                </label>
              </div>
            </div>
          ))}
        </div>

        <Button
          variant="outline"
          className="min-h-12 w-full border-dashed"
          disabled={turnos.length >= 4 || ocupado}
          onClick={() => setTurnos([...turnos, ["", ""]])}
        >
          <Plus /> Adicionar outro período
        </Button>

        {turnos.length > 0 && (
          <label className="flex cursor-pointer items-start gap-3 rounded-lg bg-muted/50 p-4">
            <Switch
              checked={inclusivo}
              onCheckedChange={setInclusivo}
              disabled={ocupado}
              aria-label="Permitir início no fim do último turno"
              className="mt-0.5"
            />
            <span>
              <span className="block text-sm font-medium">
                Permitir agendamento às {fimUltimoTurno || "—"}
              </span>
              <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
                O cliente poderá começar no horário de fechamento e o atendimento poderá terminar
                depois. Deixe desligado se o serviço precisar terminar antes do fechamento.
              </span>
            </span>
          </label>
        )}
      </section>

      <section className="space-y-5 rounded-xl border border-border bg-card p-4 sm:p-5">
        <TituloEtapa
          numero={2}
          titulo="Adicione ou retire um horário"
          descricao={
            porData
              ? "Use esta área para ajustes pontuais, sem mudar os períodos inteiros."
              : "Os horários individuais são ajustados em uma data específica."
          }
        />

        {porData ? (
          <>
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
              <p className="mb-3 text-sm font-medium">Quer abrir uma vaga extra?</p>
              <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                <label className="grid gap-2 text-sm text-muted-foreground">
                  Escolha o horário
                  <input
                    aria-label="Horário extra"
                    type="time"
                    value={novaHora}
                    onChange={(e) => {
                      setNovaHora(e.target.value);
                      setErroHora("");
                    }}
                    className={campo}
                  />
                </label>
                <Button
                  className="min-h-12"
                  disabled={!novaHora || ocupado}
                  onClick={adicionarHora}
                >
                  <Plus /> Adicionar este horário
                </Button>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                Pode ser dentro ou fora dos períodos acima. A vaga só entra na agenda depois de
                salvar.
              </p>
              {erroHora && (
                <p role="alert" className="mt-2 text-sm text-destructive">
                  {erroHora}
                </p>
              )}
            </div>

            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-sans text-base font-semibold">Horários desta data</h4>
                <Badge variant="secondary">{grade.length} horários listados</Badge>
              </div>
              {grade.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
                  Nenhum horário nesta data. Adicione um período ou uma vaga extra acima.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {grade.map((h) => {
                    const reservado = reservados.includes(h);
                    const retirado = retirados.includes(h);
                    const extra = extras.includes(h);
                    const situacao = reservado
                      ? "Reservado"
                      : retirado
                        ? "Retirado da agenda"
                        : extra
                          ? "Vaga extra"
                          : "Disponível";
                    return (
                      <div
                        key={h}
                        className={`flex min-h-20 items-center justify-between gap-3 rounded-lg border p-3 ${
                          retirado ? "border-dashed opacity-70" : "border-border bg-background/50"
                        }`}
                      >
                        <div className="min-w-0">
                          <p
                            className={`text-xl font-semibold ${retirado ? "text-muted-foreground line-through" : "text-foreground"}`}
                          >
                            {h}
                          </p>
                          <p
                            className={`mt-0.5 text-xs ${reservado ? "text-primary" : "text-muted-foreground"}`}
                            title={
                              reservado
                                ? `Reservado por ${duracaoServico(reservas.find((r) => r.hora === h)?.servico ?? "")} min`
                                : situacao
                            }
                          >
                            {situacao}
                          </p>
                        </div>
                        {reservado ? (
                          <Badge variant="outline" className="shrink-0">
                            Protegido
                          </Badge>
                        ) : (
                          <Button
                            variant={retirado ? "outline" : "ghost"}
                            size="sm"
                            disabled={ocupado}
                            aria-label={`${retirado ? "Liberar" : "Retirar"} horário ${h}`}
                            title={retirado ? `Liberar ${h}` : `Retirar ${h}`}
                            onClick={() => {
                              if (retirado) setRetirados(retirados.filter((t) => t !== h));
                              else if (extra) setExtras(extras.filter((t) => t !== h));
                              else setRetirados([...retirados, h]);
                            }}
                            className={
                              retirado
                                ? "shrink-0"
                                : "shrink-0 text-muted-foreground hover:text-destructive"
                            }
                          >
                            {retirado ? <Undo2 /> : <Trash2 />}
                            {retirado ? "Liberar" : "Retirar"}
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            <p className="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
              <Info className="mt-0.5 size-4 shrink-0" />
              Retirar um horário impede novas reservas nesse período, mas nunca cancela agendamentos
              que já existem.
            </p>
          </>
        ) : (
          <div className="flex items-start gap-3 rounded-lg bg-muted/50 p-4 text-sm leading-relaxed text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0 text-primary" />
            <p>
              Para adicionar uma vaga extra ou retirar apenas um horário, escolha
              <strong className="text-foreground"> “Um dia específico” </strong>
              no início desta página.
            </p>
          </div>
        )}
      </section>

      <section className="space-y-4 rounded-xl border border-primary/40 bg-card p-4 sm:p-5">
        <TituloEtapa
          numero={3}
          titulo="Salve para atualizar a agenda"
          descricao="Nenhuma mudança entra no ar antes de você salvar."
        />
        <div className="flex items-center gap-2 text-sm" aria-live="polite">
          {alterado ? (
            <>
              <span className="size-2 rounded-full bg-primary" />
              <span className="font-medium text-primary">
                Você tem alterações ainda não salvas.
              </span>
            </>
          ) : (
            <>
              <Check className="size-4 text-primary" />
              <span className="text-muted-foreground">Tudo salvo nesta agenda.</span>
            </>
          )}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button
            size="lg"
            className="min-h-12 sm:min-w-52"
            disabled={ocupado || !alterado}
            onClick={gravar}
          >
            <Save />
            {ocupado ? "Salvando…" : "Salvar alterações"}
          </Button>
          {alterado && (
            <Button
              variant="outline"
              size="lg"
              className="min-h-12"
              disabled={ocupado}
              onClick={() => reporCampos(original)}
            >
              <Undo2 /> Desfazer mudanças
            </Button>
          )}
          {editado && !alterado && (
            <Button
              variant="ghost"
              disabled={ocupado}
              onClick={async () => {
                if (
                  !window.confirm(
                    "Restaurar os horários padrão? As reservas existentes serão mantidas.",
                  )
                )
                  return;
                setOcupado(true);
                try {
                  await restaurar({ data: { slug, chave: config.chave } });
                  await qc.invalidateQueries({ queryKey: ["horarios-barbeiros"] });
                  setMensagem("Horários padrão restaurados. As reservas foram mantidas.");
                } catch {
                  setErro(true);
                  setMensagem("Não foi possível restaurar os horários.");
                } finally {
                  setOcupado(false);
                }
              }}
            >
              <RotateCcw /> Restaurar padrão
            </Button>
          )}
        </div>
        {mensagem && (
          <p
            role={erro ? "alert" : "status"}
            className={`rounded-lg p-3 text-sm leading-relaxed ${erro ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"}`}
          >
            {mensagem}
          </p>
        )}
      </section>
    </div>
  );
}
