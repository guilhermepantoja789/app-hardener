import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, ArrowRight, Globe, Lock } from 'lucide-react';
import { clienteApi } from '../api/cliente';
import type { NovaAplicacao } from '../tipos/dominio';

const estadoInicialForm: NovaAplicacao = {
  nome: '',
  url_alvo: 'https://',
  ambiente: 'prod',
  exposicao: 'internet',
  criticidade: 'media',
  descricao: '',
};

export function ListaAplicacoes() {
  const queryClient = useQueryClient();
  const [mostrarForm, setMostrarForm] = useState(false);
  const [form, setForm] = useState<NovaAplicacao>(estadoInicialForm);

  const { data: aplicacoes = [], isLoading, error } = useQuery({
    queryKey: ['aplicacoes'],
    queryFn: clienteApi.listarAplicacoes,
  });

  const mutacaoCriar = useMutation({
    mutationFn: clienteApi.criarAplicacao,
    onSuccess: async () => {
      setForm(estadoInicialForm);
      setMostrarForm(false);
      await queryClient.invalidateQueries({ queryKey: ['aplicacoes'] });
    },
  });

  const mutacaoExcluir = useMutation({
    mutationFn: clienteApi.excluirAplicacao,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['aplicacoes'] });
    },
  });

  function aoCadastrar(e: FormEvent) {
    e.preventDefault();
    mutacaoCriar.mutate(form);
  }

  function aoExcluir(id: number, nome: string) {
    if (!window.confirm(`Deseja realmente excluir "${nome}" e todos os seus achados?`)) {
      return;
    }
    mutacaoExcluir.mutate(id);
  }

  const mensagemErro =
    error?.message || mutacaoCriar.error?.message || mutacaoExcluir.error?.message || '';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Aplicações Monitoradas</h1>
          <p className="text-sm text-slate-600">
            Cadastre sistemas web, execute o checklist de segurança e acompanhe o plano de hardening.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setMostrarForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nova Aplicação
        </button>
      </div>

      {mensagemErro && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {mensagemErro}
        </div>
      )}

      {mostrarForm && (
        <form
          onSubmit={aoCadastrar}
          className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900">Cadastrar Nova Aplicação</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nome da Aplicação</label>
              <input
                type="text"
                required
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
                placeholder="Ex.: API de Pagamentos"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">URL Alvo</label>
              <input
                type="url"
                required
                value={form.url_alvo}
                onChange={(e) => setForm({ ...form, url_alvo: e.target.value })}
                placeholder="https://app.exemplo.com"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Ambiente</label>
              <select
                value={form.ambiente}
                onChange={(e) => setForm({ ...form, ambiente: e.target.value as NovaAplicacao['ambiente'] })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
              >
                <option value="prod">Produção</option>
                <option value="staging">Homologação (Staging)</option>
                <option value="dev">Desenvolvimento</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Exposição</label>
                <select
                  value={form.exposicao}
                  onChange={(e) => setForm({ ...form, exposicao: e.target.value as NovaAplicacao['exposicao'] })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="internet">Internet (Pública)</option>
                  <option value="interna">Rede Interna</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Criticidade</label>
                <select
                  value={form.criticidade}
                  onChange={(e) => setForm({ ...form, criticidade: e.target.value as NovaAplicacao['criticidade'] })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="alta">Alta</option>
                  <option value="media">Média</option>
                  <option value="baixa">Baixa</option>
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Descrição</label>
            <textarea
              rows={2}
              value={form.descricao}
              onChange={(e) => setForm({ ...form, descricao: e.target.value })}
              placeholder="Breve contexto sobre o sistema, stack ou dados manipulados..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setMostrarForm(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={mutacaoCriar.isPending}
              className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
            >
              {mutacaoCriar.isPending ? 'Salvando...' : 'Salvar Aplicação'}
            </button>
          </div>
        </form>
      )}

      {isLoading ? (
        <p className="text-sm text-slate-500">Carregando aplicações...</p>
      ) : aplicacoes.length === 0 ? (
        <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-slate-500 text-sm">
          Nenhuma aplicação cadastrada. Clique em <strong>Nova Aplicação</strong> para começar.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {aplicacoes.map((app) => (
            <div
              key={app.id}
              className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-900">{app.nome}</h3>
                    <p className="text-xs text-slate-500 break-all">{app.url_alvo}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => aoExcluir(app.id, app.nome)}
                    title="Excluir aplicação"
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {app.descricao && <p className="text-sm text-slate-600">{app.descricao}</p>}

                <div className="flex flex-wrap gap-2 pt-1 text-xs">
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 uppercase font-medium">
                    {app.ambiente}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {app.exposicao === 'internet' ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                    {app.exposicao === 'internet' ? 'Internet' : 'Interna'}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    Criticidade: {app.criticidade}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-4 text-xs">
                  <div>
                    <span className="text-slate-500 block">Postura</span>
                    <span className="text-base font-bold text-slate-900">{app.score_postura}%</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Achados abertos</span>
                    <span className="text-base font-bold text-slate-900">
                      {app.achados_abertos}
                      {app.achados_criticos > 0 && (
                        <span className="text-xs font-semibold text-red-600 ml-1">
                          ({app.achados_criticos} críticos)
                        </span>
                      )}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    to={`/aplicacoes/${app.id}/checklist`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition"
                  >
                    Diagnosticar
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
