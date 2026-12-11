import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './componentes/Layout';
import { ListaAplicacoes } from './paginas/ListaAplicacoes';
import { PaginaChecklist } from './paginas/PaginaChecklist';
import { PaginaAchados } from './paginas/PaginaAchados';
import { PaginaRelatorio } from './paginas/PaginaRelatorio';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            <Layout>
              <ListaAplicacoes />
            </Layout>
          }
        />
        <Route
          path="/aplicacoes/:id/checklist"
          element={
            <Layout>
              <PaginaChecklist />
            </Layout>
          }
        />
        <Route
          path="/aplicacoes/:id/achados"
          element={
            <Layout>
              <PaginaAchados />
            </Layout>
          }
        />
        <Route
          path="/aplicacoes/:id/relatorio"
          element={
            <Layout>
              <PaginaRelatorio />
            </Layout>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
export default App;
