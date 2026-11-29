/** Lleva al formulario de registro de la landing (`#registration-form`) con scroll suave. */
export function scrollToRegistration(): void {
  document.getElementById('registration-form')?.scrollIntoView({ behavior: 'smooth' });
}
