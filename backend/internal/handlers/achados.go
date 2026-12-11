package handlers

import (
	"database/sql"
	"net/http"
	"strings"

	"app-hardener/internal/modelos"
)

type AchadosHandler struct {
	DB *sql.DB
}

type entradaAchado struct {
	ItemCatalogoID string `json:"item_catalogo_id"`
	Titulo         string `json:"titulo"`
	Categoria      string `json:"categoria"`
	Severidade     string `json:"severidade"`
	Status         string `json:"status"`
	Descricao      string `json:"descricao"`
	Recomendacao   string `json:"recomendacao"`
}

type atualizacaoAchado struct {
	Status       string `json:"status"`
	Severidade   string `json:"severidade"`
	Recomendacao string `json:"recomendacao"`
}

func (h *AchadosHandler) ListarPorAplicacao(w http.ResponseWriter, r *http.Request) {
	appID, err := extrairID(r, "id")
	if err != nil {
		responderErro(w, http.StatusBadRequest, err.Error())
		return
	}

	rows, err := h.DB.Query(`
		SELECT id, aplicacao_id, item_catalogo_id, titulo, categoria, severidade, status, descricao, recomendacao, criado_em, atualizado_em
		FROM achados
		WHERE aplicacao_id = ?
		ORDER BY
			CASE severidade
				WHEN 'critica' THEN 1
				WHEN 'alta' THEN 2
				WHEN 'media' THEN 3
				ELSE 4
			END,
			id DESC`, appID)
	if err != nil {
		responderErro(w, http.StatusInternalServerError, "erro ao listar achados")
		return
	}
	defer rows.Close()

	lista := []modelos.Achado{}
	for rows.Next() {
		var a modelos.Achado
		if err := rows.Scan(
			&a.ID, &a.AplicacaoID, &a.ItemCatalogoID, &a.Titulo, &a.Categoria,
			&a.Severidade, &a.Status, &a.Descricao, &a.Recomendacao, &a.CriadoEm, &a.AtualizadoEm,
		); err != nil {
			responderErro(w, http.StatusInternalServerError, "erro ao ler achado")
			return
		}
		lista = append(lista, a)
	}

	responderJSON(w, http.StatusOK, lista)
}

func (h *AchadosHandler) Criar(w http.ResponseWriter, r *http.Request) {
	appID, err := extrairID(r, "id")
	if err != nil {
		responderErro(w, http.StatusBadRequest, err.Error())
		return
	}

	if _, err := buscarAplicacaoPorID(h.DB, appID); err == sql.ErrNoRows {
		responderErro(w, http.StatusNotFound, "aplicação não encontrada")
		return
	} else if err != nil {
		responderErro(w, http.StatusInternalServerError, "erro ao validar aplicação")
		return
	}

	var entrada entradaAchado
	if err := lerJSON(w, r, &entrada); err != nil {
		responderErro(w, http.StatusBadRequest, err.Error())
		return
	}

	entrada.Titulo = strings.TrimSpace(entrada.Titulo)
	entrada.Categoria = strings.TrimSpace(entrada.Categoria)
	entrada.Descricao = strings.TrimSpace(entrada.Descricao)
	entrada.Recomendacao = strings.TrimSpace(entrada.Recomendacao)
	if entrada.Status == "" {
		entrada.Status = "aberto"
	}

	if entrada.Titulo == "" || len(entrada.Titulo) > 160 {
		responderErro(w, http.StatusBadRequest, "título é obrigatório e deve ter até 160 caracteres")
		return
	}
	if entrada.Categoria == "" {
		responderErro(w, http.StatusBadRequest, "categoria é obrigatória")
		return
	}
	if !valorPermitido(entrada.Severidade, "critica", "alta", "media", "baixa") {
		responderErro(w, http.StatusBadRequest, "severidade inválida (use critica, alta, media ou baixa)")
		return
	}
	if !valorPermitido(entrada.Status, "aberto", "em_andamento", "mitigado") {
		responderErro(w, http.StatusBadRequest, "status inválido (use aberto, em_andamento ou mitigado)")
		return
	}
	if entrada.Recomendacao == "" || len(entrada.Recomendacao) > 1000 {
		responderErro(w, http.StatusBadRequest, "recomendação é obrigatória e deve ter até 1000 caracteres")
		return
	}

	res, err := h.DB.Exec(`
		INSERT INTO achados (aplicacao_id, item_catalogo_id, titulo, categoria, severidade, status, descricao, recomendacao)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
		appID, strings.TrimSpace(entrada.ItemCatalogoID), entrada.Titulo, entrada.Categoria,
		entrada.Severidade, entrada.Status, entrada.Descricao, entrada.Recomendacao,
	)
	if err != nil {
		responderErro(w, http.StatusInternalServerError, "erro ao registrar achado")
		return
	}

	id, _ := res.LastInsertId()
	achado, err := buscarAchadoPorID(h.DB, id)
	if err != nil {
		responderErro(w, http.StatusInternalServerError, "erro ao carregar achado criado")
		return
	}
	responderJSON(w, http.StatusCreated, achado)
}

func (h *AchadosHandler) Atualizar(w http.ResponseWriter, r *http.Request) {
	id, err := extrairID(r, "id")
	if err != nil {
		responderErro(w, http.StatusBadRequest, err.Error())
		return
	}

	atual, err := buscarAchadoPorID(h.DB, id)
	if err == sql.ErrNoRows {
		responderErro(w, http.StatusNotFound, "achado não encontrado")
		return
	}
	if err != nil {
		responderErro(w, http.StatusInternalServerError, "erro ao buscar achado")
		return
	}

	var entrada atualizacaoAchado
	if err := lerJSON(w, r, &entrada); err != nil {
		responderErro(w, http.StatusBadRequest, err.Error())
		return
	}

	novoStatus := atual.Status
	if entrada.Status != "" {
		if !valorPermitido(entrada.Status, "aberto", "em_andamento", "mitigado") {
			responderErro(w, http.StatusBadRequest, "status inválido")
			return
		}
		novoStatus = entrada.Status
	}

	novaSeveridade := atual.Severidade
	if entrada.Severidade != "" {
		if !valorPermitido(entrada.Severidade, "critica", "alta", "media", "baixa") {
			responderErro(w, http.StatusBadRequest, "severidade inválida")
			return
		}
		novaSeveridade = entrada.Severidade
	}

	novaRecomendacao := atual.Recomendacao
	if strings.TrimSpace(entrada.Recomendacao) != "" {
		novaRecomendacao = strings.TrimSpace(entrada.Recomendacao)
	}

	_, err = h.DB.Exec(`
		UPDATE achados
		SET status = ?, severidade = ?, recomendacao = ?, atualizado_em = CURRENT_TIMESTAMP
		WHERE id = ?`,
		novoStatus, novaSeveridade, novaRecomendacao, id,
	)
	if err != nil {
		responderErro(w, http.StatusInternalServerError, "erro ao atualizar achado")
		return
	}

	atualizado, err := buscarAchadoPorID(h.DB, id)
	if err != nil {
		responderErro(w, http.StatusInternalServerError, "erro ao recarregar achado")
		return
	}
	responderJSON(w, http.StatusOK, atualizado)
}

func (h *AchadosHandler) Excluir(w http.ResponseWriter, r *http.Request) {
	id, err := extrairID(r, "id")
	if err != nil {
		responderErro(w, http.StatusBadRequest, err.Error())
		return
	}

	res, err := h.DB.Exec(`DELETE FROM achados WHERE id = ?`, id)
	if err != nil {
		responderErro(w, http.StatusInternalServerError, "erro ao excluir achado")
		return
	}
	afetadas, _ := res.RowsAffected()
	if afetadas == 0 {
		responderErro(w, http.StatusNotFound, "achado não encontrado")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func buscarAchadoPorID(db *sql.DB, id int64) (*modelos.Achado, error) {
	var a modelos.Achado
	err := db.QueryRow(`
		SELECT id, aplicacao_id, item_catalogo_id, titulo, categoria, severidade, status, descricao, recomendacao, criado_em, atualizado_em
		FROM achados WHERE id = ?`, id,
	).Scan(
		&a.ID, &a.AplicacaoID, &a.ItemCatalogoID, &a.Titulo, &a.Categoria,
		&a.Severidade, &a.Status, &a.Descricao, &a.Recomendacao, &a.CriadoEm, &a.AtualizadoEm,
	)
	if err != nil {
		return nil, err
	}
	return &a, nil
}
