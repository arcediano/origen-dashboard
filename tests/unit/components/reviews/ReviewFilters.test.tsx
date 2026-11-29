/**
 * @file ReviewFilters.test.tsx
 * Filtros de reseñas (petición del humano, 2026-11-29): búsqueda, "Filtros" y "Ordenar" en UNA línea (barra en modo
 * `compact`), y el estado/valoración como `Select`, no como lista de chips.
 *
 * `@arcediano/ux-library` se mockea (mismo patrón que ProductFilters.test.tsx): el alias de vitest resuelve al paquete
 * publicado, no al código local.
 */

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { ReviewFilters } from '@/app/dashboard/reviews/components/ReviewFilters';

vi.mock('@arcediano/ux-library', () => ({
  FilterToolbar: ({
    compact,
    activeFilterCount,
    onOpenFilters,
    actions,
  }: {
    compact?: boolean;
    activeFilterCount?: number;
    onOpenFilters?: () => void;
    actions?: React.ReactNode;
  }) => (
    <div data-testid="toolbar" data-compact={String(!!compact)}>
      <input aria-label="Buscar reseñas" />
      <button type="button" onClick={onOpenFilters} aria-label={`Filtros (${activeFilterCount ?? 0})`}>
        Filtros
      </button>
      {actions}
    </div>
  ),
  FilterBottomSheet: ({ open, title, children }: { open: boolean; title?: string; children?: React.ReactNode }) =>
    open ? <div role="dialog" aria-label={title}>{children}</div> : null,
  Sheet: ({ open, children }: { open: boolean; children?: React.ReactNode }) =>
    open ? <div role="dialog" aria-label="Filtros">{children}</div> : null,
  SheetContent: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  useIsMobile: () => false,
  ActiveFilterChips: ({ chips }: { chips: Array<{ id: string; label: string }> }) => (
    <div data-testid="active-chips">{chips.map((c) => <span key={c.id}>{c.label}</span>)}</div>
  ),
  // Select: expone sus opciones para poder elegir una; lo importante es que SEA un Select (no chips).
  Select: ({
    label,
    items,
    onValueChange,
  }: {
    label?: string;
    items?: Array<{ value: string; label: string }>;
    onValueChange?: (v: string) => void;
  }) => (
    <div data-testid={`select-${label}`}>
      <span>{label}</span>
      {items?.map((i) => (
        <button key={i.value} type="button" onClick={() => onValueChange?.(i.value)}>
          {i.label}
        </button>
      ))}
    </div>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: () => null,
  SelectItem: () => null,
  Switch: ({ checked, onCheckedChange, ...rest }: { checked?: boolean; onCheckedChange?: (v: boolean) => void }) => (
    <input type="checkbox" checked={!!checked} onChange={(e) => onCheckedChange?.(e.target.checked)} {...rest} />
  ),
}));

const base = {
  filters: {},
  onFilterChange: vi.fn(),
  onClearFilters: vi.fn(),
  sortBy: '' as const,
  onSortChange: vi.fn(),
  totalReviews: 7,
};

describe('ReviewFilters', () => {
  it('búsqueda, "Filtros" y "Ordenar" van juntos en la barra compacta (una sola línea)', () => {
    render(<ReviewFilters {...base} />);
    const toolbar = screen.getByTestId('toolbar');
    expect(toolbar.getAttribute('data-compact')).toBe('true');
    expect(within(toolbar).getByLabelText('Buscar reseñas')).toBeTruthy();
    expect(within(toolbar).getByRole('button', { name: /Filtros/ })).toBeTruthy();
    expect(within(toolbar).getByRole('button', { name: 'Ordenar' })).toBeTruthy();
  });

  it('el panel de filtros usa Select para Estado y Valoración (no una lista de chips)', () => {
    render(<ReviewFilters {...base} />);
    fireEvent.click(screen.getByRole('button', { name: /Filtros/ }));
    const panel = screen.getByRole('dialog', { name: 'Filtros' });
    expect(within(panel).getByTestId('select-Estado')).toBeTruthy();
    expect(within(panel).getByTestId('select-Valoración')).toBeTruthy();
    expect(within(panel).getByRole('checkbox', { name: 'Solo compras verificadas' })).toBeTruthy();
  });

  it('"Ver N reseñas" aplica el borrador completo (estado, valoración y opciones)', () => {
    const onFilterChange = vi.fn();
    render(<ReviewFilters {...base} onFilterChange={onFilterChange} />);
    fireEvent.click(screen.getByRole('button', { name: /Filtros/ }));
    const panel = screen.getByRole('dialog', { name: 'Filtros' });
    fireEvent.click(within(within(panel).getByTestId('select-Estado')).getByRole('button', { name: 'Pendientes' }));
    fireEvent.click(within(within(panel).getByTestId('select-Valoración')).getByRole('button', { name: '★ 4' }));
    fireEvent.click(within(panel).getByRole('checkbox', { name: 'Solo con respuesta' }));
    fireEvent.click(within(panel).getByRole('button', { name: 'Ver 7 reseñas' }));
    expect(onFilterChange).toHaveBeenCalledWith({
      status: 'pending',
      rating: 4,
      verifiedOnly: undefined,
      hasResponse: true,
      hasImages: undefined,
    });
    expect(screen.queryByRole('dialog', { name: 'Filtros' })).toBeNull();
  });

  it('"Ordenar" abre su propia hoja y al elegir llama a onSortChange y se cierra', () => {
    const onSortChange = vi.fn();
    render(<ReviewFilters {...base} onSortChange={onSortChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ordenar' }));
    const sheet = screen.getByRole('dialog', { name: 'Ordenar por' });
    expect(within(sheet).getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Por defecto',
      'Más recientes',
      'Más antiguas',
      'Mejor valoradas',
      'Peor valoradas',
      'Más útiles',
    ]);
    fireEvent.click(within(sheet).getByRole('button', { name: 'Mejor valoradas' }));
    expect(onSortChange).toHaveBeenCalledWith('rating-desc');
    expect(screen.queryByRole('dialog', { name: 'Ordenar por' })).toBeNull();
  });

  it('el orden no cuenta como filtro activo y los filtros activos salen como chips', () => {
    render(
      <ReviewFilters {...base} sortBy="helpful" filters={{ status: 'approved', rating: 5, verifiedOnly: true }} />,
    );
    expect(screen.getByRole('button', { name: 'Filtros (3)' })).toBeTruthy();
    const chips = screen.getByTestId('active-chips');
    expect(chips.textContent).toContain('Aprobadas');
    expect(chips.textContent).toContain('★ 5');
    expect(chips.textContent).toContain('Verificadas');
    expect(screen.getByRole('button', { name: 'Ordenar (Más útiles)' })).toBeTruthy();
  });
});
