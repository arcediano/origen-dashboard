import { whatsappUrl, type TerritoryLandingConfig } from './config';

/**
 * Burbuja flotante de WhatsApp: fija en una esquina de la pantalla, en móvil y en escritorio, para que el contacto esté siempre a mano
 * mientras se lee la página. Respeta las zonas seguras del móvil y el halo de atención (una sombra que se expande, sin ampliar el ancho de la
 * página) se apaga con «reducir movimiento».
 */
export function WhatsAppFloat({ config }: { config: TerritoryLandingConfig }) {
  return (
    <a
      href={whatsappUrl(config)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escríbeme por WhatsApp"
      title="Escríbeme por WhatsApp"
      data-testid="float-whatsapp"
      className="group fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-[max(1.25rem,env(safe-area-inset-right))] z-50 flex h-16 w-16 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_10px_30px_-6px_rgba(0,0,0,0.45)] ring-4 ring-white transition hover:scale-105 hover:bg-[#1fb857] focus:outline-none focus-visible:ring-origen-sol sm:h-[4.5rem] sm:w-[4.5rem]"
    >
      <span className="absolute inset-0 -z-10 rounded-full motion-safe:[animation:origen-whatsapp-pulse_2.6s_ease-out_infinite]" aria-hidden="true" />
      <svg viewBox="0 0 24 24" className="h-8 w-8 fill-current sm:h-9 sm:w-9" aria-hidden="true" focusable="false">
        <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21c5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.8 14.17c-.25.69-1.45 1.32-2 1.37-.51.05-1 .24-3.36-.7-2.84-1.12-4.65-4.02-4.79-4.21-.14-.19-1.14-1.52-1.14-2.9 0-1.38.72-2.06.98-2.34.25-.28.55-.35.74-.35.19 0 .37 0 .54.01.17.01.41-.07.64.49.25.58.83 2.01.9 2.16.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.29-.12.57.17.28.74 1.22 1.59 1.97 1.09.97 2.01 1.27 2.29 1.41.28.14.45.12.62-.07.17-.19.72-.84.91-1.13.19-.28.38-.24.64-.14.26.1 1.65.78 1.93.92.28.14.47.21.54.33.07.12.07.69-.18 1.38z" />
      </svg>
      <span className="pointer-events-none absolute right-full mr-3 hidden whitespace-nowrap rounded-full bg-origen-bosque px-4 py-2 text-sm font-semibold text-white opacity-0 shadow-lg transition group-hover:opacity-100 group-focus-visible:opacity-100 lg:block">
        Escríbeme por WhatsApp
      </span>
    </a>
  );
}
