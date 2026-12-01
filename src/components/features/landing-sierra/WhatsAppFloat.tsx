import { MessageCircle } from 'lucide-react';
import { WHATSAPP_URL } from './constants';

/** Botón fijo de WhatsApp para móvil: el contacto siempre a mano mientras se lee la página. */
export function WhatsAppFloat() {
  return (
    <a
      href={WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escríbeme por WhatsApp"
      data-testid="float-whatsapp"
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-40 flex min-h-14 items-center gap-2 rounded-full bg-origen-bosque px-5 text-sm font-bold text-white shadow-2xl ring-2 ring-white transition hover:bg-origen-pino focus:outline-none focus-visible:ring-4 focus-visible:ring-origen-sol lg:hidden"
    >
      <MessageCircle className="h-5 w-5" aria-hidden="true" />
      WhatsApp
    </a>
  );
}
