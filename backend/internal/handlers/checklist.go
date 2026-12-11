package handlers

import (
	"database/sql"
	"net/http"
	"strings"

	"app-hardener/internal/modelos"
)

type ChecklistHandler struct {
	DB       *sql.DB
	Catalogo []modelos.ItemCatalogo
}

type entradaResposta struct {
	ItemCatalogoID string `json:"item_catalogo_id"`
	Status         string `json:"status"`
	Observacoes    string `json:"observacoes"`
}

func (h *ChecklistHandler) ObterCatalogo(w http.ResponseWriter, r *http.Request) {
	responderJSON(w, http.StatusOK, h.Catalogo)
}

func (h *ChecklistHandler) ListarRespostas(w http.ResponseWriter, r *http.Request) {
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

	rows, err := h.DB.Query(`
		SELECT id, aplicacao_id, item_catalogo_id, status, observacoes, atualizado_em
		FROM respostas_checklist
		WHERE aplicacao_id = ?`, appID)
	if err != nil {
		responderErro(w, http.StatusInternalServerError, "erro ao buscar respostas do checklist")
		return
	}
	defer rows.Close()

	respostas := []modelos.RespostaChecklist{}
	for rows.Next() {
		var item modelos.RespostaChecklist
		if err := rows.Scan(
			&item.ID, &item.AplicacaoID, &item.ItemCatalogoID,
			&item.Status, &item.Observacoes, &item.AtualizadoEm,
		); err != nil {
			responderErro(w, http.StatusInternalServerError, "erro ao ler resposta do checklist")
			return
		}
		respostas = append(respostas, item)
	}

	responderJSON(w, http.StatusOK, respostas)
}

func (h *ChecklistHandler) SalvarResposta(w http.ResponseWriter, r *http.Request) {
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

	var entrada entradaResposta
	if err := lerJSON(w, r, &entrada); err != nil {
		responderErro(w, http.StatusBadRequest, err.Error())
		return
	}

	entrada.ItemCatalogoID = strings.TrimSpace(entrada.ItemCatalogoID)
	entrada.Observacoes = strings.TrimSpace(entrada.Observacoes)

	if !h.itemExisteNoCatalogo(entrada.ItemCatalogoID) {
		responderErro(w, http.StatusBadRequest, "item_catalogo_id não encontrado no catálogo")
		return
	}
	if !valorPermitido(entrada.Status, "atende", "parcial", "nao_atende", "na") {
		responderErro(w, http.StatusBadRequest, "status inválido (use atende, parcial, nao_atende ou na)")
		return
	}
	if len(entrada.Observacoes) > 1000 {
		responderErro(w, http.StatusBadRequest, "observações devem ter até 1000 caracteres")
		return
	}

	_, err = h.DB.Exec(`
		INSERT INTO respostas_checklist (aplicacao_id, item_catalogo_id, status, observacoes, atualizado_em)
		VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
		ON CONFLICT(aplicacao_id, item_catalogo_id) DO UPDATE SET
			status = excluded.status,
			observacoes = excluded.observacoes,
			atualizado_em = CURRENT_TIMESTAMP`,
		appID, entrada.ItemCatalogoID, entrada.Status, entrada.Observacoes,
	)
	if err != nil {
		responderErro(w, http.StatusInternalServerError, "erro ao salvar resposta do checklist")
		return
	}

	var salvo modelos.RespostaChecklist
	err = h.DB.QueryRow(`
		SELECT id, aplicacao_id, item_catalogo_id, status, observacoes, atualizado_em
		FROM respostas_checklist
		WHERE aplicacao_id = ? AND item_catalogo_id = ?`,
		appID, entrada.ItemCatalogoID,
	).Scan(
		&salvo.ID, &salvo.AplicacaoID, &salvo.ItemCatalogoID,
		&salvo.Status, &salvo.Observacoes, &salvo.AtualizadoEm,
	)
	if err != nil {
		responderErro(w, http.StatusInternalServerError, "erro ao carregar resposta salva")
		return
	}

	responderJSON(w, http.StatusOK, salvo)
}

func (h *ChecklistHandler) itemExisteNoCatalogo(id string) bool {
	for _, item := range h.Catalogo {
		if item.ID == id {
			return true
		}
	}
	return false
}
