import type { ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';

export function Layout({ children }: { children: ReactNode }) {
  const { id } = useParams();
  const { pathname } = useLocation();

  const abas = id
    ? [
        { rotulo: 'Checklist', caminho: `/aplicacoes/${id}/checklist` },
        { rotulo: 'Achados & Hardening', caminho: `/aplicacoes/${id}/achados` },
        { rotulo: 'Relatório de Postura', caminho: `/aplicacoes/${id}/relatorio` },
      ]
    : [];

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-slate-900 text-white border-b border-slate-800 ocultar-impressao">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 font-semibold text-lg tracking-tight">
            <ShieldCheck className="w-6 h-6 text-emerald-400" />
            <span>AppHardener</span>
          </Link>

          {abas.length > 0 && (
            <nav className="flex items-center gap-1 text-sm">
              <Link
                to="/"
                className="px-3 py-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 transition"
              >
                Todas as Apps
              </Link>
              {abas.map((aba) => {
                const ativo = pathname === aba.caminho;
                return (
                  <Link
                    key={aba.caminho}
                    to={aba.caminho}
                    className={`px-3 py-1.5 rounded-md transition ${
                      ativo
                        ? 'bg-emerald-600 text-white font-medium'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    {aba.rotulo}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6">{children}</main>
    </div>
  );
}
