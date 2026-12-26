'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { FORM_STEPS } from '@/types/product';

export type FormStepDef = (typeof FORM_STEPS)[number];

/**
 * Pasos visibles del formulario de producto. El paso «Información nutricional» se quita cuando no tiene sentido
 * (cosmética, que no es alimento, y aguas, que están exentas de todo): así el productor no ve un paso vacío.
 */
export function getVisibleFormSteps(hideNutritional: boolean): readonly FormStepDef[] {
  return hideNutritional ? FORM_STEPS.filter((s) => s.id !== 'nutritional') : FORM_STEPS;
}

const FormStepsContext = createContext<readonly FormStepDef[]>(FORM_STEPS);

export function FormStepsProvider({ steps, children }: { steps: readonly FormStepDef[]; children: ReactNode }) {
  return <FormStepsContext.Provider value={steps}>{children}</FormStepsContext.Provider>;
}

/** Pasos visibles y utilidades para el badge «Paso X de N» (sin contar los pasos ocultos). */
export function useFormSteps() {
  const steps = useContext(FormStepsContext);
  return {
    steps,
    total: steps.length,
    position: (id: string) => steps.findIndex((s) => s.id === id) + 1,
  };
}
