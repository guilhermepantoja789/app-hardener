package banco

import (
	"database/sql"
	"fmt"
	"os"
	"path/filepath"

	_ "modernc.org/sqlite"
)

func Abrir(caminho string) (*sql.DB, error) {
	diretorio := filepath.Dir(caminho)
	if diretorio != "." && diretorio != "" {
		if err := os.MkdirAll(diretorio, 0o755); err != nil {
			return nil, fmt.Errorf("erro ao criar diretorio do banco: %w", err)
		}
	}

	db, err := sql.Open("sqlite", caminho)
	if err != nil {
		return nil, fmt.Errorf("erro ao abrir sqlite: %w", err)
	}

	db.SetMaxOpenConns(1)

	if _, err := db.Exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;"); err != nil {
		db.Close()
		return nil, fmt.Errorf("erro ao configurar pragmas do sqlite: %w", err)
	}

	if err := criarTabelas(db); err != nil {
		db.Close()
		return nil, err
	}

	if err := inserirDadosExemplo(db); err != nil {
		db.Close()
		return nil, err
	}

	return db, nil
}

func criarTabelas(db *sql.DB) error {
	schema := `
	CREATE TABLE IF NOT EXISTS aplicacoes (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		nome TEXT NOT NULL,
		url_alvo TEXT NOT NULL,
		ambiente TEXT NOT NULL,
		exposicao TEXT NOT NULL,
		criticidade TEXT NOT NULL,
		descricao TEXT NOT NULL DEFAULT '',
		criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
	);

	CREATE TABLE IF NOT EXISTS respostas_checklist (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		aplicacao_id INTEGER NOT NULL,
		item_catalogo_id TEXT NOT NULL,
		status TEXT NOT NULL,
		observacoes TEXT NOT NULL DEFAULT '',
		atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
		UNIQUE(aplicacao_id, item_catalogo_id),
		FOREIGN KEY (aplicacao_id) REFERENCES aplicacoes(id) ON DELETE CASCADE
	);

	CREATE TABLE IF NOT EXISTS achados (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		aplicacao_id INTEGER NOT NULL,
		item_catalogo_id TEXT NOT NULL DEFAULT '',
		titulo TEXT NOT NULL,
		categoria TEXT NOT NULL,
		severidade TEXT NOT NULL,
		status TEXT NOT NULL DEFAULT 'aberto',
		descricao TEXT NOT NULL DEFAULT '',
		recomendacao TEXT NOT NULL,
		criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
		atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY (aplicacao_id) REFERENCES aplicacoes(id) ON DELETE CASCADE
	);`

	if _, err := db.Exec(schema); err != nil {
		return fmt.Errorf("erro ao criar tabelas: %w", err)
	}
	return nil
}

func inserirDadosExemplo(db *sql.DB) error {
	var total int
	if err := db.QueryRow("SELECT COUNT(*) FROM aplicacoes").Scan(&total); err != nil {
		return fmt.Errorf("erro ao verificar seed inicial: %w", err)
	}
	if total > 0 {
		return nil
	}

	res, err := db.Exec(`
		INSERT INTO aplicacoes (nome, url_alvo, ambiente, exposicao, criticidade, descricao)
		VALUES (?, ?, ?, ?, ?, ?)`,
		"Portal Acadêmico Demo",
		"https://example.com",
		"prod",
		"internet",
		"alta",
		"Aplicação web de exemplo para demonstração do diagnóstico e plano de hardening.",
	)
	if err != nil {
		return fmt.Errorf("erro ao inserir aplicacao demo: %w", err)
	}

	appID, err := res.LastInsertId()
	if err != nil {
		return fmt.Errorf("erro ao obter id da aplicacao demo: %w", err)
	}

	respostas := []struct {
		item   string
		status string
		obs    string
	}{
		{"auth-01", "atende", "Sistema utiliza bcrypt com custo 12."},
		{"auth-02", "nao_atende", "Endpoint /login não possui bloqueio de tentativas."},
		{"expo-02", "parcial", "Falta configurar Content-Security-Policy."},
		{"vali-01", "atende", "Queries parametrizadas em toda a camada de repositório."},
		{"segr-01", "atende", "Variáveis de ambiente carregadas no deploy."},
	}

	for _, r := range respostas {
		_, err := db.Exec(`
			INSERT INTO respostas_checklist (aplicacao_id, item_catalogo_id, status, observacoes)
			VALUES (?, ?, ?, ?)`,
			appID, r.item, r.status, r.obs,
		)
		if err != nil {
			return fmt.Errorf("erro ao inserir resposta demo: %w", err)
		}
	}

	achados := []struct {
		item         string
		titulo       string
		categoria    string
		severidade   string
		status       string
		descricao    string
		recomendacao string
	}{
		{
			"auth-02",
			"Ausência de rate limiting no endpoint de login",
			"Autenticação",
			"alta",
			"aberto",
			"O endpoint de autenticação permite tentativas ilimitadas de senha sem bloqueio ou atraso.",
			"Aplicar rate limiting por IP/usuário no endpoint de login e atraso progressivo após falhas consecutivas.",
		},
		{
			"expo-02",
			"Header Content-Security-Policy ausente",
			"Exposição e Headers",
			"media",
			"em_andamento",
			"A aplicação não envia política de CSP para mitigar execução de scripts injetados.",
			"Definir Content-Security-Policy restritiva, X-Content-Type-Options: nosniff e X-Frame-Options: DENY.",
		},
	}

	for _, a := range achados {
		_, err := db.Exec(`
			INSERT INTO achados (aplicacao_id, item_catalogo_id, titulo, categoria, severidade, status, descricao, recomendacao)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
			appID, a.item, a.titulo, a.categoria, a.severidade, a.status, a.descricao, a.recomendacao,
		)
		if err != nil {
			return fmt.Errorf("erro ao inserir achado demo: %w", err)
		}
	}

	return nil
}
