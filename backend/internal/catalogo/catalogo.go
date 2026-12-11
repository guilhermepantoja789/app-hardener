package catalogo

import (
	_ "embed"
	"encoding/json"
	"fmt"

	"app-hardener/internal/modelos"
)

//go:embed catalogo_checklist.json
var arquivoCatalogo []byte

func Carregar() ([]modelos.ItemCatalogo, error) {
	var itens []modelos.ItemCatalogo
	if err := json.Unmarshal(arquivoCatalogo, &itens); err != nil {
		return nil, fmt.Errorf("erro ao ler catalogo embutido: %w", err)
	}
	return itens, nil
}
