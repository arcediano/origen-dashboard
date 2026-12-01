/** Contacto y enlaces de la landing de captación de la Sierra del Rincón. */
export const WHATSAPP_NUMBER = '34658603506';
export const PHONE_DISPLAY = '658 60 35 06';

const MESSAGE =
  'Hola, soy productor/a de la Sierra del Rincón y me gustaría saber más sobre cómo vender mis productos en Origen.';

export const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(MESSAGE)}`;

/** El alta es la misma de siempre (`/auth/register`); `origen` solo marca de dónde viene el productor. */
export const REGISTER_URL = '/auth/register?origen=sierra-del-rincon';

export const MUNICIPALITIES = ['Montejo de la Sierra', 'Prádena del Rincón', 'La Hiruela', 'Horcajuelo de la Sierra', 'Puebla de la Sierra'];

export const MUNICIPALITIES_SHORT = ['Montejo', 'Prádena', 'La Hiruela', 'Horcajuelo', 'Puebla de la Sierra'];
