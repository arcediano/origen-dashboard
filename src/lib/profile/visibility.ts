/**
 * @file visibility.ts
 * @description Qué debe rellenar un productor para ganar notoriedad en la sección «Productores» de la web y la app, y poder salir en
 * «Historias que merece la pena conocer». Refleja la regla real del escaparate (origen-web `selectFeaturedProducers`):
 *  - requisitos para entrar en «Historias…»: imagen de cabecera Y frase de marca (sin ellas la pieza grande quedaría vacía);
 *  - entre quienes los cumplen, se ordena por «riqueza» de la ficha: valores (hasta 3), certificaciones (ecológica pesa más),
 *    packaging sostenible y año de fundación. Un empate lo desempata el orden del listado.
 * Función pura: se prueba sin renderizar nada.
 */
import type { ProducerProfileData } from '@/lib/api/producers';

export const STORIES_SECTION_NAME = 'Historias que merece la pena conocer';
export const MAX_VALUES_COUNTED = 3;
export const MIN_STORY_LENGTH = 80;

export interface VisibilityItem {
  id: 'banner' | 'tagline' | 'values' | 'foundedYear' | 'logo' | 'story';
  label: string;
  hint: string;
  done: boolean;
  /** Sin esto no se puede salir en «Historias que merece la pena conocer». */
  requiredForStories: boolean;
  href: string;
}

export interface VisibilityTip {
  id: string;
  label: string;
  hint: string;
  href: string;
}

const BUSINESS = '/dashboard/profile/business';

/** Cosas que también suman pero que no se pueden comprobar desde el perfil (viven en otras pantallas o dependen de los compradores). */
export const VISIBILITY_TIPS: VisibilityTip[] = [
  { id: 'certs', label: 'Certificaciones de calidad', hint: 'Si tienes sello ecológico, sube el certificado: es lo que más puntúa en tu ficha.', href: '/dashboard/profile/certifications' },
  { id: 'packaging', label: 'Packaging sostenible', hint: 'Márcalo en tus envíos si usas embalaje reciclable o reutilizable.', href: '/dashboard/configuracion/envios' },
  { id: 'photos', label: 'Fotos de tu equipo, tu entorno y tu elaboración', hint: 'Enseñan quién hay detrás y por qué tu producto es distinto.', href: `${BUSINESS}#historia` },
  { id: 'products', label: 'Productos con buenas fotos y descripción', hint: 'Es lo primero que ve quien entra en tu tienda desde tu ficha.', href: '/dashboard/products' },
  { id: 'reviews', label: 'Reseñas de tus compradores', hint: 'Tu valoración aparece en tu tarjeta en cuanto tengas reseñas aprobadas.', href: '/dashboard/reviews' },
];

export interface VisibilityChecklist {
  items: VisibilityItem[];
  /** Cumple los dos requisitos para poder salir en «Historias…» (la plaza se reparte entre los mejores del listado). */
  storiesReady: boolean;
  missingForStories: VisibilityItem[];
  doneCount: number;
}

export function buildVisibilityChecklist(profile: ProducerProfileData | null | undefined): VisibilityChecklist {
  const banner = Boolean(profile?.visual?.bannerUrl?.trim());
  const logo = Boolean(profile?.visual?.logoUrl?.trim());
  const tagline = Boolean(profile?.story?.tagline?.trim());
  const values = (profile?.story?.values ?? []).map((v) => v.trim()).filter(Boolean).length;
  const foundedYear = Boolean(profile?.location?.foundedYear);
  const story = (profile?.story?.description?.trim().length ?? 0) >= MIN_STORY_LENGTH;

  const items: VisibilityItem[] = [
    { id: 'banner', label: 'Imagen de cabecera panorámica', hint: 'La foto grande de tu tarjeta. Imprescindible para salir en «Historias…».', done: banner, requiredForStories: true, href: BUSINESS },
    { id: 'tagline', label: 'Una frase que te defina', hint: 'Obligatorio para publicar tu ficha. Sale bajo tu nombre y es imprescindible para salir en «Historias…».', done: tagline, requiredForStories: true, href: `${BUSINESS}#historia` },
    { id: 'logo', label: 'Logo del negocio', hint: 'Los compradores te reconocen por él en el listado.', done: logo, requiredForStories: false, href: BUSINESS },
    { id: 'values', label: `Tus valores (hasta ${MAX_VALUES_COUNTED})`, hint: values > 0 ? `Llevas ${Math.min(values, MAX_VALUES_COUNTED)} de ${MAX_VALUES_COUNTED}. Cuantos más, más completa se ve tu ficha.` : 'Elige los que te definen: artesanal, familiar, km 0…', done: values >= MAX_VALUES_COUNTED, requiredForStories: false, href: `${BUSINESS}#historia` },
    { id: 'foundedYear', label: 'Año de fundación', hint: 'Transmite trayectoria y confianza.', done: foundedYear, requiredForStories: false, href: BUSINESS },
    { id: 'story', label: 'Tu historia', hint: 'Cuenta en unas líneas quién eres y cómo elaboras (mínimo unas dos frases).', done: story, requiredForStories: false, href: `${BUSINESS}#historia` },
  ];
  const missingForStories = items.filter((i) => i.requiredForStories && !i.done);
  return { items, storiesReady: missingForStories.length === 0, missingForStories, doneCount: items.filter((i) => i.done).length };
}
