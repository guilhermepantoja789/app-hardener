export type Ambiente = 'dev' | 'staging' | 'prod';
export type Exposicao = 'internet' | 'interna';
export type Criticidade = 'baixa' | 'media' | 'alta';
export type StatusChecklist = 'atende' | 'parcial' | 'nao_atende' | 'na';
export type Severidade = 'critica' | 'alta' | 'media' | 'baixa';
export type StatusAchado = 'aberto' | 'em_andamento' | 'mitigado';

export interface Aplicacao {
  id: number;
  nome: string;
  url_alvo: string;
  ambiente: Ambiente;
  exposicao: Exposicao;
  criticidade: Criticidade;
  descricao: string;
  criado_em: string;
}

export interface AplicacaoResumo extends Aplicacao {
  score_postura: number;
  achados_abertos: number;
  achados_criticos: number;
}

export interface NovaAplicacao {
  nome: string;
  url_alvo: string;
  ambiente: Ambiente;
  exposicao: Exposicao;
  criticidade: Criticidade;
  descricao: string;
}

export interface ItemCatalogo {
  id: string;
  categoria: string;
  eixo_disciplina: string;
  pergunta: string;
  severidade_padrao: Severidade;
  recomendacao_padrao: string;
}

export interface RespostaChecklist {
  id: number;
  aplicacao_id: number;
  item_catalogo_id: string;
  status: StatusChecklist;
  observacoes: string;
  atualizado_em: string;
}

export interface Achado {
  id: number;
  aplicacao_id: number;
  item_catalogo_id?: string;
  titulo: string;
  categoria: string;
  severidade: Severidade;
  status: StatusAchado;
  descricao: string;
  recomendacao: string;
  criado_em: string;
  atualizado_em: string;
}

export interface NovoAchado {
  item_catalogo_id?: string;
  titulo: string;
  categoria: string;
  severidade: Severidade;
  status?: StatusAchado;
  descricao: string;
  recomendacao: string;
}

export interface ResumoCategoria {
  categoria: string;
  total: number;
  atendidos: number;
  parciais: number;
  nao_atendidos: number;
  nao_aplicavel: number;
}

export interface ResumoPostura {
  aplicacao: Aplicacao;
  score_postura: number;
  total_itens: number;
  itens_avaliados: number;
  por_severidade: Record<Severidade, number>;
  por_status: Record<StatusAchado, number>;
  por_categoria: ResumoCategoria[];
  principais_achados: Achado[];
}

export interface ResultadoHeader {
  nome: string;
  presente: boolean;
  valor?: string;
  status: 'ok' | 'atencao' | 'ausente';
  recomendacao: string;
}

export interface DiagnosticoHeaders {
  url_consultada: string;
  status_code: number;
  usa_https: boolean;
  headers: ResultadoHeader[];
}
