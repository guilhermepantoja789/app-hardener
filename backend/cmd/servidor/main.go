package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"app-hardener/internal/banco"
	"app-hardener/internal/catalogo"
	"app-hardener/internal/handlers"
)

func main() {
	caminhoBanco := os.Getenv("CAMINHO_BANCO")
	if caminhoBanco == "" {
		caminhoBanco = "./app_hardener.db"
	}

	porta := os.Getenv("PORTA")
	if porta == "" {
		porta = "8080"
	}

	origemCORS := os.Getenv("ORIGEM_CORS")
	if origemCORS == "" {
		origemCORS = "http://localhost:5173"
	}

	db, err := banco.Abrir(caminhoBanco)
	if err != nil {
		log.Fatalf("falha ao inicializar banco: %v", err)
	}
	defer db.Close()

	itensCatalogo, err := catalogo.Carregar()
	if err != nil {
		log.Fatalf("falha ao carregar catálogo: %v", err)
	}

	aplicacoes := &handlers.AplicacoesHandler{DB: db, TotalItens: len(itensCatalogo)}
	checklist := &handlers.ChecklistHandler{DB: db, Catalogo: itensCatalogo}
	achados := &handlers.AchadosHandler{DB: db}
	resumo := &handlers.ResumoHandler{DB: db, Catalogo: itensCatalogo}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/saude", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		_, _ = w.Write([]byte(`{"status":"ok"}`))
	})

	mux.HandleFunc("GET /api/aplicacoes", aplicacoes.Listar)
	mux.HandleFunc("POST /api/aplicacoes", aplicacoes.Criar)
	mux.HandleFunc("GET /api/aplicacoes/{id}", aplicacoes.Buscar)
	mux.HandleFunc("PUT /api/aplicacoes/{id}", aplicacoes.Atualizar)
	mux.HandleFunc("DELETE /api/aplicacoes/{id}", aplicacoes.Excluir)
	mux.HandleFunc("POST /api/aplicacoes/{id}/verificar-headers", aplicacoes.VerificarHeaders)

	mux.HandleFunc("GET /api/checklist/catalogo", checklist.ObterCatalogo)
	mux.HandleFunc("GET /api/aplicacoes/{id}/checklist", checklist.ListarRespostas)
	mux.HandleFunc("PUT /api/aplicacoes/{id}/checklist", checklist.SalvarResposta)

	mux.HandleFunc("GET /api/aplicacoes/{id}/achados", achados.ListarPorAplicacao)
	mux.HandleFunc("POST /api/aplicacoes/{id}/achados", achados.Criar)
	mux.HandleFunc("PATCH /api/achados/{id}", achados.Atualizar)
	mux.HandleFunc("DELETE /api/achados/{id}", achados.Excluir)

	mux.HandleFunc("GET /api/aplicacoes/{id}/resumo", resumo.ObterResumo)

	servidor := &http.Server{
		Addr:              ":" + porta,
		Handler:           handlers.ComSegurancaEHeaders(origemCORS, mux),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	ctx, parar := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer parar()

	go func() {
		log.Printf("Servidor AppHardener ouvindo em :%s", porta)
		if err := servidor.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("erro no servidor HTTP: %v", err)
		}
	}()

	<-ctx.Done()
	ctxDesligamento, cancelar := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancelar()
	_ = servidor.Shutdown(ctxDesligamento)
}
