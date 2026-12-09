/**
 * «Qué tienes que hacer hoy» del productor: envíos pendientes, devoluciones cuya recepción hay que confirmar (plazo de 7 días desde
 * que el comprador avisa del envío) y disputas que esperan su respuesta. Puro y sin dependencias.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

export type TodayTone = 'danger' | 'warning' | 'info';

export interface TodayTask {
  id: 'ship' | 'cancel' | 'returns' | 'disputes';
  title: string;
  detail: string;
  tone: TodayTone;
  href: string;
  count: number;
}

export interface TodayInput {
  /** Pedidos pagados pendientes de enviar (estado «processing»), con la fecha desde la que esperan. */
  toShip: Array<{ createdAt: Date | string; paidAt?: Date | string | null; cancelRequest?: { by?: 'BUYER' | 'SELLER' } | null }>;
  /** Devoluciones del comprador (estado «returned») con su seguimiento. */
  returns: Array<{
    returnReceipt?: { step: string; confirmDeadlineAt: string | null } | null;
  }>;
  /** Disputas con su estado. */
  disputes: Array<{ status: string }>;
  now?: Date;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function daysSince(from: Date | string, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - new Date(from).getTime()) / DAY_MS));
}

export function buildTodayTasks({ toShip: processing, returns, disputes, now = new Date() }: TodayInput): TodayTask[] {
  const tasks: TodayTask[] = [];
  // M3: un pedido con solicitud de cancelación abierta NO se debe enviar; se separa de los pendientes de envío.
  const blocked = processing.filter((o) => Boolean(o.cancelRequest));
  const toShip = processing.filter((o) => !o.cancelRequest);

  if (blocked.length > 0) {
    const byBuyer = blocked.some((o) => o.cancelRequest?.by === 'BUYER');
    tasks.push({
      id: 'cancel',
      title: `${plural(blocked.length, 'pedido con cancelación en gestión', 'pedidos con cancelación en gestión')}`,
      detail: byBuyer
        ? 'El comprador ha pedido cancelar: no lo envíes. Origen lo está gestionando y te avisará de la decisión.'
        : 'Has pedido cancelarlo: Origen lo está revisando y hasta entonces no puede avanzar.',
      tone: 'warning',
      href: '/dashboard/orders',
      count: blocked.length,
    });
  }

  if (toShip.length > 0) {
    const oldest = Math.max(...toShip.map((o) => daysSince(o.paidAt ?? o.createdAt, now)));
    tasks.push({
      id: 'ship',
      title: `${plural(toShip.length, 'pedido pendiente de enviar', 'pedidos pendientes de enviar')}`,
      detail:
        oldest >= 2
          ? `El más antiguo lleva ${oldest} días cobrado. Márcalo como enviado con el transportista y el seguimiento.`
          : 'Prepáralos y márcalos como enviados con el transportista y el seguimiento.',
      tone: oldest >= 4 ? 'danger' : oldest >= 2 ? 'warning' : 'info',
      href: '/dashboard/orders',
      count: toShip.length,
    });
  }

  const awaiting = returns.filter((r) => r.returnReceipt?.step === 'AWAITING_RECEIPT');
  if (awaiting.length > 0) {
    const left = awaiting
      .map((r) => (r.returnReceipt?.confirmDeadlineAt ? Math.ceil((new Date(r.returnReceipt.confirmDeadlineAt).getTime() - now.getTime()) / DAY_MS) : null))
      .filter((d): d is number => d !== null);
    const tightest = left.length > 0 ? Math.min(...left) : null;
    tasks.push({
      id: 'returns',
      title: `${plural(awaiting.length, 'devolución por confirmar', 'devoluciones por confirmar')}`,
      detail:
        tightest === null
          ? 'Confirma que has recibido el producto sin tocar para que se reembolse al comprador.'
          : tightest <= 0
            ? 'Hay una con el plazo de 7 días vencido: confirma la recepción o reporta un problema cuanto antes.'
            : `Confirma la recepción antes de ${tightest === 1 ? 'mañana' : `${tightest} días`} (plazo de 7 días desde el aviso del comprador).`,
      tone: tightest !== null && tightest <= 0 ? 'danger' : tightest !== null && tightest <= 2 ? 'warning' : 'info',
      href: '/dashboard/orders',
      count: awaiting.length,
    });
  }

  const waiting = disputes.filter((d) => d.status === 'OPEN' || d.status === 'AWAITING_PRODUCER');
  if (waiting.length > 0) {
    tasks.push({
      id: 'disputes',
      title: `${plural(waiting.length, 'disputa que espera tu respuesta', 'disputas que esperan tu respuesta')}`,
      detail: 'Responde al comprador con tu versión y tus pruebas; si no, decidirá Origen con lo que haya.',
      tone: 'warning',
      href: '/dashboard/disputas',
      count: waiting.length,
    });
  }

  return tasks;
}
