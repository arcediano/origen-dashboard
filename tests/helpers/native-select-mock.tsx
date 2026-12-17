import React from 'react';

/**
 * El mock global de `Select` (vitest.setup.ts) no admite `onValueChange`. Con este se comporta como un
 * <select> nativo: el id del SelectTrigger pasa al <select> y las opciones salen de los SelectItem.
 * Uso: vi.mock('@arcediano/ux-library', async (orig) => (await import('<ruta>/native-select-mock')).withNativeSelect(await orig()))
 */
export function withNativeSelect<T extends Record<string, unknown>>(base: T): T {
  const SelectTrigger = (_: { id?: string; children?: React.ReactNode }) => null;
  const SelectItem = (_: { value: string; children?: React.ReactNode }) => null;
  const SelectValue = () => null;
  const SelectContent = (_: { children?: React.ReactNode }) => null;
  const Select = ({ value, onValueChange, disabled, children }: { value?: string; onValueChange?: (v: string) => void; disabled?: boolean; children?: React.ReactNode }) => {
    let id: string | undefined;
    const options: { value: string; label: React.ReactNode }[] = [];
    const walk = (nodes: React.ReactNode) =>
      React.Children.forEach(nodes, (c) => {
        if (!React.isValidElement(c)) return;
        const props = c.props as { id?: string; value?: string; children?: React.ReactNode };
        if (c.type === SelectTrigger) id = props.id;
        else if (c.type === SelectItem) options.push({ value: props.value ?? '', label: props.children });
        else walk(props.children);
      });
    walk(children);
    return (
      <select id={id} value={value ?? ''} disabled={disabled} onChange={(e) => onValueChange?.(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    );
  };
  return { ...base, Select, SelectTrigger, SelectItem, SelectValue, SelectContent };
}
