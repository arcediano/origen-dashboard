/**
 * Datos de cada landing de captación de productores por territorio. Las páginas (`/sierra-del-rincon`, `/cantabria`…) comparten los
 * mismos componentes y solo cambian estos textos, imágenes y zonas. Contacto personal por WhatsApp y formulario; la landing NO enlaza al alta.
 */

export const WHATSAPP_NUMBER = '34658603506';
export const PHONE_DISPLAY = '658 60 35 06';

export interface TerritoryLandingConfig {
  /** Identifica la landing de origen de los contactos (`source` del formulario): minúsculas, números y guiones. */
  leadSource: string;
  /** Mensaje ya escrito del WhatsApp. */
  whatsappMessage: string;
  heroEyebrow: string;
  heroTitle: string;
  heroAccent: string;
  heroIntro: string;
  heroIntroStrong: string;
  /** Foto de portada (null: se usa un fondo de color con paisaje dibujado hasta tener imagen). */
  heroImage: string | null;
  /** Zonas que se listan en la portada y al pie del contacto. */
  areasShort: string[];
  areasLong: string[];
  /** Opciones del desplegable del formulario y sus textos. */
  formAreas: string[];
  formAreaLabel: string;
  formAreaPlaceholder: string;
  formOtherLabel: string;
  formOtherQuestion: string;
  formOtherError: string;
  producesPlaceholder: string;
  whyTitle: string;
  whyIntro: string;
  whyImageAlt: string;
  doorAlt: string;
  doorTitle: string;
  doorText: string;
  producerAlt: string;
  /** Producto de ejemplo para la maqueta del móvil. */
  example: { name: string; tag: string; place: string; image: string };
  faqProducts: string;
  faqNew: string;
  metadataTitle: string;
  metadataDescription: string;
  ogTitle: string;
  ogDescription: string;
}

export const whatsappUrl = (c: TerritoryLandingConfig) => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(c.whatsappMessage)}`;

export const SIERRA_DEL_RINCON: TerritoryLandingConfig = {
  leadSource: 'sierra-del-rincon',
  whatsappMessage: 'Hola, soy productor/a de la Sierra del Rincón y me gustaría saber más sobre cómo vender mis productos en Origen.',
  heroEyebrow: 'Para productores de la Sierra del Rincón',
  heroTitle: 'Tu producto de la sierra,',
  heroAccent: 'en el escaparate de toda España',
  heroIntro:
    'Quiero ayudarte a que tus productos lleguen más allá de la Sierra del Rincón y a que consigas alguna venta extra, sin montar una web ni complicarte la vida.',
  heroIntroStrong: 'Te acompaño yo, personalmente, en cada paso.',
  heroImage: '/sierra-del-rincon/hero.webp',
  areasShort: ['Montejo', 'Prádena', 'La Hiruela', 'Horcajuelo', 'Puebla de la Sierra'],
  areasLong: ['Montejo de la Sierra', 'Prádena del Rincón', 'La Hiruela', 'Horcajuelo de la Sierra', 'Puebla de la Sierra'],
  formAreas: ['Montejo de la Sierra', 'Prádena del Rincón', 'La Hiruela', 'Horcajuelo de la Sierra', 'Puebla de la Sierra'],
  formAreaLabel: 'Pueblo',
  formAreaPlaceholder: 'Elige tu pueblo',
  formOtherLabel: 'Otro pueblo',
  formOtherQuestion: '¿Cuál es tu pueblo?',
  formOtherError: 'Escribe el nombre de tu pueblo',
  producesPlaceholder: 'Ej.: miel, queso de cabra y embutidos',
  whyTitle: 'Producís muy bien. Falta que os encuentren.',
  whyIntro:
    'En la Sierra del Rincón hay productos extraordinarios que poca gente conoce fuera de la zona. Origen es un sitio donde mostrarlos al público y, con un poco de suerte, vender algo más.',
  whyImageAlt: 'Manos de un productor sosteniendo un tarro de miel y un trozo de queso junto a una ventana con vistas a un pueblo de la sierra',
  doorAlt: 'Una mujer sonríe al recibir en la puerta de su casa una caja de cartón con miel, queso, manzanas y romero',
  doorTitle: 'Al otro lado, alguien abre una caja con lo que tú has hecho',
  doorText:
    'Tu miel, tu queso o tu fruta salen del pueblo y llegan a casa de quien los ha elegido, con tu nombre y tu historia detrás. Esa es la idea: que lo que haces con tanto cuidado llegue más lejos.',
  producerAlt: 'Un productor con boina sonríe en su huerto de manzanos con una caja de manzanas recién recogidas, con un pueblo de piedra al fondo',
  example: { name: 'Manzana de la Sierra del Rincón', tag: 'Sierra del Rincón', place: 'Montejo de la Sierra', image: '/sierra-del-rincon/manzana.webp' },
  faqProducts: 'Productos de la sierra: miel, quesos, embutidos, aceite, conservas, frutas y hortalizas, y todo lo que elaboráis. Si dudas si el tuyo encaja, pregúntame.',
  faqNew:
    'No te voy a prometer cifras. Origen es un canal nuevo y estamos arrancando con los primeros productores de la sierra: es una forma más de darte a conocer y de conseguir alguna venta extra, sin riesgo ni permanencia.',
  metadataTitle: 'Vende tus productos de la Sierra del Rincón en Origen',
  metadataDescription:
    'Un escaparate para los productores de la Sierra del Rincón: muestra tus productos a toda España y consigue ventas extra, con alta gratuita y acompañamiento personal por WhatsApp.',
  ogTitle: 'Productores de la Sierra del Rincón: vuestro escaparate en Origen',
  ogDescription: 'Alta gratuita, sin permanencia y con acompañamiento personal. Te ayudo a mostrar tus productos y a conseguir alguna venta extra.',
};

export const CANTABRIA: TerritoryLandingConfig = {
  leadSource: 'cantabria',
  whatsappMessage: 'Hola, soy productor/a de Cantabria y me gustaría saber más sobre cómo vender mis productos en Origen.',
  heroEyebrow: 'Para productores de toda Cantabria',
  heroTitle: 'Tu producto de Cantabria,',
  heroAccent: 'en el escaparate de toda España',
  heroIntro:
    'Quiero ayudarte a que tus productos lleguen más allá de tu valle, de tu puerto o de tu mercado y a que consigas ventas extra, sin montar una web ni complicarte la vida.',
  heroIntroStrong: 'Te acompaño yo, personalmente, en cada paso.',
  heroImage: '/sierra-del-rincon/plaza.webp',
  areasShort: ['Liébana', 'Valles Pasiegos', 'Saja-Nansa', 'Asón-Agüera', 'Campoo', 'Costa'],
  areasLong: ['Liébana', 'Valles Pasiegos', 'Saja-Nansa', 'Asón-Agüera', 'Campoo', 'Besaya', 'Costa y Trasmiera'],
  formAreas: ['Liébana', 'Valles Pasiegos', 'Saja-Nansa', 'Asón-Agüera', 'Campoo', 'Besaya', 'Costa y Trasmiera'],
  formAreaLabel: 'Comarca',
  formAreaPlaceholder: 'Elige tu comarca',
  formOtherLabel: 'Otra zona de Cantabria',
  formOtherQuestion: '¿De qué zona o pueblo eres?',
  formOtherError: 'Escribe tu zona o tu pueblo',
  producesPlaceholder: 'Ej.: quesos, conservas de anchoa, sobaos o miel',
  whyTitle: 'En Cantabria se produce muy bien. Falta que os encuentren.',
  whyIntro:
    'Entre el mar y la montaña hay productos extraordinarios que mucha gente fuera de Cantabria no conoce. Origen es un sitio donde mostrarlos al público de toda España y, con un poco de suerte, vender algo más.',
  whyImageAlt: 'Manos de un productor sosteniendo un tarro de miel y un trozo de queso junto a una ventana con vistas a un pueblo de montaña',
  doorAlt: 'Una mujer sonríe al recibir en la puerta de su casa una caja de cartón con miel, queso, manzanas y romero',
  doorTitle: 'Al otro lado, alguien abre una caja con lo que tú has hecho',
  doorText:
    'Tu queso, tus conservas o tu miel salen de Cantabria y llegan a casa de quien los ha elegido, con tu nombre y tu historia detrás. Esa es la idea: que lo que haces con tanto cuidado llegue más lejos.',
  producerAlt: 'Un productor con boina sonríe en su huerto de manzanos con una caja de manzanas recién recogidas, con un pueblo de piedra al fondo',
  example: { name: 'Manzana de Cantabria', tag: 'Cantabria', place: 'Potes', image: '/sierra-del-rincon/manzana.webp' },
  faqProducts:
    'Productos de Cantabria: quesos, anchoas y conservas, sobaos y quesadas, miel, embutidos, licores, frutas y hortalizas, y todo lo que elaboráis. Si dudas si el tuyo encaja, pregúntame.',
  faqNew:
    'No te voy a prometer cifras. Origen es un canal nuevo y estamos arrancando con los primeros productores: es una forma más de darte a conocer y de conseguir ventas extra, sin riesgo ni permanencia.',
  metadataTitle: 'Vende tus productos de Cantabria en Origen',
  metadataDescription:
    'Un escaparate para los productores de toda Cantabria: muestra tus productos a toda España y consigue ventas extra, con alta gratuita y acompañamiento personal por WhatsApp o correo.',
  ogTitle: 'Productores de Cantabria: vuestro escaparate en Origen',
  ogDescription: 'Alta gratuita, sin permanencia y con acompañamiento personal. Te ayudo a mostrar tus productos y a conseguir ventas extra.',
};
