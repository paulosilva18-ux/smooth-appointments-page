import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  listarServicosBarbeiro,
  salvarServicoBarbeiro,
  removerServicoBarbeiro,
} from "@/lib/painel.functions";
import { formatarPreco, formatarTempo } from "@/lib/catalogo";
import { CheckCircle2, Plus, Scissors, Trash2 } from "lucide-react";

type ServicoItem = {
  id: string;
  nome: string;
  categoria: string;
  duracao_min: number;
  preco: number | string;
  descricao: string | null;
  ativo: boolean;
  ordem: number;
};

type ServicoPayload = {
  id: string | null;
  nome: string;
  categoria: string;
  duracao_min: number;
  preco: number;
  descricao: string | null;
  ativo: boolean;
  ordem: number;
};

const CATEGORIAS = ["Corte", "Barba", "Pigmentação", "Luzes", "Alisamento", "Produtos"];
const inputCls =
  "w-full rounded-lg border border-white/10 bg-[#141414] px-3 py-2 text-sm text-white placeholder-stone-500 focus:border-amber-500 focus:outline-none";

export function EditorServicos({ slug }: { slug: string }) {
  const queryClient = useQueryClient();
  const doListar = useServerFn(listarServicosBarbeiro);
  const doSalvar = useServerFn(salvarServicoBarbeiro);
  const doRemover = useServerFn(removerServicoBarbeiro);

  const [novoAberto, setNovoAberto] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["painel-servicos", slug],
    queryFn: () => doListar({ data: { slug } }),
    refetchOnWindowFocus: true,
  });

  const servicos = (data?.servicos ?? []) as ServicoItem[];
  const proximaOrdem = servicos.length ? Math.max(...servicos.map((s) => s.ordem)) + 1 : 1;

  const sincronizar = async (mensagem: string) => {
    setErro(null);
    setAviso(mensagem);
    await refetch();
    await queryClient.invalidateQueries({ queryKey: ["catalogo-publico"] });
  };

  const handleSalvar = async (payload: ServicoPayload) => {
    setErro(null);
    try {
      await doSalvar({ data: { slug, ...payload } });
      setNovoAberto(false);
      await sincronizar("Serviço salvo e atualizado no site.");
    } catch {
      setErro("Não foi possível salvar o serviço. Verifique os campos e tente novamente.");
    }
  };

  const handleRemover = async (s: ServicoItem) => {
    if (!confirm(`Remover "${s.nome}" do site?`)) return;
    setErro(null);
    try {
      await doRemover({ data: { slug, id: s.id } });
      await sincronizar(`"${s.nome}" removido do site.`);
    } catch {
      setErro("Não foi possível remover o serviço.");
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
            <Scissors className="h-5 w-5 text-amber-500" />
            Serviços e preços
          </h2>
          <p className="text-sm text-stone-400">
            Edite nome, valor, duração ou adicione e remova serviços. Ao salvar, o site atualiza automaticamente.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setNovoAberto((v) => !v)}
          className="flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-500"
        >
          <Plus className="h-4 w-4" />
          {novoAberto ? "Fechar novo serviço" : "Adicionar serviço"}
        </button>
      </div>

      {aviso && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {aviso}
        </div>
      )}
      {erro && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {erro}
        </div>
      )}

      {novoAberto && (
        <CardServico
          ordemPadrao={proximaOrdem}
          onSalvar={handleSalvar}
          onCancelar={() => setNovoAberto(false)}
        />
      )}

      {isLoading ? (
        <p className="text-sm text-stone-400">Carregando serviços...</p>
      ) : servicos.length === 0 ? (
        <p className="text-sm text-stone-500">Nenhum serviço cadastrado.</p>
      ) : (
        <div className="grid gap-3">
          {servicos.map((s) => (
            <CardServico
              key={`${s.id}-${s.nome}-${s.preco}-${s.duracao_min}-${s.ativo}`}
              servico={s}
              ordemPadrao={s.ordem}
              onSalvar={handleSalvar}
              onRemover={() => handleRemover(s)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function CardServico({
  servico,
  ordemPadrao,
  onSalvar,
  onRemover,
  onCancelar,
}: {
  servico?: ServicoItem;
  ordemPadrao: number;
  onSalvar: (payload: ServicoPayload) => Promise<void>;
  onRemover?: () => Promise<void>;
  onCancelar?: () => void;
}) {
  const [nome, setNome] = useState(servico?.nome ?? "");
  const [categoria, setCategoria] = useState(servico?.categoria ?? "Corte");
  const [duracao, setDuracao] = useState(String(servico?.duracao_min ?? 30));
  const [preco, setPreco] = useState(String(servico?.preco ?? 30));
  const [ativo, setAtivo] = useState(servico?.ativo ?? true);
  const [salvando, setSalvando] = useState(false);
  const [erroCampo, setErroCampo] = useState<string | null>(null);

  const duracaoNum = Number(duracao);
  const precoNum = Number(preco.replace(",", "."));

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) {
      setErroCampo("Informe o nome do serviço.");
      return;
    }
    if (!Number.isInteger(duracaoNum) || duracaoNum < 5 || duracaoNum > 600) {
      setErroCampo("Informe uma duração entre 5 e 600 minutos.");
      return;
    }
    if (!Number.isFinite(precoNum) || precoNum < 0 || precoNum > 100000) {
      setErroCampo("Informe um preço válido.");
      return;
    }
    setErroCampo(null);
    setSalvando(true);
    try {
      await onSalvar({
        id: servico?.id ?? null,
        nome: nome.trim(),
        categoria: categoria.trim() || "Corte",
        duracao_min: duracaoNum,
        preco: precoNum,
        descricao: servico?.descricao ?? null,
        ativo,
        ordem: servico?.ordem ?? ordemPadrao,
      });
    } finally {
      setSalvando(false);
    }
  };

  return (
    <form onSubmit={enviar} className="space-y-3 rounded-xl border border-white/10 bg-[#1b1b1b] p-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1 text-xs text-stone-400">
          Nome do serviço
          <input className={inputCls} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Corte degradê" />
        </label>
        <label className="space-y-1 text-xs text-stone-400">
          Categoria
          <input className={inputCls} list="categorias-servico" value={categoria} onChange={(e) => setCategoria(e.target.value)} placeholder="Corte" />
          <datalist id="categorias-servico">
            {CATEGORIAS.map((c) => <option key={c} value={c} />)}
          </datalist>
        </label>
        <label className="space-y-1 text-xs text-stone-400">
          Preço (R$) {Number.isFinite(precoNum) && precoNum >= 0 ? `· ${formatarPreco(precoNum)}` : ""}
          <input className={inputCls} type="number" step="0.01" min="0" value={preco} onChange={(e) => setPreco(e.target.value)} />
        </label>
        <label className="space-y-1 text-xs text-stone-400">
          Duração (min) {Number.isFinite(duracaoNum) && duracaoNum > 0 ? `· ${formatarTempo(duracaoNum)}` : ""}
          <input className={inputCls} type="number" min="5" max="600" value={duracao} onChange={(e) => setDuracao(e.target.value)} />
        </label>
      </div>
      {erroCampo && <p className="text-xs text-rose-400">{erroCampo}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <label className="flex items-center gap-2 text-sm text-stone-300">
          <input type="checkbox" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} />
          Visível no site
        </label>
        <div className="flex items-center gap-2">
          {onCancelar && (
            <button type="button" onClick={onCancelar} className="rounded-lg border border-white/10 px-3 py-2 text-sm text-stone-300 hover:bg-white/5">
              Cancelar
            </button>
          )}
          {onRemover && (
            <button type="button" onClick={onRemover} className="flex items-center gap-1 rounded-lg border border-rose-500/20 px-3 py-2 text-sm text-rose-400 hover:bg-rose-500/10">
              <Trash2 className="h-4 w-4" />
              Remover
            </button>
          )}
          <button type="submit" disabled={salvando} className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-500 disabled:opacity-50">
            {salvando ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </div>
    </form>
  );
}