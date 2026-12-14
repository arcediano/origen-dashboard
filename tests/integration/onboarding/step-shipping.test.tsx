/**
 * Paso 3 (envíos): la UI se adapta a la cobertura de Origen para el CP del negocio.
 */
import { describe, it, expect, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { render, screen } from '../../helpers/render';
import { EnhancedStep3Shipping } from '@/components/features/onboarding/components/steps/step-shipping';
import { INITIAL_FORM_DATA, type ShippingCoverage, type ShippingData } from '@/lib/onboarding/types';

vi.unmock('@arcediano/ux-library');

const covered: ShippingCoverage = {
  status: 'COVERED', postalCode: '41001', canDelegate: true,
  pickupRoute: { id: 'r1', name: 'Ruta Sevilla', warehouseName: 'Almacén Norte' }, currentChoice: null,
};
const notCovered: ShippingCoverage = { status: 'NOT_COVERED', postalCode: '99999', canDelegate: false, reason: 'Sin ruta para 99999', pickupRoute: null, currentChoice: null };
const missing: ShippingCoverage = { status: 'MISSING_POSTAL_CODE', postalCode: null, canDelegate: false, pickupRoute: null, currentChoice: null };

function Harness({ coverage, initial, onGoToStep = vi.fn(), loading = false, error = false }: {
  coverage: ShippingCoverage | null; initial?: Partial<ShippingData>; onGoToStep?: (n: number) => void; loading?: boolean; error?: boolean;
}) {
  const [data, setData] = React.useState<ShippingData>({ ...INITIAL_FORM_DATA.step3, ...initial });
  return (
    <>
      <EnhancedStep3Shipping data={data} onChange={setData} coverage={coverage} coverageLoading={loading} coverageError={error}
        onRetryCoverage={vi.fn()} onGoToStep={onGoToStep} />
      <output data-testid="choice">{data.deliveryChoice ?? 'none'}</output>
    </>
  );
}

describe('EnhancedStep3Shipping — cobertura', () => {
  it('COVERED: ofrece delegar (recomendado) o gestionarlo; al delegar muestra la ruta y oculta los métodos de envío', async () => {
    const user = userEvent.setup();
    render(<Harness coverage={covered} />);
    expect(screen.getByRole('button', { name: /delegar en origen \(recomendado\)/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /tus métodos de envío/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /delegar en origen/i }));
    expect(screen.getByTestId('choice')).toHaveTextContent('delegated');
    expect(screen.getByTestId('pickup-route')).toHaveTextContent('Ruta Sevilla');
    expect(screen.getByTestId('pickup-route')).toHaveTextContent('Almacén Norte');
    expect(screen.queryByRole('heading', { name: /tus métodos de envío/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /lo gestiono yo/i }));
    expect(screen.getByRole('heading', { name: /tus métodos de envío/i })).toBeInTheDocument();
  });

  it('sin logística de Origen: «Delegar» visible pero deshabilitado, solo "Lo gestiono yo" y se fija la elección', () => {
    render(<Harness coverage={notCovered} initial={{ deliveryChoice: 'delegated' }} />);
    expect(screen.getByText(/de momento origen no ofrece logística propia/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /delegar en origen/i })).toBeDisabled();
    expect(screen.getByTestId('choice')).toHaveTextContent('own');
    expect(screen.getByRole('heading', { name: /tus métodos de envío/i })).toBeInTheDocument();
  });

  it('MISSING_POSTAL_CODE: avisa y lleva al paso 1', async () => {
    const user = userEvent.setup();
    const onGoToStep = vi.fn();
    render(<Harness coverage={missing} onGoToStep={onGoToStep} />);
    expect(screen.getByText(/completa primero la ubicación/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /ir a ubicación/i }));
    expect(onGoToStep).toHaveBeenCalledWith(1);
  });

  it('cargando y error', () => {
    const { unmount } = render(<Harness coverage={null} loading />);
    expect(screen.getByRole('status', { name: /comprobando cobertura/i })).toBeInTheDocument();
    unmount();
    render(<Harness coverage={null} error />);
    expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument();
  });

  it('no existe la opción "Recogida en local" ni métodos por defecto', async () => {
    const user = userEvent.setup();
    render(<Harness coverage={notCovered} />);
    expect(screen.queryByText(/recogida en local/i)).not.toBeInTheDocument();
    expect(screen.getByText(/aún no has añadido ningún método/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /añadir método de envío/i }));
    expect(screen.getByLabelText('Nombre')).toHaveValue('');
  });
});

describe('EnhancedStep3Shipping — métodos de envío y envío gratuito', () => {
  const own: Partial<ShippingData> = { deliveryChoice: 'own' };

  it('un método de envío nuevo no se puede añadir con los campos vacíos ni sin importe; solo entra en la lista al completarlo', async () => {
    const user = userEvent.setup();
    render(<Harness coverage={notCovered} initial={own} />);
    await user.click(screen.getByRole('button', { name: 'Añadir método de envío' }));
    const confirm = screen.getByRole('button', { name: 'Añadir este método de envío' });
    expect(confirm).toBeDisabled();
    // Aún no hay nada en la lista: el vacío no se ha guardado
    expect(screen.queryByText('Sin nombre')).not.toBeInTheDocument();

    await user.type(screen.getByLabelText('Nombre'), 'Envío estándar');
    await user.type(screen.getByLabelText('Descripción'), 'Entrega en 2-3 días');
    await user.type(screen.getByLabelText('Plazo estimado'), '3');
    expect(confirm).toBeDisabled(); // falta el importe
    await user.type(screen.getByLabelText('Precio'), '4.5');
    expect(confirm).toBeEnabled();
    await user.click(confirm);
    expect(screen.getByRole('heading', { name: 'Envío estándar' })).toBeInTheDocument();
    expect(screen.getByText('4.50 €')).toBeInTheDocument();
  });

  it('descartar un método nuevo no deja nada en la lista', async () => {
    const user = userEvent.setup();
    render(<Harness coverage={notCovered} initial={own} />);
    await user.click(screen.getByRole('button', { name: 'Añadir método de envío' }));
    await user.type(screen.getByLabelText('Nombre'), 'A medias');
    await user.click(screen.getByRole('button', { name: 'Descartar el nuevo método de envío' }));
    expect(screen.queryByText('A medias')).not.toBeInTheDocument();
    expect(screen.getByText(/Aún no has añadido ningún método de envío/)).toBeInTheDocument();
  });

  it('el envío gratuito usa tarjetas seleccionables de la librería y el importe solo aparece con «a partir de un importe»', async () => {
    const user = userEvent.setup();
    render(<Harness coverage={notCovered} initial={own} />);
    const group = screen.getByRole('radiogroup', { name: 'Envío gratuito' });
    expect(group).toBeInTheDocument();
    expect(screen.queryByLabelText(/Importe a partir del cual/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Envío gratuito a partir de un importe/ }));
    expect(screen.getByLabelText(/Importe a partir del cual/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Envío siempre gratuito/ }));
    expect(screen.queryByLabelText(/Importe a partir del cual/)).not.toBeInTheDocument();
  });
});
