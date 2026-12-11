import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download, Printer } from 'lucide-react';
import { clienteApi } from '../api/cliente';
import { BadgeSeveridade } from '../componentes/BadgeSeveridade';
import { BadgeStatus } from '../componentes/BadgeStatus';

export function PaginaRelatorio() {
  const { id } = useParams();
  const appId = Number(id);

  const { data: resumo, isLoading, error } = useQuery({
    queryKey: ['resumo', appId],
    queryFn: () => clienteApi.obterResumo(appId),
  });

  function exportarMarkdown() {
    if (!resumo) return;
    const { aplicacao, score_postura, itens_avaliados, total_itens, por_severidade, principais_achados } =
      resumo;

    const linhas = [
      `# Relatório de Postura e Hardening — ${aplicacao.nome}`,
      '',
      `- **URL Alvo:** ${aplicacao.url_alvo}`,
      `- **Ambiente:** ${aplicacao.ambiente} | **Exposição:** ${aplicacao.exposicao} | **Criticidade:** ${aplicacao.criticidade}`,
      `- **Score de Postura:** ${score_postura}% (${itens_avaliados}/${total_itens} controles avaliados)`,
      '',
      '## Achados por Severidade',
      `- Crítica: ${por_severidade.critica ?? 0}`,
      `- Alta: ${por_severidade.alta ?? 0}`,
      `- Média: ${por_severidade.media ?? 0}`,
      `- Baixa: ${por_severidade.baixa ?? 0}`,
      '',
      '## Principais Prioridades de Hardening',
      ...principais_achados.map(
        (a, idx) =>
          `${idx + 1}. **[${a.severidade.toUpperCase()}] ${a.titulo}** (${a.categoria})\n   - Recomendação: ${a.recomendacao}`,
      ),
    ];

    const blob = new Blob([linhas.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `relatorio-${aplicacao.nome.toLowerCase().replace(/\s+/g, '-')}.md`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (error) {
    return (
      <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
        {error.message}
      </div>
    );
  }

  if (isLoading || !resumo) {
    return <p className="text-sm text-slate-500">Carregando relatório consolidado...</p>;
  }

  const { aplicacao, score_postura, total_itens, itens_avaliados, por_severidade, por_status, por_categoria, principais_achados } =
    resumo;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Relatório de Postura — {aplicacao.nome}</h1>
          <p className="text-sm text-slate-600">{aplicacao.url_alvo}</p>
        </div>

        <div className="flex items-center gap-2 ocultar-impressao">
          <button
            type="button"
            onClick={exportarMarkdown}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Exportar Markdown
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Imprimir / PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-xs text-slate-500 font-medium">Score de Conformidade</span>
          <p className="text-3xl font-bold text-emerald-600 mt-1">{score_postura}%</p>
          <p className="text-xs text-slate-500 mt-1">
            {itens_avaliados} de {total_itens} itens avaliados
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-xs text-slate-500 font-medium">Críticos / Altos</span>
          <p className="text-3xl font-bold text-red-600 mt-1">
            {(por_severidade.critica ?? 0) + (por_severidade.alta ?? 0)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {por_severidade.critica ?? 0} críticos • {por_severidade.alta ?? 0} altos
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-xs text-slate-500 font-medium">Achados Pendentes</span>
          <p className="text-3xl font-bold text-slate-900 mt-1">
            {(por_status.aberto ?? 0) + (por_status.em_andamento ?? 0)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {por_status.aberto ?? 0} abertos • {por_status.em_andamento ?? 0} em andamento
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-xs text-slate-500 font-medium">Mitigados</span>
          <p className="text-3xl font-bold text-emerald-700 mt-1">{por_status.mitigado ?? 0}</p>
          <p className="text-xs text-slate-500 mt-1">Correções concluídas</p>
        </div>
      </div>

      <section className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Conformidade por Domínio</h2>
        <div className="space-y-3">
          {por_categoria.map((cat) => {
            const aplicaveis = cat.atendidos + cat.parciais + cat.nao_atendidos;
            const percentual =
              aplicaveis > 0 ? Math.round(((cat.atendidos * 100 + cat.parciais * 50) / aplicaveis)) : 0;

            return (
              <div key={cat.categoria} className="space-y-1">
                <div className="flex justify-between text-xs font-medium">
                  <span className="text-slate-800">{cat.categoria}</span>
                  <span className="text-slate-600">
                    {percentual}% ({cat.atendidos} ok, {cat.parciais} parcial, {cat.nao_atendidos} falha)
                  </span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 rounded-full transition-all"
                    style={{ width: `${percentual}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Plano de Ação Priorizado (Top Pendências)</h2>

        {principais_achados.length === 0 ? (
          <p className="text-sm text-slate-500">Nenhum achado pendente no momento.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {principais_achados.map((a) => (
              <div key={a.id} className="py-3 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <BadgeSeveridade severidade={a.severidade} />
                  <BadgeStatus status={a.status} />
                  <span className="text-xs text-slate-500">{a.categoria}</span>
                </div>
                <p className="text-sm font-semibold text-slate-900">{a.titulo}</p>
                <p className="text-xs text-slate-700">
                  <strong>Ação recomendada:</strong> {a.recomendacao}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
