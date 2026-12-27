import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export type Meal = 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACK' | 'DESSERT';
export type MeasureUnit = 'UNIT' | 'GRAM' | 'MILLILITER';

export interface Ingredient {
  name: string;
  /** Para todas las raciones; `null` si es al gusto. */
  quantity: number | null;
  unit: MeasureUnit | null;
}

export interface RecipeInput {
  name: string;
  meal: Meal;
  minutes: number;
  servings: number;
  notes: string | null;
  ingredients: Ingredient[];
  steps: string[];
}

export interface Recipe extends RecipeInput {
  id: string;
  mine: boolean;
  saved: boolean;
  version: number;
}

export const MEALS: readonly { id: Meal; name: string }[] = [
  { id: 'BREAKFAST', name: 'Desayuno' },
  { id: 'LUNCH', name: 'Comida' },
  { id: 'DINNER', name: 'Cena' },
  { id: 'SNACK', name: 'Merienda' },
  { id: 'DESSERT', name: 'Postre' },
];

/** Cliente de la API. Las rutas son relativas para funcionar sola y detrás del gateway. */
@Injectable({ providedIn: 'root' })
export class RecipesApi {
  private readonly http = inject(HttpClient);
  private readonly base = 'api/v1/recipes';

  list(): Observable<Recipe[]> {
    return this.http.get<Recipe[]>(this.base);
  }

  create(input: RecipeInput): Observable<Recipe> {
    return this.http.post<Recipe>(this.base, input);
  }

  /** Envía la versión que se editó: si cambió en otra pestaña, la API responde 412. */
  update(recipe: Recipe, input: RecipeInput): Observable<Recipe> {
    return this.http.put<Recipe>(`${this.base}/${recipe.id}`, input, {
      headers: { 'If-Match': `"${recipe.version}"` },
    });
  }

  delete(recipe: Recipe): Observable<void> {
    return this.http.delete<void>(`${this.base}/${recipe.id}`);
  }

  setSaved(recipe: Recipe, saved: boolean): Observable<void> {
    const url = `${this.base}/${recipe.id}/saved`;
    return saved ? this.http.put<void>(url, null) : this.http.delete<void>(url);
  }
}
