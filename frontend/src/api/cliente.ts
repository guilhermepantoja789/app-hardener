import type {
  Achado,
  Aplicacao,
  AplicacaoResumo,
  DiagnosticoHeaders,
  ItemCatalogo,
  NovaAplicacao,
  NovoAchado,
  RespostaChecklist,
  ResumoPostura,
  Severidade,
  StatusAchado,
  StatusChecklist,
} from '../tipos/dominio';

async function requisitar<T>(caminho: string, opcoes?: RequestInit): Promise<T> {
  const resposta = await fetch(`/api${caminho}`, {
    headers: { 'Content-Type': 'application/json' },
    signal: opcoes?.signal ?? AbortSignal.timeout(15000),
    ...opcoes,
  });

  if (resposta.status === 204) {
    return undefined as T;
  }

  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) {
    throw new Error(dados.erro || 'Erro ao comunicar com o servidor');
  }
  return dados as T;
}

export const clienteApi = {
  listarAplicacoes: () => requisitar<AplicacaoResumo[]>('/aplicacoes'),

  buscarAplicacao: (id: number) => requisitar<Aplicacao>(`/aplicacoes/${id}`),

  criarAplicacao: (payload: NovaAplicacao) =>
    requisitar<Aplicacao>('/aplicacoes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  excluirAplicacao: (id: number) =>
    requisitar<void>(`/aplicacoes/${id}`, { method: 'DELETE' }),

  verificarHeaders: (id: number) =>
    requisitar<DiagnosticoHeaders>(`/aplicacoes/${id}/verificar-headers`, {
      method: 'POST',
    }),

  obterCatalogo: () => requisitar<ItemCatalogo[]>('/checklist/catalogo'),

  listarRespostasChecklist: (appId: number) =>
    requisitar<RespostaChecklist[]>(`/aplicacoes/${appId}/checklist`),

  salvarRespostaChecklist: (
    appId: number,
    payload: { item_catalogo_id: string; status: StatusChecklist; observacoes: string },
  ) =>
    requisitar<RespostaChecklist>(`/aplicacoes/${appId}/checklist`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  listarAchados: (appId: number) =>
    requisitar<Achado[]>(`/aplicacoes/${appId}/achados`),

  criarAchado: (appId: number, payload: NovoAchado) =>
    requisitar<Achado>(`/aplicacoes/${appId}/achados`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  atualizarAchado: (
    id: number,
    payload: Partial<{ status: StatusAchado; severidade: Severidade; recomendacao: string }>,
  ) =>
    requisitar<Achado>(`/achados/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  excluirAchado: (id: number) =>
    requisitar<void>(`/achados/${id}`, { method: 'DELETE' }),

  obterResumo: (appId: number) =>
    requisitar<ResumoPostura>(`/aplicacoes/${appId}/resumo`),
};
