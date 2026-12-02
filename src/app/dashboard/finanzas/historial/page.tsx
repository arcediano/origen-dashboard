/**
 * @page Finanzas - Cobros y pagos - Historial
 * @description Historial completo de cobros (programados, cobrados, revertidos y reembolsados).
 * Vive aparte de la vista principal de Cobros y pagos para que esta solo muestre lo próximo y lo pendiente.
 */

'use client';

import { useRouter } from 'next/navigation';
import { History } from 'lucide-react';
import { appShellPaddingClass, NAV_HEIGHT_MOBILE_DASHBOARD } from '@arcediano/ux-library';
import { PageHeader } from '@/app/dashboard/components/PageHeader';
import { PayoutHistorySection } from '../PayoutHistorySection';

export default function PaymentsHistoryPage() {
  const router = useRouter();

  return (
    <div className="w-full">
      <div className={`container mx-auto px-4 py-4 sm:px-6 lg:px-8 lg:py-6 ${appShellPaddingClass(NAV_HEIGHT_MOBILE_DASHBOARD, 0)} sm:pb-8`}>
        <PageHeader
          title="Historial de cobros"
          description="Todos tus cobros: programados, cobrados, revertidos y reembolsados"
          badgeIcon={History}
          badgeText="Finanzas"
          showBackButton
          onBack={() => router.push('/dashboard/finanzas')}
        />
        <PayoutHistorySection />
      </div>
    </div>
  );
}
