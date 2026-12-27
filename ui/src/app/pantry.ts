import { scaled } from './amounts';
import { StockItem } from './pantry.api';
import { Ingredient, Recipe } from './recipes.api';

/**
 * - `enough`: hay de sobra.
 * - `some`: hay, pero en otra medida («3 tomates» y la receta pide gramos): lo decide quien cocina.
 * - `short`: hay menos de lo que pide.
 * - `none`: no hay.
 * - `taste`: al gusto (sal, especias); no se cuenta.
 */
export type StockState = 'enough' | 'some' | 'short' | 'none' | 'taste';

export interface Need {
  ingredient: Ingredient;
  /** Lo que hace falta para las raciones elegidas. */
  amount: number | null;
  item: StockItem | null;
  state: StockState;
}

export interface Coverage {
  have: number;
  total: number;
}

const FILLER = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'en', 'con', 'para', 'al', 'y']);

/** Cómo viene envasado o cortado: «Lata de atún» es atún y «Pechuga de pollo» es pollo. */
const PACKAGING = new Set(
  words(
    'lata bote paquete bolsa brik brick botella barra docena manojo cabeza diente trozo rodaja ' +
      'filete pechuga muslo lomo tarro caja malla bandeja',
  ),
);

/** En masculino. Palabras que lo convierten en otro producto: con «Pan rallado» no se hacen tostadas. */
const OTHER_PRODUCT = new Set(
  words(
    'rallado frito triturado molido polvo condensado corporal cocido seco concentrado cuerpo manos facial ' +
      'champu gel zumo salsa crema caldo dulce vegetal',
  ),
);

const NOT_FOOD = new Set(['limpieza', 'higiene personal', 'ropa']);

/** Las palabras que cuentan, sin tildes y sin distinguir plurales. */
export function words(text: string): string[] {
  return fold(text)
    .split(/[^a-z0-9ñ]+/)
    .filter((word) => word && !FILLER.has(word))
    .map(stem);
}

export function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/ñ/g, '\u0001')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/\u0001/g, 'ñ')
    .trim();
}

/** Raíz para comparar singular y plural: tomate/tomates, melón/melones, nuez/nueces. */
function stem(word: string): string {
  if (word.length <= 3) {
    return word;
  }
  return word.replace(/s$/, '').replace(/e$/, '').replace(/z$/, 'c');
}

const masculine = (word: string) => word.replace(/a$/, 'o');

/** El objeto de Almacén que corresponde a un ingrediente. Si hay varios, el más parecido y del que más queda. */
export function findItem(name: string, items: readonly StockItem[]): StockItem | null {
  const wanted = words(name);
  let best: { item: StockItem; extras: number } | null = null;
  for (const item of items) {
    const extras = extraWords(wanted, item);
    if (extras === null) {
      continue;
    }
    // Lo que se ha acabado solo vale si no hay otro.
    const better =
      !best ||
      (item.quantity > 0 && best.item.quantity === 0) ||
      (item.quantity > 0 === best.item.quantity > 0 &&
        (extras < best.extras || (extras === best.extras && item.quantity > best.item.quantity)));
    if (better) {
      best = { item, extras };
    }
  }
  return best?.item ?? null;
}

/** Cuántas palabras le sobran al objeto, o `null` si no es ese ingrediente. */
function extraWords(wanted: string[], item: StockItem): number | null {
  if (!wanted.length || NOT_FOOD.has(fold(item.category ?? ''))) {
    return null;
  }
  const all = words(item.name);
  const start = all.findIndex((word) => !PACKAGING.has(word) || wanted.includes(word));
  const has = all.slice(Math.max(0, start));
  // El producto va primero: «Salsa de tomate» no es tomate.
  if (has[0] !== wanted[0] || !wanted.every((word) => has.includes(word))) {
    return null;
  }
  const extras = has.filter((word) => !wanted.includes(word));
  return extras.some((word) => OTHER_PRODUCT.has(word) || OTHER_PRODUCT.has(masculine(word)))
    ? null
    : extras.length;
}

/** Qué hace falta para la receta y qué hay de cada cosa. */
export function needsOf(recipe: Recipe, servings: number, items: readonly StockItem[]): Need[] {
  return recipe.ingredients.map((ingredient) => {
    const amount = scaled(ingredient, recipe.servings, servings);
    const item = findItem(ingredient.name, items);
    return { ingredient, amount, item, state: stateOf(ingredient, amount, item) };
  });
}

function stateOf(
  ingredient: Ingredient,
  amount: number | null,
  item: StockItem | null,
): StockState {
  if (amount === null) {
    return 'taste';
  }
  if (!item || item.quantity === 0) {
    return 'none';
  }
  if (item.unit !== ingredient.unit) {
    return 'some';
  }
  return item.quantity >= amount ? 'enough' : 'short';
}

export function coverageOf(needs: readonly Need[]): Coverage {
  const counted = needs.filter((need) => need.state !== 'taste');
  return {
    have: counted.filter((need) => need.state === 'enough' || need.state === 'some').length,
    total: counted.length,
  };
}

/** Lo que falta por comprar: entero si no hay, y la diferencia si queda poco. */
export function missingOf(needs: readonly Need[]): Need[] {
  return needs
    .filter((need) => need.state === 'none' || need.state === 'short')
    .map((need) =>
      need.state === 'short' ? { ...need, amount: need.amount! - need.item!.quantity } : need,
    );
}
