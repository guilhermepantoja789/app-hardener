package handlers

import (
	"database/sql"
	"net/http"

	"app-hardener/internal/modelos"
)

type ResumoHandler struct {
	DB       *sql.DB
	Catalogo []modelos.ItemCatalogo
}

func (h *ResumoHandler) ObterResumo(w http.ResponseWriter, r *http.Request) {
	appID, err := extrairID(r, "id")
	if err != nil {
		responderErro(w, http.StatusBadRequest, err.Error())
		return
	}

	app, err := buscarAplicacaoPorID(h.DB, appID)
	if err == sql.ErrNoRows {
		responderErro(w, http.StatusNotFound, "aplicação não encontrada")
		return
	}
	if err != nil {
		responderErro(w, http.StatusInternalServerError, "erro ao buscar aplicação")
		return
	}

	respostasPorItem := map[string]string{}
	rowsResp, err := h.DB.Query(`SELECT item_catalogo_id, status FROM respostas_checklist WHERE aplicacao_id = ?`, appID)
	if err != nil {
		responderErro(w, http.StatusInternalServerError, "erro ao carregar checklist")
		return
	}
	for rowsResp.Next() {
		var itemID, status string
		if err := rowsResp.Scan(&itemID, &status); err == nil {
			respostasPorItem[itemID] = status
		}
	}
	rowsResp.Close()

	porCategoriaMapa := map[string]*modelos.ResumoCategoria{}
	ordemCategorias := []string{}
	pontos := 0
	aplicaveis := 0
	avaliados := 0

	for _, item := range h.Catalogo {
		cat, ok := porCategoriaMapa[item.Categoria]
		if !ok {
			cat = &modelos.ResumoCategoria{Categoria: item.Categoria}
			porCategoriaMapa[item.Categoria] = cat
			ordemCategorias = append(ordemCategorias, item.Categoria)
		}
		cat.Total++

		status, respondido := respostasPorItem[item.ID]
		if !respondido {
			continue
		}
		avaliados++

		switch status {
		case "atende":
			cat.Atendidos++
			pontos += 100
			aplicaveis++
		case "parcial":
			cat.Parciais++
			pontos += 50
			aplicaveis++
		case "nao_atende":
			cat.NaoAtendidos++
			aplicaveis++
		case "na":
			cat.NaoAplicavel++
		}
	}

	porCategoria := make([]modelos.ResumoCategoria, 0, len(ordemCategorias))
	for _, nome := range ordemCategorias {
		porCategoria = append(porCategoria, *porCategoriaMapa[nome])
	}

	score := 0
	if aplicaveis > 0 {
		score = pontos / aplicaveis
	}

	porSeveridade := map[string]int{"critica": 0, "alta": 0, "media": 0, "baixa": 0}
	porStatus := map[string]int{"aberto": 0, "em_andamento": 0, "mitigado": 0}
	principais := []modelos.Achado{}

	rowsAchados, err := h.DB.Query(`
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
		responderErro(w, http.StatusInternalServerError, "erro ao carregar achados")
		return
	}
	defer rowsAchados.Close()

	for rowsAchados.Next() {
		var a modelos.Achado
		if err := rowsAchados.Scan(
			&a.ID, &a.AplicacaoID, &a.ItemCatalogoID, &a.Titulo, &a.Categoria,
			&a.Severidade, &a.Status, &a.Descricao, &a.Recomendacao, &a.CriadoEm, &a.AtualizadoEm,
		); err != nil {
			continue
		}
		porSeveridade[a.Severidade]++
		porStatus[a.Status]++
		if a.Status != "mitigado" && len(principais) < 5 {
			principais = append(principais, a)
		}
	}

	resumo := modelos.ResumoPostura{
		Aplicacao:         *app,
		ScorePostura:      score,
		TotalItens:        len(h.Catalogo),
		ItensAvaliados:    avaliados,
		PorSeveridade:     porSeveridade,
		PorStatus:         porStatus,
		PorCategoria:      porCategoria,
		PrincipaisAchados: principais,
	}

	responderJSON(w, http.StatusOK, resumo)
}
