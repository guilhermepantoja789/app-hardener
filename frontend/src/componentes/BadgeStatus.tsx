import type { StatusAchado } from '../tipos/dominio';

const estilos: Record<StatusAchado, string> = {
  aberto: 'bg-rose-50 text-rose-700 border-rose-200',
  em_andamento: 'bg-blue-50 text-blue-700 border-blue-200',
  mitigado: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const rotulos: Record<StatusAchado, string> = {
  aberto: 'Aberto',
  em_andamento: 'Em andamento',
  mitigado: 'Mitigado',
};

export function BadgeStatus({ status }: { status: StatusAchado }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${estilos[status]}`}
    >
      {rotulos[status]}
    </span>
  );
}
