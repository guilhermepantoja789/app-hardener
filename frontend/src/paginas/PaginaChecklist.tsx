import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, ShieldAlert, SearchCheck } from 'lucide-react';
import { clienteApi } from '../api/cliente';
import { BadgeSeveridade } from '../componentes/BadgeSeveridade';
import type { ItemCatalogo, RespostaChecklist, StatusChecklist } from '../tipos/dominio';

const opcoesStatus: { valor: StatusChecklist; rotulo: string; cor: string }[] = [
  { valor: 'atende', rotulo: 'Atende', cor: 'bg-emerald-600 text-white border-emerald-600' },
  { valor: 'parcial', rotulo: 'Parcial', cor: 'bg-amber-500 text-white border-amber-500' },
  { valor: 'nao_atende', rotulo: 'Não atende', cor: 'bg-red-600 text-white border-red-600' },
  { valor: 'na', rotulo: 'N/A', cor: 'bg-slate-600 text-white border-slate-600' },
];

export function PaginaChecklist() {
  const { id } = useParams();
  const appId = Number(id);
  const queryClient = useQueryClient();

  const [observacoesEditadas, setObservacoesEditadas] = useState<Record<string, string>>({});
  const [aviso, setAviso] = useState('');

  const { data: aplicacao } = useQuery({
    queryKey: ['aplicacao', appId],
    queryFn: () => clienteApi.buscarAplicacao(appId),
  });

  const { data: catalogo = [] } = useQuery({
    queryKey: ['catalogo'],
    queryFn: clienteApi.obterCatalogo,
    staleTime: Infinity,
  });

  const { data: listaRespostas = [], error: erroChecklist } = useQuery({
    queryKey: ['checklist', appId],
    queryFn: () => clienteApi.listarRespostasChecklist(appId),
  });

  const { data: achados = [] } = useQuery({
    queryKey: ['achados', appId],
    queryFn: () => clienteApi.listarAchados(appId),
  });

  const mutacaoSalvar = useMutation({
    mutationFn: (payload: { item_catalogo_id: string; status: StatusChecklist; observacoes: string }) =>
      clienteApi.salvarRespostaChecklist(appId, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['checklist', appId] }),
        queryClient.invalidateQueries({ queryKey: ['resumo', appId] }),
        queryClient.invalidateQueries({ queryKey: ['aplicacoes'] }),
      ]);
    },
  });

  const mutacaoGerarAchado = useMutation({
    mutationFn: (item: ItemCatalogo) => {
      const obs = (observacoesEditadas[item.id] ?? respostas[item.id]?.observacoes ?? '').trim();
      return clienteApi.criarAchado(appId, {
        item_catalogo_id: item.id,
        titulo: item.pergunta.replace(/\?$/, ''),
        categoria: item.categoria,
        severidade: item.severidade_padrao,
        descricao: obs || `Controle "${item.id}" avaliado como não conforme durante o diagnóstico.`,
        recomendacao: item.recomendacao_padrao,
      });
    },
    onSuccess: async (_, item) => {
      setAviso(`Achado criado para "${item.categoria}" (${item.id}).`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['achados', appId] }),
        queryClient.invalidateQueries({ queryKey: ['resumo', appId] }),
        queryClient.invalidateQueries({ queryKey: ['aplicacoes'] }),
      ]);
    },
  });

  const mutacaoHeaders = useMutation({
    mutationFn: () => clienteApi.verificarHeaders(appId),
  });

  const respostas: Record<string, RespostaChecklist> = {};
  for (const r of listaRespostas) {
    respostas[r.item_catalogo_id] = r;
  }

  const achadosGerados = new Set(achados.map((a) => a.item_catalogo_id).filter(Boolean));
  const categorias = Array.from(new Set(catalogo.map((c) => c.categoria)));

  function salvarItem(itemId: string, status: StatusChecklist) {
    const obs = observacoesEditadas[itemId] ?? respostas[itemId]?.observacoes ?? '';
    mutacaoSalvar.mutate({ item_catalogo_id: itemId, status, observacoes: obs });
  }

  const mensagemErro =
    erroChecklist?.message ||
    mutacaoSalvar.error?.message ||
    mutacaoGerarAchado.error?.message ||
    mutacaoHeaders.error?.message ||
    '';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Checklist de Diagnóstico {aplicacao ? `— ${aplicacao.nome}` : ''}
          </h1>
          <p className="text-sm text-slate-600">
            Avalie os controles abaixo. Itens marcados como Parcial ou Não atende permitem gerar achados com 1 clique.
          </p>
        </div>

        <button
          type="button"
          onClick={() => mutacaoHeaders.mutate()}
          disabled={mutacaoHeaders.isPending}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
        >
          <SearchCheck className="w-4 h-4 text-emerald-400" />
          {mutacaoHeaders.isPending ? 'Analisando...' : 'Analisar Headers da URL'}
        </button>
      </div>

      {mensagemErro && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {mensagemErro}
        </div>
      )}

      {aviso && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {aviso}
        </div>
      )}

      {mutacaoHeaders.data && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              Diagnóstico Passivo de Headers ({mutacaoHeaders.data.url_consultada})
            </h2>
            <span className="text-xs px-2.5 py-1 rounded bg-slate-100 text-slate-700 font-medium">
              HTTP {mutacaoHeaders.data.status_code} •{' '}
              {mutacaoHeaders.data.usa_https ? 'HTTPS ativo' : 'Sem HTTPS'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {mutacaoHeaders.data.headers.map((h) => (
              <div key={h.nome} className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-sm space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold text-slate-800">{h.nome}</span>
                  <span
                    className={`text-xs font-medium px-2 py-0.5 rounded ${
                      h.status === 'ok'
                        ? 'bg-emerald-100 text-emerald-800'
                        : h.status === 'atencao'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {h.status === 'ok' ? 'OK' : h.status === 'atencao' ? 'Atenção' : 'Ausente'}
                  </span>
                </div>
                {h.valor && <p className="text-xs font-mono text-slate-600 truncate">{h.valor}</p>}
                <p className="text-xs text-slate-600">{h.recomendacao}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {categorias.map((categoria) => {
        const itens = catalogo.filter((i) => i.categoria === categoria);
        return (
          <section key={categoria} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">{categoria}</h2>
              <span className="text-xs text-slate-500">{itens.length} controles</span>
            </div>

            <div className="divide-y divide-slate-100">
              {itens.map((item) => {
                const respAtual = respostas[item.id];
                const precisaAchado =
                  respAtual?.status === 'nao_atende' || respAtual?.status === 'parcial';
                const valorObs = observacoesEditadas[item.id] ?? respAtual?.observacoes ?? '';

                return (
                  <div key={item.id} className="p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 max-w-2xl">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono text-slate-400">{item.id}</span>
                          <BadgeSeveridade severidade={item.severidade_padrao} />
                          <span className="text-xs text-slate-500">{item.eixo_disciplina}</span>
                        </div>
                        <p className="text-sm font-medium text-slate-900">{item.pergunta}</p>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {opcoesStatus.map((op) => {
                          const selecionado = respAtual?.status === op.valor;
                          return (
                            <button
                              key={op.valor}
                              type="button"
                              onClick={() => salvarItem(item.id, op.valor)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                                selecionado
                                  ? op.cor
                                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                              }`}
                            >
                              {op.rotulo}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        type="text"
                        value={valorObs}
                        onChange={(e) =>
                          setObservacoesEditadas((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        onBlur={() => {
                          if (respAtual) {
                            salvarItem(item.id, respAtual.status);
                          }
                        }}
                        placeholder="Observações técnicas ou evidência (opcional)..."
                        className="flex-1 min-w-[240px] px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />

                      {precisaAchado && !achadosGerados.has(item.id) && (
                        <button
                          type="button"
                          onClick={() => mutacaoGerarAchado.mutate(item)}
                          disabled={mutacaoGerarAchado.isPending}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-medium hover:bg-amber-100 cursor-pointer"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          Gerar Achado
                        </button>
                      )}

                      {achadosGerados.has(item.id) && (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                          Achado registrado
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
