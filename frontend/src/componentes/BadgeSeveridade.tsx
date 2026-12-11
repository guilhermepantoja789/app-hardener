import type { Severidade } from '../tipos/dominio';

const estilos: Record<Severidade, string> = {
  critica: 'bg-red-100 text-red-800 border-red-200',
  alta: 'bg-orange-100 text-orange-800 border-orange-200',
  media: 'bg-amber-100 text-amber-800 border-amber-200',
  baixa: 'bg-sky-100 text-sky-800 border-sky-200',
};

const rotulos: Record<Severidade, string> = {
  critica: 'Crítica',
  alta: 'Alta',
  media: 'Média',
  baixa: 'Baixa',
};

export function BadgeSeveridade({ severidade }: { severidade: Severidade }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${estilos[severidade]}`}
    >
      {rotulos[severidade]}
    </span>
  );
}
