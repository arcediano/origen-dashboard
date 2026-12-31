import '@testing-library/jest-dom';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { vi } from 'vitest';
import React, { type JSX } from 'react';
import { server } from './tests/mocks/server';

vi.mock('@arcediano/ux-library', () => {
	const passthrough = (tag: keyof JSX.IntrinsicElements) => {
		const Component = React.forwardRef<any, any>(({ children, ...props }, ref) =>
			React.createElement(tag, { ref, ...props }, children)
		);
		Component.displayName = `Mock(${tag})`;
		return Component;
	};

	const Button = passthrough('button');
	const Input = React.forwardRef<any, any>(({ label, error, id, ...props }, ref) =>
		React.createElement(
			'div',
			null,
			label ? React.createElement('label', { htmlFor: id }, label) : null,
			React.createElement('input', { ref, id, 'aria-invalid': error ? 'true' : undefined, ...props }),
			error ? React.createElement('div', { role: 'alert' }, error) : null
		)
	);
	Input.displayName = 'MockInput';
	const InputAffixField = React.forwardRef<any, any>(({ label, error, id, affixLeft: _affixLeft, affixRight: _affixRight, ...props }, ref) =>
		React.createElement(
			'div',
			null,
			label ? React.createElement('label', { htmlFor: id }, label) : null,
			React.createElement('input', { ref, id, 'aria-invalid': error ? 'true' : undefined, ...props }),
			error ? React.createElement('div', { role: 'alert' }, error) : null
		)
	);
	InputAffixField.displayName = 'MockInputAffixField';
	const Textarea = passthrough('textarea');
	const Label = passthrough('label');
	const Badge = passthrough('span');
	const Card = passthrough('div');
	const CardContent = passthrough('div');
	const CardHeader = passthrough('div');
	const CardTitle = passthrough('h3');
	const CardDescription = passthrough('p');
	const CardFooter = passthrough('div');
	const Separator = passthrough('hr');
	// Igual que la librería real: la variante de error es role="alert" (asertiva) y el resto role="status".
	const Alert = React.forwardRef<any, any>(({ children, variant, dismissible: _d, onDismiss: _o, trailing: _t, ...props }, ref) =>
		React.createElement('div', { ref, role: variant === 'error' ? 'alert' : 'status', ...props }, children)
	);
	Alert.displayName = 'MockAlert';
	const AlertTitle = passthrough('h4');
	const AlertDescription = passthrough('p');
	const Dialog = passthrough('div');
	const DialogContent = passthrough('div');
	const DialogHeader = passthrough('div');
	const DialogTitle = passthrough('h2');
	const DialogDescription = passthrough('p');
	const DialogFooter = passthrough('div');
	const DialogClose = passthrough('button');
	const Avatar = passthrough('div');
	const AvatarImage = passthrough('img');
	const AvatarFallback = passthrough('span');
	// Mock fiel al contrato real de Progress (ver dist/index.js del paquete):
	// con `label`/`showLabel` pinta una fila con el texto visible del label y,
	// si `showLabel`, el porcentaje -- nunca un <progress> nativo, que solo
	// admite `label` como atributo crudo, invisible para el usuario y para
	// cualquier test que busque ese texto (hallazgo del humano, 2026-11-05:
	// el passthrough genérico dejaba "Paso X de Y" como atributo DOM, no como
	// texto, así que ningún test podía encontrarlo).
	const Progress = React.forwardRef<any, any>(({ value = 0, max = 100, showLabel, label, ...props }, ref) => {
		const safeMax = max > 0 ? max : 100;
		const percentage = Math.min(Math.max((value / safeMax) * 100, 0), 100);
		return React.createElement(
			'div',
			{ ref, role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': safeMax, 'aria-valuenow': value, ...props },
			(showLabel || label)
				? React.createElement(
					'div',
					null,
					label ? React.createElement('span', null, label) : null,
					showLabel ? React.createElement('span', null, `${Math.round(percentage)}%`) : null,
				)
				: null,
		);
	});
	Progress.displayName = 'Progress';
	// Mock fiel al contrato real de Toggle (ver dist/index.js del paquete):
	// es un <button type="button" aria-pressed> -- nunca un role="checkbox"/
	// "switch" -- que traduce checked/onCheckedChange (o pressed/onPressedChange)
	// a aria-pressed. El passthrough genérico dejaba `checked`/`onCheckedChange`
	// como atributos DOM crudos (warnings de React) sin ningún aria-pressed real.
	const Toggle = React.forwardRef<any, any>(
		({ children, checked, defaultChecked, onCheckedChange, pressed, defaultPressed, onPressedChange, disabled, loading, onClick, ...props }, ref) => {
			const isPressed = pressed ?? checked ?? defaultPressed ?? defaultChecked ?? false;
			return React.createElement(
				'button',
				{
					ref,
					type: 'button',
					'aria-pressed': isPressed,
					disabled: disabled || loading,
					onClick: (event: any) => {
						onClick?.(event);
						if (event.defaultPrevented || disabled || loading) return;
						onPressedChange?.(!isPressed);
						onCheckedChange?.(!isPressed);
					},
					...props,
				},
				children,
			);
		},
	);
	Toggle.displayName = 'Toggle';
	const Tooltip = passthrough('div');
	const ProductImage = passthrough('img');

	const Checkbox = React.forwardRef<any, any>(({ children, ...props }, ref) =>
		React.createElement('input', { ref, type: 'checkbox', ...props }, children)
	);
	Checkbox.displayName = 'MockCheckbox';

	const CheckboxWithLabel = ({ id, label, checked, defaultChecked, onCheckedChange, onChange, ...props }: any) => {
		const [internalChecked, setInternalChecked] = React.useState(Boolean(defaultChecked));
		const resolvedChecked = checked ?? internalChecked;

		const handleChange = (event: any) => {
			const nextChecked = Boolean(event?.target?.checked);
			if (checked === undefined) {
				setInternalChecked(nextChecked);
			}
			if (typeof onCheckedChange === 'function') {
				onCheckedChange(nextChecked);
			}
			if (typeof onChange === 'function') {
				onChange(event);
			}
		};

		return React.createElement(
			'label',
			{ htmlFor: id },
			React.createElement('input', { id, type: 'checkbox', checked: resolvedChecked, onChange: handleChange, ...props }),
			label
		);
	};

	const Select = passthrough('select');
	const SelectTrigger = passthrough('button');
	const SelectValue = passthrough('span');
	const SelectContent = passthrough('div');
	const SelectItem = passthrough('option');

	const Tabs = passthrough('div');
	const TabsList = passthrough('div');
	const TabsTrigger = passthrough('button');
	const TabsContent = passthrough('div');

	const Table = passthrough('table');
	const Pagination = passthrough('nav');
	const TagsInput = passthrough('input');
	const StatusBadge = passthrough('span');

	// Añadidos (2026-09-14) — exports usados en src/ que faltaban en este mock
	// manual, encontrados al auditar la deuda de tests preexistente (ver
	// claude-agile/proyectos/origen-dashboard/tareas-completadas.md). Mismo
	// patrón `passthrough`/`forwardRef` ya usado arriba — solo necesitan no
	// romper el árbol de render, no replicar el comportamiento visual real.
	const ActionBar = passthrough('div');
	const ActiveFilterChips = passthrough('div');
	const AuthFooter = passthrough('div');
	const CardIconHeader = passthrough('div');
	const ConfirmDialog = passthrough('div');
	const CurrencyInput = passthrough('input');
	const DateInput = passthrough('input');
	const DialogTrigger = passthrough('button');
	const EmptyState = passthrough('div');
	// AccordionCard real: cabecera con título/descripción y contenido en el DOM aunque esté plegado.
	const AccordionCard = ({ title, description, icon: _icon, badge, defaultExpanded: _d, state: _s, expanded: _e, onToggle: _t, children, ...props }: any) =>
		React.createElement('div', props, React.createElement('h3', null, title), description ? React.createElement('p', null, description) : null, badge ?? null, React.createElement('div', null, children));
	const FilterBottomSheet = passthrough('div');
	const FilterPanel = passthrough('div');
	const FilterToolbar = passthrough('div');
	const MobileCardList = passthrough('div');
	const MobilePullRefresh = passthrough('div');
	const MobileScrollSlider = passthrough('div');
	const MobileTopBar = passthrough('div');
	// Mock fiel al contrato real de NotificationCard (ver dist/index.js del
	// paquete): título/descripción como texto visible, y un botón "Marcar
	// como leída" solo cuando !compact && !read && hay onMarkAsRead -- antes
	// era un passthrough genérico que no renderizaba ningún texto/hijo real
	// (notification se pasaba como atributo DOM plano), así que ningún test
	// que buscara el título o el botón podía encontrar nada.
	const NotificationCard = ({ notification, onMarkAsRead, compact }: any) => {
		const { id, title, description, read } = notification;
		const showMarkAsRead = !compact && !read && !!onMarkAsRead;
		return React.createElement(
			'div',
			{ role: 'listitem' },
			React.createElement('p', null, title),
			React.createElement('p', null, description),
			showMarkAsRead
				? React.createElement('button', {
					type: 'button',
					'aria-label': 'Marcar como leída',
					onClick: (event: any) => {
						event.stopPropagation();
						onMarkAsRead(id);
					},
				})
				: null,
		);
	};
	NotificationCard.displayName = 'NotificationCard';
	const NotificationCardSkeleton = passthrough('div');
	const PageError = passthrough('div');
	const PageHeader = passthrough('div');
	const PageLoader = passthrough('div');
	const Stepper = ({ steps = [], currentStep = 0 }: any) =>
		React.createElement(
			'ol',
			{ 'data-testid': 'stepper-mock' },
			steps.map((st: any, i: number) =>
				React.createElement('li', { key: st.id, 'aria-current': i === currentStep ? 'step' : undefined, 'data-status': st.status }, `${st.title}${st.description ? ` · ${st.description}` : ''}`),
			),
		);
	const PasswordStrengthIndicator = passthrough('div');
	const PercentageInput = passthrough('input');
	const QuantitySelector = passthrough('div');
	const ReviewSummary = passthrough('div');
	const RichTextEditor = passthrough('div');
	const ScrollChipFilter = passthrough('div');
	const SearchInput = passthrough('input');
	const SelectableCard = passthrough('div');
	const Sheet = passthrough('div');
	const SheetContent = passthrough('div');
	const SheetHeader = passthrough('div');
	const SheetTitle = passthrough('h2');
	const Spinner = passthrough('div');
	const StarRating = passthrough('div');
	const StatCard = passthrough('div');
	const StatGrid = passthrough('div');
	const StatHighlightCard = passthrough('div');
	const SwipeableRow = passthrough('div');
	// Mismo contrato que el real: un valor (type="single", pulsar el activo lo desmarca) o varios, con aria-pressed.
	const ToggleGroupContext = React.createContext<{
		type: string;
		value: string[];
		toggle: (v: string) => void;
	} | null>(null);
	const ToggleGroup = React.forwardRef<any, any>(
		({ children, type = 'single', value, defaultValue, onValueChange, variant: _variant, size: _size, ...props }, ref) => {
			const [inner, setInner] = React.useState<string | string[]>(defaultValue ?? (type === 'single' ? '' : []));
			const current = value !== undefined ? value : inner;
			const list = Array.isArray(current) ? current : [current].filter(Boolean);
			const toggle = (v: string) => {
				const next =
					type === 'single' ? (list[0] === v ? '' : v) : list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
				if (value === undefined) setInner(next);
				onValueChange?.(next);
			};
			return React.createElement(
				ToggleGroupContext.Provider,
				{ value: { type, value: list, toggle } },
				React.createElement('div', { ref, role: 'group', ...props }, children)
			);
		}
	);
	ToggleGroup.displayName = 'MockToggleGroup';
	const ToggleGroupItem = React.forwardRef<any, any>(
		({ children, value, variant: _variant, size: _size, onClick, ...props }, ref) => {
			const ctx = React.useContext(ToggleGroupContext);
			const pressed = ctx ? ctx.value.includes(value) : false;
			return React.createElement(
				'button',
				{
					ref,
					type: 'button',
					'aria-pressed': pressed,
					...props,
					onClick: (event: any) => {
						onClick?.(event);
						if (!event?.defaultPrevented && !props.disabled) ctx?.toggle(value);
					},
				},
				children
			);
		}
	);
	ToggleGroupItem.displayName = 'MockToggleGroupItem';

	// Mismo contrato que el real: un solo valor seleccionado (role="radiogroup"); cada item es un radio con
	// su <label> asociada (etiqueta + descripción), así que getByLabelText/getByRole('radio') funcionan.
	const RadioGroupContext = React.createContext<{ value?: string; onChange: (v: string) => void } | null>(null);
	const RadioGroup = React.forwardRef<any, any>(
		({ children, value, defaultValue, onValueChange, ...props }, ref) => {
			const [inner, setInner] = React.useState<string | undefined>(defaultValue);
			const current = value !== undefined ? value : inner;
			const onChange = (v: string) => {
				if (value === undefined) setInner(v);
				onValueChange?.(v);
			};
			return React.createElement(
				RadioGroupContext.Provider,
				{ value: { value: current, onChange } },
				React.createElement('div', { ref, role: 'radiogroup', ...props }, children)
			);
		}
	);
	RadioGroup.displayName = 'MockRadioGroup';
	const RadioGroupItem = React.forwardRef<any, any>(({ id, value, label, description, disabled, ...props }, ref) => {
		const ctx = React.useContext(RadioGroupContext);
		return React.createElement(
			'div',
			null,
			React.createElement('input', {
				ref,
				id,
				type: 'radio',
				value,
				disabled,
				checked: ctx?.value === value,
				onChange: () => ctx?.onChange(value),
				...props,
			}),
			React.createElement('label', { htmlFor: id }, label, description ? React.createElement('span', null, description) : null)
		);
	});
	RadioGroupItem.displayName = 'MockRadioGroupItem';

	// Mismo patrón que Checkbox (arriba): no traduce onCheckedChange -> onChange,
	// solo evita que el render explote.
	const Switch = React.forwardRef<any, any>(({ children, ...props }, ref) =>
		React.createElement('input', { ref, type: 'checkbox', ...props }, children)
	);
	Switch.displayName = 'MockSwitch';

	// Hook (no componente) — asume escritorio por defecto; ningún test actual
	// depende de la rama móvil de este hook a través del mock global.
	const useIsMobile = () => false;

	// Utilidades puras de app-shell-padding.ts — misma fórmula de fallback que
	// el código real (safe-area-inset-bottom), sin replicar la tabla estática
	// de clases pre-generadas (solo importa para el JIT de Tailwind en build
	// real, no para lo que estos tests verifican).
	const NAV_HEIGHT_MOBILE_DASHBOARD = 88;
	const appShellSafeAreaOffset = (base: number, extra = 0) =>
		`calc(${base + extra}px+env(safe-area-inset-bottom,0px))`;
	const appShellPaddingClass = (base: number, extra = 0) =>
		`pb-[${appShellSafeAreaOffset(base, extra)}]`;
	const appShellBottomOffsetClass = (base: number, extra = 0) =>
		`bottom-[${appShellSafeAreaOffset(base, extra)}]`;

	const toast = vi.fn();

	return {
		Button,
		Input,
		InputAffixField,
		Textarea,
		Label,
		Badge,
		Card,
		CardContent,
		CardHeader,
		CardTitle,
		CardDescription,
		CardFooter,
		Separator,
		Alert,
		AlertTitle,
		AlertDescription,
		Dialog,
		DialogContent,
		DialogHeader,
		DialogTitle,
		DialogDescription,
		DialogFooter,
		DialogClose,
		Avatar,
		AvatarImage,
		AvatarFallback,
		Progress,
		Toggle,
		Tooltip,
		ProductImage,
		Checkbox,
		CheckboxWithLabel,
		Select,
		SelectTrigger,
		SelectValue,
		SelectContent,
		SelectItem,
		Tabs,
		TabsList,
		TabsTrigger,
		TabsContent,
		Table,
		Pagination,
		TagsInput,
		StatusBadge,
		buttonVariants: () => '',
		ActionBar,
		ActiveFilterChips,
		AuthFooter,
		CardIconHeader,
		ConfirmDialog,
		CurrencyInput,
		DateInput,
		DialogTrigger,
		EmptyState,
		AccordionCard,
		FilterBottomSheet,
		FilterPanel,
		FilterToolbar,
		MobileCardList,
		MobilePullRefresh,
		MobileScrollSlider,
		MobileTopBar,
		NotificationCard,
		NotificationCardSkeleton,
		PageError,
		PageHeader,
		PageLoader,
		Stepper,
		PasswordStrengthIndicator,
		PercentageInput,
		QuantitySelector,
		ReviewSummary,
		RichTextEditor,
		ScrollChipFilter,
		SearchInput,
		SelectableCard,
		Sheet,
		SheetContent,
		SheetHeader,
		SheetTitle,
		Spinner,
		StarRating,
		StatCard,
		StatGrid,
		StatHighlightCard,
		SwipeableRow,
		Switch,
		RadioGroup,
		RadioGroupItem,
		ToggleGroup,
		ToggleGroupItem,
		useIsMobile,
		NAV_HEIGHT_MOBILE_DASHBOARD,
		appShellPaddingClass,
		appShellBottomOffsetClass,
		toast,
	};
});

// Start MSW server before all tests
beforeAll(() => server.listen({ onUnhandledRequest: 'warn' }));

// Reset handlers after each test to avoid test pollution
afterEach(() => server.resetHandlers());

// Clean up after all tests
afterAll(() => server.close());

// happy-dom rechaza `Animation.finished` con AbortError al cancelar una animación; `motion` cancela
// animaciones al desmontar y nadie escucha esa promesa, lo que vitest cuenta como «Unhandled Rejection»
// (16 falsos errores y código de salida ≠ 0). Se marca como gestionada antes de cancelar.
if (typeof Animation !== 'undefined') {
	const originalCancel = Animation.prototype.cancel;
	Animation.prototype.cancel = function cancel(this: Animation) {
		try {
			void this.finished?.catch(() => undefined);
		} catch {
			/* sin promesa finished: nada que silenciar */
		}
		return originalCancel.call(this);
	};
}
