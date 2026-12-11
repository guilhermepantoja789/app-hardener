package handlers

import (
	"database/sql"
	"net/http"
	"net/url"
	"strings"

	"app-hardener/internal/modelos"
	"app-hardener/internal/verificador"
)

type AplicacoesHandler struct {
	DB          *sql.DB
	TotalItens  int
}

type entradaAplicacao struct {
	Nome        string `json:"nome"`
	URLAlvo     string `json:"url_alvo"`
	Ambiente    string `json:"ambiente"`
	Exposicao   string `json:"exposicao"`
	Criticidade string `json:"criticidade"`
	Descricao   string `json:"descricao"`
}

func validarAplicacao(e *entradaAplicacao) string {
	e.Nome = strings.TrimSpace(e.Nome)
	e.URLAlvo = strings.TrimSpace(e.URLAlvo)
	e.Descricao = strings.TrimSpace(e.Descricao)

	if e.Nome == "" || len(e.Nome) > 120 {
		return "nome é obrigatório e deve ter até 120 caracteres"
	}

	u, err := url.Parse(e.URLAlvo)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Hostname() == "" {
		return "url_alvo deve ser uma URL http:// ou https:// válida"
	}

	if !valorPermitido(e.Ambiente, "dev", "staging", "prod") {
		return "ambiente inválido (use dev, staging ou prod)"
	}
	if !valorPermitido(e.Exposicao, "internet", "interna") {
		return "exposição inválida (use internet ou interna)"
	}
	if !valorPermitido(e.Criticidade, "baixa", "media", "alta") {
		return "criticidade inválida (use baixa, media ou alta)"
	}
	if len(e.Descricao) > 500 {
		return "descrição deve ter até 500 caracteres"
	}
	return ""
}

func (h *AplicacoesHandler) Listar(w http.ResponseWriter, r *http.Request) {
	rows, err := h.DB.Query(`
		SELECT id, nome, url_alvo, ambiente, exposicao, criticidade, descricao, criado_em
		FROM aplicacoes
		ORDER BY id DESC`)
	if err != nil {
		responderErro(w, http.StatusInternalServerError, "erro ao listar aplicações")
		return
	}
	defer rows.Close()

	aplicacoes := []modelos.Aplicacao{}
	for rows.Next() {
		var app modelos.Aplicacao
		if err := rows.Scan(
			&app.ID, &app.Nome, &app.URLAlvo, &app.Ambiente,
			&app.Exposicao, &app.Criticidade, &app.Descricao, &app.CriadoEm,
		); err != nil {
			rows.Close()
			responderErro(w, http.StatusInternalServerError, "erro ao ler aplicação")
			return
		}
		aplicacoes = append(aplicacoes, app)
	}
	rows.Close()

	lista := make([]modelos.AplicacaoResumo, 0, len(aplicacoes))
	for _, app := range aplicacoes {
		score, abertos, criticos := h.calcularMetricasRapidas(app.ID)
		lista = append(lista, modelos.AplicacaoResumo{
			Aplicacao:       app,
			ScorePostura:    score,
			AchadosAbertos:  abertos,
			AchadosCriticos: criticos,
		})
	}

	responderJSON(w, http.StatusOK, lista)
}

func (h *AplicacoesHandler) calcularMetricasRapidas(appID int64) (int, int, int) {
	var abertos, criticos int
	_ = h.DB.QueryRow(`
		SELECT
			COALESCE(SUM(CASE WHEN status != 'mitigado' THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN status != 'mitigado' AND severidade = 'critica' THEN 1 ELSE 0 END), 0)
		FROM achados WHERE aplicacao_id = ?`, appID,
	).Scan(&abertos, &criticos)

	var pontos int
	var aplicaveis int
	rows, err := h.DB.Query(`SELECT status FROM respostas_checklist WHERE aplicacao_id = ?`, appID)
	if err != nil {
		return 0, abertos, criticos
	}
	defer rows.Close()

	for rows.Next() {
		var status string
		if err := rows.Scan(&status); err != nil {
			continue
		}
		switch status {
		case "atende":
			pontos += 100
			aplicaveis++
		case "parcial":
			pontos += 50
			aplicaveis++
		case "nao_atende":
			aplicaveis++
		}
	}

	if aplicaveis == 0 {
		return 0, abertos, criticos
	}
	return pontos / aplicaveis, abertos, criticos
}

func (h *AplicacoesHandler) Criar(w http.ResponseWriter, r *http.Request) {
	var entrada entradaAplicacao
	if err := lerJSON(w, r, &entrada); err != nil {
		responderErro(w, http.StatusBadRequest, err.Error())
		return
	}
	if msg := validarAplicacao(&entrada); msg != "" {
		responderErro(w, http.StatusBadRequest, msg)
		return
	}

	res, err := h.DB.Exec(`
		INSERT INTO aplicacoes (nome, url_alvo, ambiente, exposicao, criticidade, descricao)
		VALUES (?, ?, ?, ?, ?, ?)`,
		entrada.Nome, entrada.URLAlvo, entrada.Ambiente, entrada.Exposicao, entrada.Criticidade, entrada.Descricao,
	)
	if err != nil {
		responderErro(w, http.StatusInternalServerError, "erro ao cadastrar aplicação")
		return
	}

	id, _ := res.LastInsertId()
	app, err := buscarAplicacaoPorID(h.DB, id)
	if err != nil {
		responderErro(w, http.StatusInternalServerError, "erro ao carregar aplicação criada")
		return
	}
	responderJSON(w, http.StatusCreated, app)
}

func (h *AplicacoesHandler) Buscar(w http.ResponseWriter, r *http.Request) {
	id, err := extrairID(r, "id")
	if err != nil {
		responderErro(w, http.StatusBadRequest, err.Error())
		return
	}

	app, err := buscarAplicacaoPorID(h.DB, id)
	if err == sql.ErrNoRows {
		responderErro(w, http.StatusNotFound, "aplicação não encontrada")
		return
	}
	if err != nil {
		responderErro(w, http.StatusInternalServerError, "erro ao buscar aplicação")
		return
	}
	responderJSON(w, http.StatusOK, app)
}

func (h *AplicacoesHandler) Atualizar(w http.ResponseWriter, r *http.Request) {
	id, err := extrairID(r, "id")
	if err != nil {
		responderErro(w, http.StatusBadRequest, err.Error())
		return
	}

	var entrada entradaAplicacao
	if err := lerJSON(w, r, &entrada); err != nil {
		responderErro(w, http.StatusBadRequest, err.Error())
		return
	}
	if msg := validarAplicacao(&entrada); msg != "" {
		responderErro(w, http.StatusBadRequest, msg)
		return
	}

	res, err := h.DB.Exec(`
		UPDATE aplicacoes
		SET nome = ?, url_alvo = ?, ambiente = ?, exposicao = ?, criticidade = ?, descricao = ?
		WHERE id = ?`,
		entrada.Nome, entrada.URLAlvo, entrada.Ambiente, entrada.Exposicao, entrada.Criticidade, entrada.Descricao, id,
	)
	if err != nil {
		responderErro(w, http.StatusInternalServerError, "erro ao atualizar aplicação")
		return
	}
	afetadas, _ := res.RowsAffected()
	if afetadas == 0 {
		responderErro(w, http.StatusNotFound, "aplicação não encontrada")
		return
	}

	app, err := buscarAplicacaoPorID(h.DB, id)
	if err != nil {
		responderErro(w, http.StatusInternalServerError, "erro ao recarregar aplicação")
		return
	}
	responderJSON(w, http.StatusOK, app)
}

func (h *AplicacoesHandler) Excluir(w http.ResponseWriter, r *http.Request) {
	id, err := extrairID(r, "id")
	if err != nil {
		responderErro(w, http.StatusBadRequest, err.Error())
		return
	}

	res, err := h.DB.Exec(`DELETE FROM aplicacoes WHERE id = ?`, id)
	if err != nil {
		responderErro(w, http.StatusInternalServerError, "erro ao excluir aplicação")
		return
	}
	afetadas, _ := res.RowsAffected()
	if afetadas == 0 {
		responderErro(w, http.StatusNotFound, "aplicação não encontrada")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *AplicacoesHandler) VerificarHeaders(w http.ResponseWriter, r *http.Request) {
	id, err := extrairID(r, "id")
	if err != nil {
		responderErro(w, http.StatusBadRequest, err.Error())
		return
	}

	app, err := buscarAplicacaoPorID(h.DB, id)
	if err == sql.ErrNoRows {
		responderErro(w, http.StatusNotFound, "aplicação não encontrada")
		return
	}
	if err != nil {
		responderErro(w, http.StatusInternalServerError, "erro ao buscar aplicação")
		return
	}

	diagnostico, err := verificador.AnalisarHeaders(r.Context(), app.URLAlvo)
	if err != nil {
		responderErro(w, http.StatusBadRequest, err.Error())
		return
	}

	responderJSON(w, http.StatusOK, diagnostico)
}

func buscarAplicacaoPorID(db *sql.DB, id int64) (*modelos.Aplicacao, error) {
	var app modelos.Aplicacao
	err := db.QueryRow(`
		SELECT id, nome, url_alvo, ambiente, exposicao, criticidade, descricao, criado_em
		FROM aplicacoes WHERE id = ?`, id,
	).Scan(
		&app.ID, &app.Nome, &app.URLAlvo, &app.Ambiente,
		&app.Exposicao, &app.Criticidade, &app.Descricao, &app.CriadoEm,
	)
	if err != nil {
		return nil, err
	}
	return &app, nil
}
