import { useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { clienteApi } from '../api/cliente';
import { BadgeSeveridade } from '../componentes/BadgeSeveridade';
import { BadgeStatus } from '../componentes/BadgeStatus';
import type { NovoAchado, Severidade, StatusAchado } from '../tipos/dominio';

const estadoInicial: NovoAchado = {
  titulo: '',
  categoria: 'Autenticação',
  severidade: 'alta',
  descricao: '',
  recomendacao: '',
};

export function PaginaAchados() {
  const { id } = useParams();
  const appId = Number(id);
  const queryClient = useQueryClient();

  const [filtroSeveridade, setFiltroSeveridade] = useState<string>('todas');
  const [filtroStatus, setFiltroStatus] = useState<string>('todos');
  const [mostrarForm, setMostrarForm] = useState(false);
  const [form, setForm] = useState<NovoAchado>(estadoInicial);

  const { data: aplicacao } = useQuery({
    queryKey: ['aplicacao', appId],
    queryFn: () => clienteApi.buscarAplicacao(appId),
  });

  const { data: achados = [], isLoading, error } = useQuery({
    queryKey: ['achados', appId],
    queryFn: () => clienteApi.listarAchados(appId),
  });

  async function invalidarRelacionados() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['achados', appId] }),
      queryClient.invalidateQueries({ queryKey: ['resumo', appId] }),
      queryClient.invalidateQueries({ queryKey: ['aplicacoes'] }),
    ]);
  }

  const mutacaoCriar = useMutation({
    mutationFn: (payload: NovoAchado) => clienteApi.criarAchado(appId, payload),
    onSuccess: async () => {
      setForm(estadoInicial);
      setMostrarForm(false);
      await invalidarRelacionados();
    },
  });

  const mutacaoStatus = useMutation({
    mutationFn: ({ achadoId, status }: { achadoId: number; status: StatusAchado }) =>
      clienteApi.atualizarAchado(achadoId, { status }),
    onSuccess: invalidarRelacionados,
  });

  const mutacaoExcluir = useMutation({
    mutationFn: clienteApi.excluirAchado,
    onSuccess: invalidarRelacionados,
  });

  function aoCriar(e: FormEvent) {
    e.preventDefault();
    mutacaoCriar.mutate(form);
  }

  function excluir(achadoId: number) {
    if (!window.confirm('Excluir este achado?')) return;
    mutacaoExcluir.mutate(achadoId);
  }

  const filtrados = achados.filter((a) => {
    if (filtroSeveridade !== 'todas' && a.severidade !== filtroSeveridade) return false;
    if (filtroStatus !== 'todos' && a.status !== filtroStatus) return false;
    return true;
  });

  const mensagemErro =
    error?.message ||
    mutacaoCriar.error?.message ||
    mutacaoStatus.error?.message ||
    mutacaoExcluir.error?.message ||
    '';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Achados & Hardening {aplicacao ? `— ${aplicacao.nome}` : ''}
          </h1>
          <p className="text-sm text-slate-600">
            Gerencie vulnerabilidades identificadas, priorize por severidade e acompanhe a mitigação.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setMostrarForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Novo Achado Manual
        </button>
      </div>

      {mensagemErro && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {mensagemErro}
        </div>
      )}

      {mostrarForm && (
        <form
          onSubmit={aoCriar}
          className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900">Registrar Achado Customizado</h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Título</label>
              <input
                type="text"
                required
                value={form.titulo}
                onChange={(e) => setForm({ ...form, titulo: e.target.value })}
                placeholder="Ex.: Endpoint /admin exposto sem autenticação"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Severidade</label>
              <select
                value={form.severidade}
                onChange={(e) => setForm({ ...form, severidade: e.target.value as Severidade })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
              >
                <option value="critica">Crítica</option>
                <option value="alta">Alta</option>
                <option value="media">Média</option>
                <option value="baixa">Baixa</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Categoria</label>
              <select
                value={form.categoria}
                onChange={(e) => setForm({ ...form, categoria: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
              >
                <option value="Autenticação">Autenticação</option>
                <option value="Autorização">Autorização</option>
                <option value="Exposição e Headers">Exposição e Headers</option>
                <option value="Validação e Erros">Validação e Erros</option>
                <option value="Segredos e Dados">Segredos e Dados</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Descrição</label>
              <input
                type="text"
                value={form.descricao}
                onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                placeholder="Contexto ou evidência encontrada..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Recomendação de Hardening</label>
            <textarea
              rows={2}
              required
              value={form.recomendacao}
              onChange={(e) => setForm({ ...form, recomendacao: e.target.value })}
              placeholder="Ação prática recomendada para corrigir ou mitigar o risco..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setMostrarForm(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm text-slate-700 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={mutacaoCriar.isPending}
              className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
            >
              {mutacaoCriar.isPending ? 'Salvando...' : 'Salvar Achado'}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-3 bg-white p-3 rounded-xl border border-slate-200 text-sm">
        <div className="flex items-center gap-2">
          <span className="text-slate-500 text-xs font-medium">Severidade:</span>
          <select
            value={filtroSeveridade}
            onChange={(e) => setFiltroSeveridade(e.target.value)}
            className="px-2.5 py-1 border border-slate-300 rounded-lg text-xs bg-white"
          >
            <option value="todas">Todas</option>
            <option value="critica">Crítica</option>
            <option value="alta">Alta</option>
            <option value="media">Média</option>
            <option value="baixa">Baixa</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-slate-500 text-xs font-medium">Status:</span>
          <select
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value)}
            className="px-2.5 py-1 border border-slate-300 rounded-lg text-xs bg-white"
          >
            <option value="todos">Todos</option>
            <option value="aberto">Aberto</option>
            <option value="em_andamento">Em andamento</option>
            <option value="mitigado">Mitigado</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Carregando achados...</p>
      ) : filtrados.length === 0 ? (
        <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-sm text-slate-500">
          Nenhum achado encontrado com os filtros selecionados.
        </div>
      ) : (
        <div className="space-y-3">
          {filtrados.map((achado) => (
            <div key={achado.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <BadgeSeveridade severidade={achado.severidade} />
                    <BadgeStatus status={achado.status} />
                    <span className="text-xs text-slate-500">{achado.categoria}</span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">{achado.titulo}</h3>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={achado.status}
                    onChange={(e) =>
                      mutacaoStatus.mutate({
                        achadoId: achado.id,
                        status: e.target.value as StatusAchado,
                      })
                    }
                    className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                  >
                    <option value="aberto">Aberto</option>
                    <option value="em_andamento">Em andamento</option>
                    <option value="mitigado">Mitigado</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => excluir(achado.id)}
                    title="Excluir achado"
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {achado.descricao && <p className="text-sm text-slate-600">{achado.descricao}</p>}

              <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-100 text-xs text-slate-800">
                <strong className="text-emerald-900">Recomendação de Hardening: </strong>
                {achado.recomendacao}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
