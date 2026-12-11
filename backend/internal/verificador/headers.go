package verificador

import (
	"context"
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/url"
	"strings"
	"time"

	"app-hardener/internal/modelos"
)

func AnalisarHeaders(ctx context.Context, urlBruta string) (*modelos.DiagnosticoHeaders, error) {
	ctx, cancelar := context.WithTimeout(ctx, 6*time.Second)
	defer cancelar()

	urlAnalisada, err := validarURLPublica(ctx, urlBruta)
	if err != nil {
		return nil, err
	}

	transporte := &http.Transport{
		DisableKeepAlives: true,
	}
	cliente := &http.Client{
		Timeout:   5 * time.Second,
		Transport: transporte,
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			return http.ErrUseLastResponse
		},
	}
	defer cliente.CloseIdleConnections()

	req, err := http.NewRequestWithContext(ctx, http.MethodHead, urlAnalisada.String(), nil)
	if err != nil {
		return nil, fmt.Errorf("erro ao montar requisicao: %w", err)
	}
	req.Header.Set("User-Agent", "AppHardener-HeaderCheck/1.0")

	resp, err := cliente.Do(req)
	if err != nil {
		return nil, fmt.Errorf("não foi possível conectar ao alvo: %w", err)
	}
	resp.Body.Close()

	if resp.StatusCode == http.StatusMethodNotAllowed {
		reqGet, err := http.NewRequestWithContext(ctx, http.MethodGet, urlAnalisada.String(), nil)
		if err != nil {
			return nil, fmt.Errorf("erro ao montar requisicao GET: %w", err)
		}
		reqGet.Header.Set("User-Agent", "AppHardener-HeaderCheck/1.0")

		resp, err = cliente.Do(reqGet)
		if err != nil {
			return nil, fmt.Errorf("não foi possível conectar ao alvo: %w", err)
		}
		resp.Body.Close()
	}

	usaHTTPS := strings.EqualFold(urlAnalisada.Scheme, "https")
	headers := avaliarHeaders(resp.Header, usaHTTPS)

	return &modelos.DiagnosticoHeaders{
		URLConsultada: urlAnalisada.String(),
		StatusCode:    resp.StatusCode,
		UsaHTTPS:      usaHTTPS,
		Headers:       headers,
	}, nil
}

func validarURLPublica(ctx context.Context, urlBruta string) (*url.URL, error) {
	u, err := url.Parse(strings.TrimSpace(urlBruta))
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Hostname() == "" {
		return nil, errors.New("URL alvo inválida: informe http:// ou https:// com host válido")
	}

	ips, err := (&net.Resolver{}).LookupIPAddr(ctx, u.Hostname())
	if err != nil {
		return nil, fmt.Errorf("não foi possível resolver o host %q", u.Hostname())
	}

	for _, ip := range ips {
		if ip.IP.IsLoopback() || ip.IP.IsPrivate() || ip.IP.IsLinkLocalUnicast() || ip.IP.IsUnspecified() {
			return nil, errors.New("verificação bloqueada para endereços privados ou loopback (proteção anti-SSRF)")
		}
	}

	return u, nil
}

func avaliarHeaders(h http.Header, usaHTTPS bool) []modelos.ResultadoHeader {
	resultados := []modelos.ResultadoHeader{
		checarObrigatorio(
			"Strict-Transport-Security",
			h.Get("Strict-Transport-Security"),
			usaHTTPS,
			"Configurar HSTS (ex.: max-age=31536000; includeSubDomains) em conexões HTTPS.",
		),
		checarObrigatorio(
			"Content-Security-Policy",
			h.Get("Content-Security-Policy"),
			true,
			"Definir Content-Security-Policy restritiva para mitigar XSS.",
		),
		checarObrigatorio(
			"X-Content-Type-Options",
			h.Get("X-Content-Type-Options"),
			true,
			"Adicionar X-Content-Type-Options: nosniff.",
		),
		checarObrigatorio(
			"X-Frame-Options",
			h.Get("X-Frame-Options"),
			true,
			"Adicionar X-Frame-Options: DENY ou SAMEORIGIN para evitar clickjacking.",
		),
		checarVazamento(
			"Server",
			h.Get("Server"),
			"Ocultar ou remover a versão do servidor no header Server.",
		),
		checarVazamento(
			"X-Powered-By",
			h.Get("X-Powered-By"),
			"Remover o header X-Powered-By para não expor tecnologia/versão.",
		),
	}

	return resultados
}

func checarObrigatorio(nome, valor string, aplicavel bool, recomendacao string) modelos.ResultadoHeader {
	if !aplicavel {
		return modelos.ResultadoHeader{
			Nome:         nome,
			Presente:     valor != "",
			Valor:        valor,
			Status:       "atencao",
			Recomendacao: "Ative HTTPS primeiro para que o HSTS tenha efeito.",
		}
	}
	if strings.TrimSpace(valor) == "" {
		return modelos.ResultadoHeader{
			Nome:         nome,
			Presente:     false,
			Status:       "ausente",
			Recomendacao: recomendacao,
		}
	}
	return modelos.ResultadoHeader{
		Nome:         nome,
		Presente:     true,
		Valor:        valor,
		Status:       "ok",
		Recomendacao: "Header configurado.",
	}
}

func checarVazamento(nome, valor, recomendacao string) modelos.ResultadoHeader {
	if strings.TrimSpace(valor) == "" {
		return modelos.ResultadoHeader{
			Nome:         nome,
			Presente:     false,
			Status:       "ok",
			Recomendacao: "Header ocultado corretamente.",
		}
	}
	return modelos.ResultadoHeader{
		Nome:         nome,
		Presente:     true,
		Valor:        valor,
		Status:       "atencao",
		Recomendacao: recomendacao,
	}
}
