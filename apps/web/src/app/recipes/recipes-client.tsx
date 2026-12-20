"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import styles from "./recipes.module.css";

type Household = { id: string; name: string };
type Product = { id: string; name: string; brand?: string };

type Ingredient = {
  id: string;
  productId?: string | null;
  ingredientName: string;
  quantity: number | string;
  unit: string;
  product?: Product | null;
};

type Recipe = {
  id: string;
  name: string;
  description?: string | null;
  instructions: string;
  servings: number;
  prepTime?: number | null;
  cookTime?: number | null;
  ingredients?: Ingredient[];
  _count?: { ingredients?: number };
};

type GroceryList = {
  id: string;
  name: string;
  status: "ACTIVE" | "COMPLETED" | "ARCHIVED";
};

async function api<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...options,
    cache: "no-store",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message;
    throw new Error(message || `Request failed (${response.status})`);
  }

  return data as T;
}

function asArray<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === "object") {
    const value = data as Record<string, unknown>;
    for (const key of ["data", "items", "recipes", "households", "products", "groceryLists", "lists"]) {
      if (Array.isArray(value[key])) return value[key] as T[];
    }
  }
  return [];
}

const emptyRecipe = {
  name: "",
  description: "",
  instructions: "",
  servings: "2",
  prepTime: "",
  cookTime: "",
};

const emptyIngredient = {
  ingredientName: "",
  quantity: "1",
  unit: "pcs",
  productId: "",
};

export default function RecipesClient() {
  const [households, setHouseholds] = useState<Household[]>([]);
  const [householdId, setHouseholdId] = useState("");
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [selected, setSelected] = useState<Recipe | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [lists, setLists] = useState<GroceryList[]>([]);
  const [recipeForm, setRecipeForm] = useState(emptyRecipe);
  const [ingredientForm, setIngredientForm] = useState(emptyIngredient);
  const [editingId, setEditingId] = useState("");
  const [showRecipeForm, setShowRecipeForm] = useState(false);
  const [showIngredientForm, setShowIngredientForm] = useState(false);
  const [listId, setListId] = useState("");
  const [servings, setServings] = useState("2");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const activeLists = useMemo(
    () => lists.filter((list) => list.status === "ACTIVE"),
    [lists],
  );

  const loadRecipes = useCallback(async (id: string, preferredId?: string) => {
    const data = await api<unknown>(
      `/api/recipes?householdId=${encodeURIComponent(id)}`,
    );
    const rows = asArray<Recipe>(data);
    setRecipes(rows);

    const nextId = preferredId || selected?.id || rows[0]?.id;
    if (nextId && rows.some((recipe) => recipe.id === nextId)) {
      const detail = await api<Recipe>(`/api/recipes/${nextId}`);
      setSelected(detail);
      setServings(String(detail.servings || 2));
    } else {
      setSelected(null);
    }
  }, [selected?.id]);

  const loadLists = useCallback(async (id: string) => {
    const data = await api<unknown>(
      `/api/grocery-lists?householdId=${encodeURIComponent(id)}`,
    );
    const rows = asArray<GroceryList>(data);
    setLists(rows);
    const firstActive = rows.find((list) => list.status === "ACTIVE");
    setListId((current) =>
      rows.some((list) => list.id === current && list.status === "ACTIVE")
        ? current
        : firstActive?.id || "",
    );
  }, []);

  const refreshSelected = useCallback(async (recipeId: string) => {
    const detail = await api<Recipe>(`/api/recipes/${recipeId}`);
    setSelected(detail);
    return detail;
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function initialise() {
      setLoading(true);
      setError("");

      try {
        const [householdData, productData] = await Promise.all([
          api<unknown>("/api/households"),
          api<unknown>("/api/catalog/products"),
        ]);

        if (cancelled) return;

        const householdRows = asArray<Household>(householdData);
        setHouseholds(householdRows);
        setProducts(asArray<Product>(productData));

        const firstHousehold = householdRows[0];
        if (firstHousehold) {
          setHouseholdId(firstHousehold.id);
          await Promise.all([
            loadRecipes(firstHousehold.id),
            loadLists(firstHousehold.id),
          ]);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to load recipes.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    initialise();
    return () => {
      cancelled = true;
    };
  }, [loadLists, loadRecipes]);

  async function selectRecipe(recipe: Recipe) {
    setError("");
    setSuccess("");
    try {
      await refreshSelected(recipe.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to open recipe.");
    }
  }

  function startCreate() {
    setEditingId("");
    setRecipeForm(emptyRecipe);
    setShowRecipeForm(true);
    setError("");
    setSuccess("");
  }

  function startEdit() {
    if (!selected) return;
    setEditingId(selected.id);
    setRecipeForm({
      name: selected.name,
      description: selected.description || "",
      instructions: selected.instructions || "",
      servings: String(selected.servings || 1),
      prepTime: selected.prepTime == null ? "" : String(selected.prepTime),
      cookTime: selected.cookTime == null ? "" : String(selected.cookTime),
    });
    setShowRecipeForm(true);
    setError("");
    setSuccess("");
  }

  async function saveRecipe(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!householdId) return;

    setSaving(true);
    setError("");
    setSuccess("");

    const payload = {
      name: recipeForm.name.trim(),
      description: recipeForm.description.trim() || undefined,
      instructions: recipeForm.instructions.trim(),
      servings: Number(recipeForm.servings),
      prepTime: recipeForm.prepTime === "" ? undefined : Number(recipeForm.prepTime),
      cookTime: recipeForm.cookTime === "" ? undefined : Number(recipeForm.cookTime),
    };

    try {
      const saved = editingId
        ? await api<Recipe>(`/api/recipes/${editingId}`, {
            method: "PATCH",
            body: JSON.stringify(payload),
          })
        : await api<Recipe>(
            `/api/recipes?householdId=${encodeURIComponent(householdId)}`,
            { method: "POST", body: JSON.stringify(payload) },
          );

      await loadRecipes(householdId, saved.id);
      setShowRecipeForm(false);
      setSuccess(editingId ? "Recipe updated successfully." : "Recipe created successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save recipe.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteRecipe() {
    if (!selected) return;
    if (!window.confirm(`Delete "${selected.name}"? This cannot be undone.`)) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await api(`/api/recipes/${selected.id}`, { method: "DELETE" });
      setSelected(null);
      await loadRecipes(householdId);
      setSuccess("Recipe deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete recipe.");
    } finally {
      setSaving(false);
    }
  }

  async function addIngredient(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await api(`/api/recipes/${selected.id}/ingredients`, {
        method: "POST",
        body: JSON.stringify({
          ingredientName: ingredientForm.ingredientName.trim(),
          quantity: Number(ingredientForm.quantity),
          unit: ingredientForm.unit.trim(),
          ...(ingredientForm.productId ? { productId: ingredientForm.productId } : {}),
        }),
      });

      await refreshSelected(selected.id);
      await loadRecipes(householdId, selected.id);
      setIngredientForm(emptyIngredient);
      setShowIngredientForm(false);
      setSuccess("Ingredient added.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add ingredient.");
    } finally {
      setSaving(false);
    }
  }

  async function editIngredient(ingredient: Ingredient) {
    if (!selected) return;

    const name = window.prompt("Ingredient name:", ingredient.ingredientName);
    if (name === null) return;
    const quantity = window.prompt("Quantity:", String(ingredient.quantity));
    if (quantity === null) return;
    const unit = window.prompt("Unit (pcs, g, kg, ml, etc.):", ingredient.unit);
    if (unit === null) return;

    if (!name.trim() || !unit.trim() || !Number.isFinite(Number(quantity)) || Number(quantity) <= 0) {
      setError("Enter a valid ingredient name, positive quantity and unit.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await api(`/api/recipes/${selected.id}/ingredients/${ingredient.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          ingredientName: name.trim(),
          quantity: Number(quantity),
          unit: unit.trim(),
        }),
      });
      await refreshSelected(selected.id);
      await loadRecipes(householdId, selected.id);
      setSuccess("Ingredient updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update ingredient.");
    } finally {
      setSaving(false);
    }
  }

  async function removeIngredient(ingredient: Ingredient) {
    if (!selected) return;
    if (!window.confirm(`Remove ${ingredient.ingredientName} from this recipe?`)) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await api(`/api/recipes/${selected.id}/ingredients/${ingredient.id}`, {
        method: "DELETE",
      });
      await refreshSelected(selected.id);
      await loadRecipes(householdId, selected.id);
      setSuccess("Ingredient removed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to remove ingredient.");
    } finally {
      setSaving(false);
    }
  }

  async function generateList() {
    if (saving) return;
    if (!selected || !listId) {
      setError("Choose an active grocery list first.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const result = await api<{ message?: string; itemsAdded?: number }>(
        `/api/recipes/${selected.id}/generate-grocery-list/${listId}`,
        {
          method: "POST",
          body: JSON.stringify({ servings: Number(servings) }),
        },
      );
      setSuccess(result.message || `${result.itemsAdded ?? "Recipe"} ingredient(s) added to your grocery list.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to generate grocery list.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <main className={styles.page}><p className={styles.loading}>Loading recipes...</p></main>;
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>HOUSEHOLD WORKSPACE</p>
          <h1>Recipes</h1>
          <p className={styles.subtitle}>Save your favourite meals and turn their ingredients into a grocery list.</p>
        </div>
        <button className={styles.primaryButton} onClick={startCreate}>＋ New recipe</button>
      </header>

      {households.length > 1 && (
        <div className={styles.householdPicker}>
          <label htmlFor="household">Household</label>
          <select
            id="household"
            value={householdId}
            onChange={async (event) => {
              const id = event.target.value;
              setHouseholdId(id);
              setSelected(null);
              setError("");
              setSuccess("");
              setLoading(true);
              try {
                await Promise.all([loadRecipes(id), loadLists(id)]);
              } catch (err) {
                setError(err instanceof Error ? err.message : "Unable to load household recipes.");
              } finally {
                setLoading(false);
              }
            }}
          >
            {households.map((household) => (
              <option key={household.id} value={household.id}>{household.name}</option>
            ))}
          </select>
        </div>
      )}

      {error && <div className={styles.error} role="alert">{error}</div>}
      {success && <div className={styles.success} role="status">{success}</div>}

      {showRecipeForm && (
        <section className={styles.formPanel}>
          <div className={styles.panelHeading}>
            <h2>{editingId ? "Edit recipe" : "Create a recipe"}</h2>
            <button className={styles.closeButton} onClick={() => setShowRecipeForm(false)}>✕</button>
          </div>
          <form onSubmit={saveRecipe} className={styles.form}>
            <label>Recipe name *
              <input required maxLength={150} value={recipeForm.name} onChange={(e) => setRecipeForm({ ...recipeForm, name: e.target.value })} placeholder="e.g. Vegetable Fried Rice" />
            </label>
            <label>Description
              <textarea maxLength={1000} rows={2} value={recipeForm.description} onChange={(e) => setRecipeForm({ ...recipeForm, description: e.target.value })} placeholder="A short description..." />
            </label>
            <label>Cooking instructions *
              <textarea required rows={4} value={recipeForm.instructions} onChange={(e) => setRecipeForm({ ...recipeForm, instructions: e.target.value })} placeholder="Write the cooking steps..." />
            </label>
            <div className={styles.formGrid}>
              <label>Servings *
                <input type="number" min="1" max="100" required value={recipeForm.servings} onChange={(e) => setRecipeForm({ ...recipeForm, servings: e.target.value })} />
              </label>
              <label>Prep time (minutes)
                <input type="number" min="0" max="1440" value={recipeForm.prepTime} onChange={(e) => setRecipeForm({ ...recipeForm, prepTime: e.target.value })} />
              </label>
              <label>Cook time (minutes)
                <input type="number" min="0" max="1440" value={recipeForm.cookTime} onChange={(e) => setRecipeForm({ ...recipeForm, cookTime: e.target.value })} />
              </label>
            </div>
            <div className={styles.formActions}>
              <button type="button" className={styles.secondaryButton} onClick={() => setShowRecipeForm(false)}>Cancel</button>
              <button disabled={saving} className={styles.primaryButton}>{saving ? "Saving..." : editingId ? "Save changes" : "Create recipe"}</button>
            </div>
          </form>
        </section>
      )}

      <div className={styles.content}>
        <section className={styles.recipeList}>
          <div className={styles.sectionHeading}>
            <div><h2>Your recipes</h2><span>{recipes.length} saved</span></div>
          </div>

          {recipes.length === 0 ? (
            <div className={styles.emptyState}>
              <span className={styles.emptyIcon}>🍲</span>
              <h3>No recipes yet</h3>
              <p>Create your first recipe and add its ingredients.</p>
              <button className={styles.primaryButton} onClick={startCreate}>＋ Create recipe</button>
            </div>
          ) : (
            <div className={styles.recipeCards}>
              {recipes.map((recipe) => (
                <button
                  key={recipe.id}
                  className={`${styles.recipeCard} ${selected?.id === recipe.id ? styles.recipeCardActive : ""}`}
                  onClick={() => selectRecipe(recipe)}
                >
                  <span className={styles.recipeEmoji}>🍽️</span>
                  <span className={styles.recipeCardText}>
                    <strong>{recipe.name}</strong>
                    <small>{recipe._count?.ingredients ?? recipe.ingredients?.length ?? 0} ingredients · {recipe.servings} servings</small>
                  </span>
                  <span className={styles.cardArrow}>›</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className={styles.detailPanel}>
          {!selected ? (
            <div className={styles.emptyDetail}>
              <span>🥗</span>
              <h2>Select a recipe</h2>
              <p>Choose a recipe from the list to view its ingredients and instructions.</p>
            </div>
          ) : (
            <>
              <div className={styles.detailHeader}>
                <div>
                  <p className={styles.eyebrow}>RECIPE DETAILS</p>
                  <h2>{selected.name}</h2>
                  {selected.description && <p className={styles.description}>{selected.description}</p>}
                </div>
                <div className={styles.detailActions}>
                  <button className={styles.secondaryButton} onClick={startEdit}>Edit</button>
                  <button className={styles.dangerButton} disabled={saving} onClick={deleteRecipe}>Delete</button>
                </div>
              </div>

              <div className={styles.metaRow}>
                <span>👥 {selected.servings} servings</span>
                {selected.prepTime != null && <span>⏱ Prep: {selected.prepTime} min</span>}
                {selected.cookTime != null && <span>🔥 Cook: {selected.cookTime} min</span>}
              </div>

              <div className={styles.sectionHeading}>
                <div><h3>Ingredients</h3><span>{selected.ingredients?.length ?? 0} items</span></div>
                <button className={styles.smallPrimary} onClick={() => { setShowIngredientForm(!showIngredientForm); setError(""); }}>＋ Add ingredient</button>
              </div>

              {showIngredientForm && (
                <form className={styles.ingredientForm} onSubmit={addIngredient}>
                  <label>Ingredient name *
                    <input required maxLength={150} value={ingredientForm.ingredientName} onChange={(e) => setIngredientForm({ ...ingredientForm, ingredientName: e.target.value })} placeholder="e.g. Rice" />
                  </label>
                  <label>Catalogue product (optional)
                    <select value={ingredientForm.productId} onChange={(e) => {
                      const productId = e.target.value;
                      const product = products.find((item) => item.id === productId);
                      setIngredientForm({ ...ingredientForm, productId, ...(product ? { ingredientName: product.name } : {}) });
                    }}>
                      <option value="">No linked product</option>
                      {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
                    </select>
                  </label>
                  <div className={styles.formGrid}>
                    <label>Quantity *
                      <input type="number" min="0.001" step="0.001" required value={ingredientForm.quantity} onChange={(e) => setIngredientForm({ ...ingredientForm, quantity: e.target.value })} />
                    </label>
                    <label>Unit *
                      <input required maxLength={30} value={ingredientForm.unit} onChange={(e) => setIngredientForm({ ...ingredientForm, unit: e.target.value })} placeholder="g, kg, ml, pcs" />
                    </label>
                  </div>
                  <div className={styles.formActions}>
                    <button type="button" className={styles.secondaryButton} onClick={() => setShowIngredientForm(false)}>Cancel</button>
                    <button disabled={saving} className={styles.primaryButton}>{saving ? "Adding..." : "Add ingredient"}</button>
                  </div>
                </form>
              )}

              {!selected.ingredients?.length ? (
                <p className={styles.emptyItems}>No ingredients added yet. Add ingredients to this recipe.</p>
              ) : (
                <div className={styles.ingredientList}>
                  {selected.ingredients.map((ingredient) => (
                    <div className={styles.ingredientRow} key={ingredient.id}>
                      <div className={styles.ingredientInfo}>
                        <strong>{ingredient.ingredientName}</strong>
                        {ingredient.product && <small>Linked to catalogue product</small>}
                      </div>
                      <span className={styles.quantity}>{Number(ingredient.quantity)} {ingredient.unit}</span>
                      <div className={styles.ingredientActions}>
                        <button title="Edit ingredient" onClick={() => editIngredient(ingredient)}>Edit</button>
                        <button title="Remove ingredient" onClick={() => removeIngredient(ingredient)}>Remove</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className={styles.instructions}>
                <h3>Cooking instructions</h3>
                <p>{selected.instructions || "No instructions added."}</p>
              </div>

              <section className={styles.generatePanel}>
                <div>
                  <h3>🛒 Add ingredients to grocery list</h3>
                  <p>Choose an active list and the number of servings you want to prepare.</p>
                </div>
                <div className={styles.generateControls}>
                  <label>Active grocery list
                    <select value={listId} onChange={(e) => setListId(e.target.value)}>
                      <option value="">Select a list</option>
                      {activeLists.map((list) => <option key={list.id} value={list.id}>{list.name}</option>)}
                    </select>
                  </label>
                  <label>Servings
                    <input type="number" min="1" max="100" value={servings} onChange={(e) => setServings(e.target.value)} />
                  </label>
                  <button className={styles.primaryButton} disabled={saving || !listId || !selected.ingredients?.length || Number(servings) < 1 || Number(servings) > 100} onClick={generateList}>
                    {saving ? "Adding..." : "Generate grocery items"}
                  </button>
                </div>
                {activeLists.length === 0 && <p className={styles.helperText}>You don't have an active grocery list. Create one first in Grocery Lists.</p>}
              </section>
            </>
          )}
        </section>
      </div>
    </main>
  );
}