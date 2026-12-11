# AppHardener

Protótipo desenvolvido para a disciplina **Fundamentos de Cibersegurança e Desenvolvimento Seguro**, com foco no diagnóstico de postura de segurança e no apoio ao processo de *hardening* de aplicações web.

## Visão geral do projeto

Em equipes pequenas, laboratórios acadêmicos ou projetos em estágio inicial, é comum que uma aplicação web já esteja em funcionamento sem que exista uma visão clara sobre quais controles de segurança foram aplicados, o que ainda falta implementar e quais riscos devem ser priorizados.

O **AppHardener** foi construído para preencher essa lacuna de forma leve e guiada. Em vez de atuar como um scanner automatizado complexo ou uma suíte de *pentest*, o protótipo funciona como um assistente prático para cadastrar aplicações, aplicar um checklist estruturado de segurança, executar uma checagem passiva de headers HTTP, registrar achados com severidade e acompanhar a evolução da postura de segurança em um relatório consolidado.

## Funcionamento do protótipo

O fluxo principal de uso foi organizado em quatro etapas:

1. **Cadastro de aplicações:** o usuário registra o sistema que deseja avaliar, informando nome, URL alvo (`http://` ou `https://`), ambiente (`dev`, `staging` ou `prod`), exposição (`internet` ou `interna`), criticidade e uma breve descrição. Na listagem inicial, o sistema exibe o score de postura e a contagem de achados abertos e críticos de cada aplicação.
2. **Checklist de hardening:** para cada aplicação cadastrada, é possível responder a um catálogo fixo de controles de segurança (organizados por categoria e eixo da disciplina). Cada item pode ser marcado como *atendido*, *parcial*, *não atendido* ou *não aplicável*, com espaço para observações.
3. **Verificação passiva de headers e gestão de achados:** a partir da URL cadastrada, o backend realiza uma requisição HTTP passiva (`HEAD`, com *fallback* para `GET` caso o servidor retorne `405`) para inspecionar o uso de HTTPS e a presença de headers de segurança. Além disso, o usuário pode registrar achados manualmente ou a partir do checklist, definindo severidade (`critica`, `alta`, `media`, `baixa`), status (`aberto`, `em_andamento`, `mitigado`) e recomendação de correção.
4. **Relatório de postura:** a aplicação consolida os dados do checklist e dos achados em um painel com o score geral de conformidade, o progresso por categoria, a distribuição por severidade/status e os principais achados priorizados.

## Visão geral da implementação

O protótipo utiliza uma arquitetura simples dividida entre backend em **Go**, banco de dados **SQLite** e frontend em **React** com **TypeScript**.

- **Backend (`backend/`):**
  - Escrito em Go usando a biblioteca padrão (`net/http`) e o driver `modernc.org/sqlite`.
  - O servidor expõe uma API REST sob `/api` com rotas para gerenciamento de aplicações, consulta ao catálogo embutido (`//go:embed`) e salvamento de respostas do checklist, CRUD de achados, geração do resumo de postura e checagem passiva de headers.
  - O módulo de banco (`internal/banco/sqlite.go`) cria as tabelas automaticamente na inicialização e popula dados iniciais de exemplo caso o banco esteja vazio.
  - O módulo verificador (`internal/verificador/headers.go`) aplica validação da URL alvo e bloqueia redirecionamentos automáticos para reduzir riscos de SSRF durante a checagem passiva.
  - O middleware HTTP (`internal/handlers/middlewares.go`) limita o tamanho do corpo JSON recebido e aplica headers básicos de proteção (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`) além de CORS configurável.

- **Frontend (`frontend/`):**
  - Construído com React 19, TypeScript, Vite, Tailwind CSS, React Router e TanStack React Query.
  - Organizado em quatro páginas principais: listagem/cadastro de aplicações, checklist guiado, gerenciamento de achados e relatório consolidado de postura.

- **Infraestrutura (`docker-compose.yml`):**
  - Permite subir o backend (Go) e o frontend (servido via Nginx com proxy reverso para `/api/`) com persistência do banco SQLite em volume Docker.

## Relação com a disciplina

O protótipo conecta-se diretamente aos três eixos abordados no módulo:

- **Segurança de Redes:** trata da exposição de serviços e da superfície de ataque da aplicação (classificando sistemas expostos à internet ou internos), verifica o uso de HTTPS e analisa headers HTTP que ajudam a proteger o tráfego e a comunicação, além de adotar cuidados contra SSRF na requisição feita pelo próprio verificador.
- **Segurança de Aplicações Web e Móveis:** apoia a revisão de controles ligados a falhas clássicas em aplicações web, como armazenamento seguro de senhas, proteção contra força bruta, flags de cookies de sessão (`HttpOnly`, `Secure`, `SameSite`), autorização no servidor, prevenção contra XSS e exposição indevida de dados.
- **Projeto e Desenvolvimento de Código Seguro:** orienta boas práticas de implementação desde a concepção do código — tanto nos itens do checklist (validação de entrada, proteção de segredos, expiração de tokens) quanto na própria construção do protótipo, que utiliza consultas SQL parametrizadas, validação de campos no servidor, limite de tamanho para payloads JSON e configuração explícita de timeouts no servidor HTTP.

## Como executar

### Com Docker Compose

Na raiz do projeto, execute:

```bash
docker compose up --build
```

Após a inicialização:
- **Frontend:** `http://localhost:3000`
- **API (via proxy do Nginx):** `http://localhost:3000/api/saude`

### Execução local (sem Docker)

1. **Backend:**
   ```bash
   cd backend
   go run ./cmd/servidor
   ```
   Por padrão, o servidor sobe na porta `8080`, cria o arquivo `./app_hardener.db` e aceita requisições CORS de `http://localhost:5173`.

2. **Frontend:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   A interface ficará disponível em `http://localhost:5173`, com proxy configurado no Vite para encaminhar chamadas `/api` para `http://localhost:8080`.
