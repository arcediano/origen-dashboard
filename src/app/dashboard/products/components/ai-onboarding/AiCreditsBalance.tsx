/**
 * @file AiCreditsBalance.tsx
 * @description Línea única de saldo de créditos del asistente de IA, igual en
 * todas las pantallas (banner de crear producto, revisión de perfil, subida de
 * fotos…): cuántos quedan, qué se puede hacer con ellos y cómo recargar. Texto
 * de 14 px o más (no 12 px) y botón de recarga con área táctil de 44 px.
 */

import { cn } from '@/lib/utils';
import { creditsLabel, whatCreditsCover } from '@/lib/ai-assist/credit-costs';

export function AiCreditsBalance({
  remaining,
  onRecharge,
  className,
  testId,
}: {
  remaining: number;
  onRecharge?: () => void;
  className?: string;
  testId?: string;
}) {
  return (
    <div className={cn('flex flex-col items-start gap-0.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-2', className)}>
      <p className="text-sm text-text-subtle" data-testid={testId} role="status">
        Te {remaining === 1 ? 'queda' : 'quedan'}{' '}
        <strong className="text-origen-bosque">{creditsLabel(remaining)}</strong>
        {remaining > 0 && <> · alcanzan para {whatCreditsCover(remaining)}</>}
      </p>
      {onRecharge && (
        <button
          type="button"
          onClick={onRecharge}
          className="min-h-11 text-sm font-semibold text-origen-bosque underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-origen-pradera sm:min-h-0"
        >
          Recargar créditos
        </button>
      )}
    </div>
  );
}
