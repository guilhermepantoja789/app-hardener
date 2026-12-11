package modelos

type Aplicacao struct {
	ID          int64  `json:"id"`
	Nome        string `json:"nome"`
	URLAlvo     string `json:"url_alvo"`
	Ambiente    string `json:"ambiente"`
	Exposicao   string `json:"exposicao"`
	Criticidade string `json:"criticidade"`
	Descricao   string `json:"descricao"`
	CriadoEm    string `json:"criado_em"`
}

type AplicacaoResumo struct {
	Aplicacao
	ScorePostura   int `json:"score_postura"`
	AchadosAbertos int `json:"achados_abertos"`
	AchadosCriticos int `json:"achados_criticos"`
}

type ItemCatalogo struct {
	ID                string `json:"id"`
	Categoria         string `json:"categoria"`
	EixoDisciplina    string `json:"eixo_disciplina"`
	Pergunta          string `json:"pergunta"`
	SeveridadePadrao  string `json:"severidade_padrao"`
	RecomendacaoPadrao string `json:"recomendacao_padrao"`
}

type RespostaChecklist struct {
	ID            int64  `json:"id"`
	AplicacaoID   int64  `json:"aplicacao_id"`
	ItemCatalogoID string `json:"item_catalogo_id"`
	Status        string `json:"status"`
	Observacoes   string `json:"observacoes"`
	AtualizadoEm  string `json:"atualizado_em"`
}

type Achado struct {
	ID             int64  `json:"id"`
	AplicacaoID    int64  `json:"aplicacao_id"`
	ItemCatalogoID string `json:"item_catalogo_id,omitempty"`
	Titulo         string `json:"titulo"`
	Categoria      string `json:"categoria"`
	Severidade     string `json:"severidade"`
	Status         string `json:"status"`
	Descricao      string `json:"descricao"`
	Recomendacao   string `json:"recomendacao"`
	CriadoEm       string `json:"criado_em"`
	AtualizadoEm   string `json:"atualizado_em"`
}

type ResumoCategoria struct {
	Categoria   string `json:"categoria"`
	Total       int    `json:"total"`
	Atendidos   int    `json:"atendidos"`
	Parciais    int    `json:"parciais"`
	NaoAtendidos int   `json:"nao_atendidos"`
	NaoAplicavel int   `json:"nao_aplicavel"`
}

type ResumoPostura struct {
	Aplicacao         Aplicacao         `json:"aplicacao"`
	ScorePostura      int               `json:"score_postura"`
	TotalItens        int               `json:"total_itens"`
	ItensAvaliados    int               `json:"itens_avaliados"`
	PorSeveridade     map[string]int    `json:"por_severidade"`
	PorStatus         map[string]int    `json:"por_status"`
	PorCategoria      []ResumoCategoria `json:"por_categoria"`
	PrincipaisAchados []Achado          `json:"principais_achados"`
}

type ResultadoHeader struct {
	Nome        string `json:"nome"`
	Presente    bool   `json:"presente"`
	Valor       string `json:"valor,omitempty"`
	Status      string `json:"status"`
	Recomendacao string `json:"recomendacao"`
}

type DiagnosticoHeaders struct {
	URLConsultada string            `json:"url_consultada"`
	StatusCode    int               `json:"status_code"`
	UsaHTTPS      bool              `json:"usa_https"`
	Headers       []ResultadoHeader `json:"headers"`
}
