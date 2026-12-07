import { Award, BookOpen, CheckCircle2, Clock, CreditCard, XCircle } from 'lucide-react';
import type { EnrollmentStatus, PaymentStatus } from '../../types/domain';
import { getPaymentStatusLabel, getStatusLabel } from '../../utils/businessRules';

export function EnrollmentStatusLabel({ status }: { status: EnrollmentStatus }) {
  const config: Record<
    EnrollmentStatus,
    { icon: typeof Clock; colorClass: string }
  > = {
    en_attente: { icon: Clock, colorClass: 'text-amber-700 bg-amber-50 border-amber-200' },
    confirmee: { icon: CheckCircle2, colorClass: 'text-blue-900 bg-blue-50 border-blue-200' },
    en_cours: { icon: BookOpen, colorClass: 'text-indigo-800 bg-indigo-50 border-indigo-200' },
    terminee: { icon: Award, colorClass: 'text-emerald-800 bg-emerald-50 border-emerald-200' },
    refusee: { icon: XCircle, colorClass: 'text-red-800 bg-red-50 border-red-200' },
  };

  const { icon: Icon, colorClass } = config[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium whitespace-nowrap ${colorClass}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{getStatusLabel(status)}</span>
    </span>
  );
}

export function PaymentStatusLabel({ status }: { status: PaymentStatus }) {
  const colorClass =
    status === 'paye'
      ? 'text-emerald-800'
      : status === 'echoue'
        ? 'text-red-700'
        : 'text-amber-700';

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${colorClass}`}>
      <CreditCard className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{getPaymentStatusLabel(status)}</span>
    </span>
  );
}
