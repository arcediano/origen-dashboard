/**
 * @component StepNutritional
 * @description Información nutricional
 */

'use client';

import { StepShell } from './StepShell';
import { Button, Input, Badge, Alert, AlertTitle, AlertDescription, CheckboxWithLabel } from '@arcediano/ux-library';
import {
  Card, CardHeader, CardTitle, CardContent,
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
  Checkbox,
  Textarea,
  Label,
  Tabs, TabsList, TabsTrigger, TabsContent,
} from '@arcediano/ux-library';
import { Tooltip } from '@arcediano/ux-library';
import { NO_SPECIAL_STORAGE } from '@/lib/products/storage';
import {
  FlaskConical,
  CheckCircle,
  Sparkles,
  AlertCircle,
  Scale,
  Droplet,
  Wheat,
  Bean,
  Leaf,
  Sprout,
  Beef,
  Milk,
  Egg,
  Fish,
  Shell,
  Nut,
  Zap,
  Flame,
  Clock,
  Package,
  X,
  Award,
  AlertTriangle,
  FileText,
  Heart,
  Ban,
  Info
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ALLERGENS } from '@/types/product';
import { useFormSteps } from '../form-steps-context';
import { motion, AnimatePresence } from 'framer-motion';
import { useState, useCallback, useEffect } from 'react';
import type { NutritionalInfo, NutritionalExemption } from '@/types/product';
import { SENSITIVE_FIELD_LABELS } from '@/lib/constants/sensitiveFields';
interface StepNutritionalProps {
  nutritionalInfo?: NutritionalInfo;
  onNestedChange: (section: string, field: string, value: any) => void;
  /** Exención de información nutricional e ingredientes (agua). Sin `onExemptionChange` (p. ej. dentro del onboarding con IA) no se ofrece. */
  nutritionalExemption?: NutritionalExemption | null;
  onExemptionChange?: (value: NutritionalExemption | null) => void;
  /** La exención la ha deducido el sistema por el nombre del producto: no se pide marcarla ni se puede quitar. */
  exemptionDetected?: boolean;
  /** La tabla nutricional es opcional para este producto (anexo V del Reglamento 1169/2011): conservación, alérgenos e ingredientes se siguen pidiendo. */
  tableOptional?: boolean;
  /** El producto no es alimento (cosmética): no lleva información nutricional, ingredientes ni conservación alimentaria. */
  notApplicable?: boolean;
  /** Lo que falta para completar este paso (mensajes concretos). */
  missingItems?: string[];
  /** Nombre del producto: se usa como único ingrediente cuando el productor marca «un solo ingrediente». */
  productName?: string;
  completed?: boolean;
  /** Dentro de la pantalla de revisión del onboarding con IA: sin tarjeta ni cabecera propias. */
  embedded?: boolean;
  isPublishedProduct?: boolean;
}

// Helper para renderizar indicador de campo sensible
function SensitiveFieldIndicator({ fieldName }: { fieldName: string }) {
  const labels = SENSITIVE_FIELD_LABELS[fieldName];
  if (!labels) return null;

  return (
    <Tooltip
      content="Campo sensible"
      detailed="Editar este campo enviará el producto a revisión y lo ocultará del catálogo hasta que se apruebe."
      size="sm"
      className="[&_button]:text-feedback-warning [&_button:hover]:text-feedback-warning/80"
    />
  );
}

// ============================================================================
// ESQUEMAS DE VALIDACIÓN
// ============================================================================

// ============================================================================
// COMPONENTES AUXILIARES
// ============================================================================

const getAllergenIcon = (allergen: string) => {
  const icons: Record<string, any> = {
    'Gluten': Wheat,
    'Crustáceos': Shell,
    'Huevos': Egg,
    'Pescado': Fish,
    'Cacahuetes': Nut,
    'Soja': Bean,
    'Lácteos': Milk,
    'Frutos de cáscara': Nut,
    'Apio': Leaf,
    'Mostaza': Leaf,
    'Sésamo': Sprout,
    'Sulfitos': Droplet,
    'Altramuces': Bean,
    'Moluscos': Shell,
  };
  return icons[allergen] || AlertCircle;
};

// ============================================================================
// COMPONENTE PRINCIPAL
// ============================================================================

export function StepNutritional({
  nutritionalInfo = {
    servingSize: '100g',
    servingSizeValue: 100,
    servingSizeUnit: 'g',
    vitamins: [],
    allergens: [],
    mayContain: [],
    ingredients: [],
    preparationInstructions: '',
    storageInstructions: '',
    isGlutenFree: false,
    isLactoseFree: false,
    isVegan: false,
    isVegetarian: false,
    isNutFree: false,
    isEggFree: false,
    isSoyFree: false,
  },
  onNestedChange,
  nutritionalExemption = null,
  onExemptionChange,
  exemptionDetected = false,
  tableOptional = false,
  notApplicable = false,
  missingItems = [],
  productName = '',
  completed,
  embedded = false,
  isPublishedProduct = false,
}: StepNutritionalProps) {
  const formSteps = useFormSteps();
  
  const [ingredientInput, setIngredientInput] = useState('');
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  // Con la tabla nutricional opcional (anexo V) se ocultan las pestañas de ración y nutrientes: no tienen sentido.
  const [activeTab, setActiveTab] = useState(tableOptional ? 'alergenos' : 'basicos');

  // Validar si el paso está completo
  // «Un solo ingrediente»: la lista es solo el propio producto, así que el sistema la rellena y el productor no escribe nada.
  const singleIngredient =
    nutritionalInfo.ingredients.length === 1 &&
    nutritionalInfo.ingredients[0].trim().toLowerCase() === productName.trim().toLowerCase() &&
    productName.trim().length > 0;

  const hasRequiredFields = 
    (tableOptional || nutritionalInfo.servingSizeValue > 0) && 
    nutritionalInfo.ingredients.length > 0 &&
    (nutritionalInfo.storageInstructions ?? '').trim().length > 0;

  const isExempt = !!nutritionalExemption;
  const isStepComplete = hasRequiredFields || isExempt;

  const handleChange = (field: string, value: any) => {
    onNestedChange('nutritionalInfo', field, value);
    setTouched(prev => ({ ...prev, [field]: true }));
    
    if (field === 'servingSizeValue' && value <= 0) {
      setLocalErrors(prev => ({ ...prev, servingSizeValue: 'Debe ser mayor que 0' }));
    } else {
      setLocalErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  const addIngredient = () => {
    if (ingredientInput.trim()) {
      const newIngredients = [...(nutritionalInfo.ingredients || []), ingredientInput.trim()];
      handleChange('ingredients', newIngredients);
      setIngredientInput('');
    }
  };

  const removeIngredient = (index: number) => {
    const newIngredients = nutritionalInfo.ingredients.filter((_, i) => i !== index);
    handleChange('ingredients', newIngredients);
  };

  const absenceOptions = [
    { id: 'isGlutenFree', label: 'Sin gluten', icon: <Ban className="w-4 h-4" /> },
    { id: 'isLactoseFree', label: 'Sin lactosa', icon: <Milk className="w-4 h-4" /> },
    { id: 'isVegan', label: 'Vegano', icon: <Sprout className="w-4 h-4" /> },
    { id: 'isVegetarian', label: 'Vegetariano', icon: <Leaf className="w-4 h-4" /> },
    { id: 'isNutFree', label: 'Sin frutos secos', icon: <Nut className="w-4 h-4" /> },
    { id: 'isEggFree', label: 'Sin huevo', icon: <Egg className="w-4 h-4" /> },
    { id: 'isSoyFree', label: 'Sin soja', icon: <Bean className="w-4 h-4" /> },
  ];

  return (
    <StepShell embedded={embedded}>
        {!embedded && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <div className={cn(
              "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
              isStepComplete ? "bg-origen-bosque text-white" : "bg-origen-pradera/10 text-origen-bosque"
            )}>
              {isStepComplete ? <CheckCircle className="w-5 h-5" /> : <FlaskConical className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-origen-bosque truncate">{tableOptional ? 'Información alimentaria' : 'Información nutricional'}</h2>
              <p className="text-sm text-muted-foreground truncate">Obligatorio para productos alimenticios</p>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center gap-2">
            {isStepComplete ? (
              <Badge variant="success" size="sm" className="flex items-center gap-1">
                <CheckCircle className="w-3 h-3" />
                Completado
              </Badge>
            ) : (
              <Badge variant="warning" size="sm" className="flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                Pendiente
              </Badge>
            )}
            <Badge variant="leaf" size="sm" className="flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              Paso {formSteps.position('nutritional')} de {formSteps.total}
            </Badge>
          </div>
        </div>
        )}

        {notApplicable ? (
          <Alert variant="info">
            <AlertTitle>Este paso no aplica a tu producto</AlertTitle>
            <AlertDescription>
              Los productos de cosmética no son alimentos: no necesitas información nutricional, ingredientes
              alimentarios ni condiciones de conservación. Puedes continuar con el siguiente paso.
            </AlertDescription>
          </Alert>
        ) : (
        <>
        {onExemptionChange && !exemptionDetected && !tableOptional && (
          <div className="mb-6 rounded-2xl border border-border-subtle bg-surface-alt p-4">
            <CheckboxWithLabel
              checked={isExempt}
              onCheckedChange={(checked) => onExemptionChange(checked === true ? 'WATER' : null)}
              label="Este producto es agua"
              description="Las aguas destinadas al consumo humano están exentas de la declaración nutricional y de la lista de ingredientes (Reglamento UE 1169/2011). Si lo marcas, no tienes que rellenar este paso."
            />
          </div>
        )}

        {isExempt ? (
          <Alert variant="info">
            <AlertTitle>
              {exemptionDetected ? 'Hemos detectado que es un agua: no hace falta información nutricional' : 'No hace falta información nutricional'}
            </AlertTitle>
            <AlertDescription>
              Este producto queda exento de tabla nutricional, ingredientes y conservación. Si es un agua mineral natural,
              añade entre las imágenes una foto de la etiqueta con su composición analítica (sustancias características).
            </AlertDescription>
          </Alert>
        ) : (
        <>
        {missingItems.length > 0 && (
          <Alert variant="warning" className="mb-6" data-testid="nutritional-missing">
            <AlertTitle>Para completar este paso falta</AlertTitle>
            <AlertDescription>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {missingItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}
        {tableOptional && (
          <Alert variant="info" className="mb-6">
            <AlertTitle>No necesitas tabla nutricional</AlertTitle>
            <AlertDescription>
              Por su tipo de producto está exento (Reglamento UE 1169/2011, anexo V). Solo indica los alérgenos y las
              condiciones de conservación. Los ingredientes son opcionales.
            </AlertDescription>
          </Alert>
        )}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          {/* Pestañas de navegación — degradado a la derecha como pista de que
              hay más pestañas fuera de pantalla en móvil (5 no caben a 375px) */}
          <div className="relative mb-6">
            <div className="overflow-x-auto">
              <TabsList className="min-w-max">
                {[
                  { id: 'basicos', label: 'Básicos', icon: <Scale className="w-4 h-4" /> },
                  { id: 'nutrientes', label: 'Nutrientes', icon: <Beef className="w-4 h-4" /> },
                  { id: 'alergenos', label: 'Alérgenos', icon: <AlertCircle className="w-4 h-4" /> },
                  { id: 'ausencias', label: 'Ausencias', icon: <Ban className="w-4 h-4" /> },
                  { id: 'ingredientes', label: 'Ingredientes', icon: <FileText className="w-4 h-4" /> },
                ].filter((tab) => !tableOptional || !['basicos', 'nutrientes'].includes(tab.id)).map((tab) => (
                  <TabsTrigger key={tab.id} value={tab.id} className="flex items-center gap-2">
                    {tab.icon}
                    {tab.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
            <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-linear-to-l from-white to-transparent sm:hidden" aria-hidden="true" />
          </div>

          {/* TAB 1: BÁSICOS */}
          <TabsContent value="basicos" className="space-y-6">
              {/* Tamaño de ración */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Scale className="h-5 w-5 text-hoja-tinta" />
                    <span className="text-sm font-medium text-foreground">
                      Tamaño de ración
                      <span className="text-feedback-danger ml-1">*</span>
                    </span>
                    <Tooltip 
                      content="Cantidad de referencia"
                      detailed="Indica la cantidad por ración. Normalmente 100g para sólidos y 100ml para líquidos."
                      size="sm"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      value={nutritionalInfo.servingSizeValue || ''}
                      onChange={(e) => handleChange('servingSizeValue', parseFloat(e.target.value) || 0)}
                      className={cn(
                        "h-12 rounded-xl",
                        (touched.servingSizeValue && localErrors.servingSizeValue) && "border-feedback-danger"
                      )}
                      containerClassName="min-w-0 flex-1"
                      min={1}
                      step={1}
                    />
                    <Select
                      className="w-24 shrink-0"
                      value={nutritionalInfo.servingSizeUnit}
                      onValueChange={(v) => handleChange('servingSizeUnit', v as 'g' | 'ml')}
                    >
                      <SelectTrigger className="h-12 rounded-xl">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="g">g</SelectItem>
                        <SelectItem value="ml">ml</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Flame className="h-5 w-5 text-hoja-tinta" />
                    <span className="text-sm font-medium text-foreground">
                      Calorías (kcal)
                    </span>
                    <Tooltip 
                      content="Energía por ración"
                      size="sm"
                    />
                  </div>
                  <Input
                    type="number"
                    value={nutritionalInfo.calories || ''}
                    onChange={(e) => handleChange('calories', parseFloat(e.target.value) || undefined)}
                    className="h-12 rounded-xl"
                    placeholder="Ej: 250"
                    min={0}
                  />
                </div>
              </div>
          </TabsContent>

          {/* TAB 2: NUTRIENTES */}
          <TabsContent value="nutrientes" className="space-y-6">
              {/* Macros principales */}
              <div>
                <h3 className="text-sm font-medium text-origen-bosque mb-3">Macronutrientes (g)</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Proteínas</p>
                    <Input
                      type="number"
                      value={nutritionalInfo.protein || ''}
                      onChange={(e) => handleChange('protein', parseFloat(e.target.value) || undefined)}
                      className="h-11 rounded-xl"
                      placeholder="0"
                      step="0.1"
                    />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Grasas totales</p>
                    <Input
                      type="number"
                      value={nutritionalInfo.totalFat || ''}
                      onChange={(e) => handleChange('totalFat', parseFloat(e.target.value) || undefined)}
                      className="h-11 rounded-xl"
                      placeholder="0"
                      step="0.1"
                    />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Carbohidratos</p>
                    <Input
                      type="number"
                      value={nutritionalInfo.carbohydrates || ''}
                      onChange={(e) => handleChange('carbohydrates', parseFloat(e.target.value) || undefined)}
                      className="h-11 rounded-xl"
                      placeholder="0"
                      step="0.1"
                    />
                  </div>
                </div>
              </div>

              {/* Desglose de grasas */}
              <div>
                <h3 className="text-sm font-medium text-origen-bosque mb-3">Desglose de grasas</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Saturadas (g)</p>
                    <Input
                      type="number"
                      value={nutritionalInfo.saturatedFat || ''}
                      onChange={(e) => handleChange('saturatedFat', parseFloat(e.target.value) || undefined)}
                      className="h-11 rounded-xl"
                      placeholder="0"
                      step="0.1"
                    />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Trans (g)</p>
                    <Input
                      type="number"
                      value={nutritionalInfo.transFat || ''}
                      onChange={(e) => handleChange('transFat', parseFloat(e.target.value) || undefined)}
                      className="h-11 rounded-xl"
                      placeholder="0"
                      step="0.1"
                    />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Colesterol (mg)</p>
                    <Input
                      type="number"
                      value={nutritionalInfo.cholesterol || ''}
                      onChange={(e) => handleChange('cholesterol', parseFloat(e.target.value) || undefined)}
                      className="h-11 rounded-xl"
                      placeholder="0"
                      step="1"
                    />
                  </div>
                </div>
              </div>

              {/* Otros nutrientes */}
              <div>
                <h3 className="text-sm font-medium text-origen-bosque mb-3">Otros nutrientes</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Fibra (g)</p>
                    <Input
                      type="number"
                      value={nutritionalInfo.dietaryFiber || ''}
                      onChange={(e) => handleChange('dietaryFiber', parseFloat(e.target.value) || undefined)}
                      className="h-11 rounded-xl"
                      placeholder="0"
                      step="0.1"
                    />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Azúcares (g)</p>
                    <Input
                      type="number"
                      value={nutritionalInfo.sugars || ''}
                      onChange={(e) => handleChange('sugars', parseFloat(e.target.value) || undefined)}
                      className="h-11 rounded-xl"
                      placeholder="0"
                      step="0.1"
                    />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Sodio (mg)</p>
                    <Input
                      type="number"
                      value={nutritionalInfo.sodium || ''}
                      onChange={(e) => handleChange('sodium', parseFloat(e.target.value) || undefined)}
                      className="h-11 rounded-xl"
                      placeholder="0"
                      step="1"
                    />
                  </div>
                </div>
              </div>
          </TabsContent>

          {/* TAB 3: ALÉRGENOS */}
          <TabsContent value="alergenos" className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5">
                    <AlertCircle className="h-5 w-5 text-hoja-tinta" />
                    <Label className="text-sm font-medium">
                      Contiene
                    </Label>
                    {isPublishedProduct && (
                      <div className="p-2 -m-2">
                        <SensitiveFieldIndicator fieldName="allergens" />
                      </div>
                    )}
                    <Tooltip
                      content="Alérgenos presentes"
                      size="sm"
                    />
                  </div>
                  <div className="space-y-2 border border-border rounded-xl p-3">
                    {ALLERGENS.map(allergen => {
                      const Icon = getAllergenIcon(allergen);
                      return (
                        <label key={allergen} className="flex items-center gap-3 p-2 hover:bg-origen-crema/30 rounded-lg cursor-pointer">
                          <Checkbox
                            checked={nutritionalInfo.allergens.includes(allergen)}
                            onCheckedChange={(checked) => {
                              const updated = checked
                                ? [...nutritionalInfo.allergens, allergen]
                                : nutritionalInfo.allergens.filter((a: string) => a !== allergen);
                              handleChange('allergens', updated);
                            }}
                          />
                          <Icon className="w-4 h-4 text-text-subtle" />
                          <span className="text-sm">{allergen}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-1.5">
                    <AlertTriangle className="h-5 w-5 text-hoja-tinta" />
                    <Label className="text-sm font-medium">
                      Puede contener
                    </Label>
                    {isPublishedProduct && (
                      <div className="p-2 -m-2">
                        <SensitiveFieldIndicator fieldName="mayContain" />
                      </div>
                    )}
                    <Tooltip
                      content="Trazas"
                      size="sm"
                    />
                  </div>
                  <div className="space-y-2 border border-border rounded-xl p-3">
                    {ALLERGENS.map(allergen => {
                      const Icon = getAllergenIcon(allergen);
                      return (
                        <label key={allergen} className="flex items-center gap-3 p-2 hover:bg-origen-crema/30 rounded-lg cursor-pointer">
                          <Checkbox
                            checked={nutritionalInfo.mayContain?.includes(allergen) || false}
                            onCheckedChange={(checked) => {
                              const current = nutritionalInfo.mayContain || [];
                              const updated = checked
                                ? [...current, allergen]
                                : current.filter((a: string) => a !== allergen);
                              handleChange('mayContain', updated);
                            }}
                          />
                          <Icon className="w-4 h-4 text-text-subtle" />
                          <span className="text-sm">{allergen}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
          </TabsContent>

          {/* TAB 4: AUSENCIAS */}
          <TabsContent value="ausencias">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Ban className="h-5 w-5 text-hoja-tinta" />
                  <span className="text-sm font-medium text-foreground">
                    Declaraciones de ausencia
                  </span>
                  <Tooltip 
                    content="Indica qué alérgenos NO contiene"
                    detailed="Marca las casillas para indicar que el producto NO contiene estos alérgenos o es apto para estas dietas."
                    size="sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-2">
                  {absenceOptions.map((option) => (
                    <div
                      key={option.id}
                      className="flex items-center gap-3 p-3 rounded-lg border border-border hover:border-origen-pradera/30 transition-all bg-surface-alt"
                    >
                      <Checkbox
                        id={option.id}
                        checked={nutritionalInfo[option.id as keyof NutritionalInfo] as boolean}
                        onCheckedChange={(checked) => handleChange(option.id, checked)}
                      />
                      <label htmlFor={option.id} className="flex items-center gap-2 flex-1 cursor-pointer">
                        <span className="text-hoja-tinta">{option.icon}</span>
                        <span className="text-sm font-medium">{option.label}</span>
                      </label>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 p-3 bg-origen-crema/40 rounded-lg border border-origen-pradera/20 flex items-start gap-2">
                <Info className="w-4 h-4 text-hoja-tinta shrink-0 mt-0.5" />
                <p className="text-xs text-origen-hoja">
                  Estas declaraciones aparecerán como badges en la ficha del producto, ayudando a clientes con necesidades específicas.
                </p>
              </div>
          </TabsContent>

          {/* TAB 5: INGREDIENTES E INSTRUCCIONES */}
          <TabsContent value="ingredientes" className="space-y-6">
              {/* Ingredientes */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <FileText className="h-5 w-5 text-hoja-tinta" />
                  <div className="flex items-center gap-1.5">
                    <Label className="text-sm font-medium">
                      Ingredientes
                    </Label>
                    {!tableOptional && <span className="text-feedback-danger">*</span>}
                    {isPublishedProduct && (
                      <div className="p-2 -m-2">
                        <SensitiveFieldIndicator fieldName="ingredients" />
                      </div>
                    )}
                  </div>
                  <Tooltip
                    content="Lista en orden descendente"
                    size="sm"
                  />
                </div>
                <CheckboxWithLabel
                  checked={singleIngredient}
                  disabled={!productName.trim() && !singleIngredient}
                  onCheckedChange={(checked) =>
                    handleChange('ingredients', checked === true ? [productName.trim()] : [])
                  }
                  label="Es un producto de un solo ingrediente"
                  description={
                    productName.trim()
                      ? 'No tienes que escribir la lista: se mostrará el nombre del producto como único ingrediente.'
                      : 'Pon primero el nombre del producto en el paso Básico.'
                  }
                />
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <Input
                      value={ingredientInput}
                      onChange={(e) => setIngredientInput(e.target.value)}
                      placeholder="Ej: Leche de oveja pasteurizada"
                      className="h-11 rounded-xl"
                      containerClassName="flex-1"
                      onKeyDown={(e) => e.key === 'Enter' && addIngredient()}
                    />
                    <Button
                      onClick={addIngredient}
                      disabled={!ingredientInput.trim()}
                      className="w-auto shrink-0"
                    >
                      Añadir
                    </Button>
                  </div>

                  {nutritionalInfo.ingredients.length > 0 && (
                    <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                      <AnimatePresence>
                        {nutritionalInfo.ingredients.map((ingredient, index) => (
                          <motion.div
                            key={index}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 20 }}
                            className="flex items-center justify-between p-2 bg-origen-crema/30 rounded-lg"
                          >
                            <span className="text-sm truncate flex-1">{ingredient}</span>
                            <button
                              onClick={() => removeIngredient(index)}
                              className="text-text-subtle hover:text-feedback-danger shrink-0 ml-2"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>
                  )}
                </div>
              </div>

              {/* Instrucciones */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Clock className="h-5 w-5 text-hoja-tinta" />
                    <span className="text-sm font-medium text-foreground">
                      Preparación
                    </span>
                    <Tooltip 
                      content="Cómo preparar el producto"
                      size="sm"
                    />
                  </div>
                  <Textarea
                    value={nutritionalInfo.preparationInstructions}
                    onChange={(e) => handleChange('preparationInstructions', e.target.value)}
                    className="min-h-[100px] rounded-xl p-3 text-sm"
                    placeholder="Ej: Servir a temperatura ambiente, maridar con vino tinto..."
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Package className="h-5 w-5 text-hoja-tinta" />
                    <span className="text-sm font-medium text-foreground">
                      Conservación <span className="text-feedback-danger" aria-hidden="true">*</span>
                      <span className="sr-only">(obligatorio)</span>
                    </span>
                    <Tooltip 
                      content="Cómo conservar el producto"
                      size="sm"
                    />
                  </div>
                  <Textarea
                    required
                    aria-required="true"
                    value={nutritionalInfo.storageInstructions}
                    onChange={(e) => handleChange('storageInstructions', e.target.value)}
                    className="min-h-[100px] rounded-xl p-3 text-sm"
                    placeholder="Ej: Conservar en lugar fresco y seco, una vez abierto refrigerar..."
                  />
                  <CheckboxWithLabel
                    checked={nutritionalInfo.storageInstructions === NO_SPECIAL_STORAGE}
                    onCheckedChange={(v) => handleChange('storageInstructions', v === true ? NO_SPECIAL_STORAGE : '')}
                    label="Sin condiciones especiales de conservación"
                    description="Para productos estables que no necesitan frío. Si hay que refrigerarlos o tienen indicaciones tras abrirlos, escríbelas arriba."
                  />
                </div>
              </div>
          </TabsContent>
        </Tabs>
        </>
        )}
        </>
        )}

        {/* Badge de información */}
        <div className="mt-6 flex items-center justify-center gap-2 p-3 bg-linear-to-br from-origen-pradera/5 to-origen-hoja/5 rounded-lg border border-origen-pradera/20">
          <Heart className="h-4 w-4 text-hoja-tinta" />
          <span className="text-xs text-muted-foreground">
            La información nutricional completa genera confianza en tus clientes
          </span>
        </div>
    </StepShell>
  );
}

