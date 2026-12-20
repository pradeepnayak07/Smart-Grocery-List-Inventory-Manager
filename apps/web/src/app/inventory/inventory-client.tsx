"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import styles from "./inventory.module.css";
import BarcodeScanner from "@/components/barcode-scanner";

type Product = {
  id: string;
  name: string;
  brand?: string | null;
  barcode?: string | null;
  category?: { id: string; name: string } | null;
};

type Category = {
  id: string;
  name: string;
};

type Lot = {
  id: string;
  quantity: number;
  unit: string;
  expiresAt?: string | null;
  purchasedAt?: string | null;
  unitCost?: number | null;
};

type InventoryItem = {
  id: string;
  product: Product;
  totalQuantity: number;
  minimumStock: number;
  targetStock: number;
  notes?: string | null;
  lots: Lot[];
};

type Household = {
  id: string;
  name: string;
};

async function api<T = any>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
    cache: "no-store",
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || "Something went wrong.";
    throw new Error(message);
  }

  return data as T;
}

function asArray<T>(data: any): T[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.households)) return data.households;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.items)) return data.items;
  return [];
}

function dateLabel(value?: string | null) {
  if (!value) return "No expiry date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Invalid date";
  return date.toLocaleDateString();
}

function getStockStatus(item: InventoryItem) {
  if (item.totalQuantity <= 0) return "Out of stock";
  if (item.totalQuantity <= item.minimumStock) return "Low stock";
  return "In stock";
}

export default function InventoryClient() {
  const [households, setHouseholds] = useState<Household[]>([]);
  const [householdId, setHouseholdId] = useState("");
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState("all");
  const [showProductForm, setShowProductForm] = useState(false);

  const loadInventory = useCallback(async (id: string) => {
    if (!id) return;
    const data = await api<any>(
      `/api/inventory?householdId=${encodeURIComponent(id)}`,
    );
    setItems(asArray<InventoryItem>(data));
  }, []);

  const loadData = useCallback(async (id: string) => {
    if (!id) return;

    setLoading(true);
    setError("");

    try {
      const [inventoryData, productData, categoryData] = await Promise.all([
        api<any>(`/api/inventory?householdId=${encodeURIComponent(id)}`),
        api<any>("/api/catalog/products"),
        api<any>("/api/catalog/categories"),
      ]);

      setItems(asArray<InventoryItem>(inventoryData));
      setProducts(asArray<Product>(productData));
      setCategories(asArray<Category>(categoryData));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load inventory.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    async function initialize() {
      try {
        const data = await api<any>("/api/households");
        const list = asArray<Household>(data);
        setHouseholds(list);

        if (list.length > 0) {
          setHouseholdId(list[0].id);
          await loadData(list[0].id);
        } else {
          setLoading(false);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to load households.");
        setLoading(false);
      }
    }

    initialize();
  }, [loadData]);

  async function handleCreateInventory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!householdId) return;

    const form = new FormData(event.currentTarget);
    const productId = String(form.get("productId") || "");
    const quantity = Number(form.get("quantity"));
    const unit = String(form.get("unit") || "pcs");
    const minimumStock = Number(form.get("minimumStock") || 1);
    const targetStock = Number(form.get("targetStock") || 5);
    const notes = String(form.get("notes") || "");
    const expiresAt = String(form.get("expiresAt") || "");
    const unitCostValue = String(form.get("unitCost") || "");

    if (!productId) {
      setError("Please select a product.");
      return;
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError("Enter a valid initial quantity.");
      return;
    }

    if (targetStock < minimumStock) {
      setError("Target stock must be greater than or equal to minimum stock.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const created = await api<InventoryItem>(
        `/api/inventory?householdId=${encodeURIComponent(householdId)}`,
        {
          method: "POST",
          body: JSON.stringify({
            productId,
            minimumStock,
            targetStock,
            ...(notes.trim() ? { notes: notes.trim() } : {}),
          }),
        },
      );

      await api(`/api/inventory/${created.id}/lots`, {
        method: "POST",
        body: JSON.stringify({
          quantity,
          unit,
          ...(expiresAt ? { expiresAt: new Date(`${expiresAt}T23:59:59`).toISOString() } : {}),
          ...(unitCostValue !== "" ? { unitCost: Number(unitCostValue) } : {}),
        }),
      });

      event.currentTarget.reset();
      setSuccess("Inventory item and initial stock added successfully.");
      await loadInventory(householdId);
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} If the item was created before the error, refresh the inventory and add its stock lot.`
          : "Unable to create inventory item.",
      );
      await loadInventory(householdId).catch(() => {});
    } finally {
      setSaving(false);
    }
  }

  async function handleAddProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") || "").trim();
    const brand = String(form.get("brand") || "").trim();
    const barcode = String(form.get("barcode") || "").trim();
    const categoryId = String(form.get("categoryId") || "");
    const aisle = String(form.get("aisle") || "").trim();

    if (!name) {
      setError("Product name is required.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const product = await api<Product>("/api/catalog/products", {
        method: "POST",
        body: JSON.stringify({
          name,
          ...(brand ? { brand } : {}),
          ...(barcode ? { barcode } : {}),
          ...(categoryId ? { categoryId } : {}),
          ...(aisle ? { aisle } : {}),
        }),
      });

      setProducts((current) =>
        [...current, product].sort((a, b) => a.name.localeCompare(b.name)),
      );
      setShowProductForm(false);
      setSuccess("Product created. You can now add it to your inventory.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create product.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddLot(event: FormEvent<HTMLFormElement>, itemId: string) {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const quantity = Number(form.get("quantity"));
    const unit = String(form.get("unit") || "pcs");
    const expiresAt = String(form.get("expiresAt") || "");
    const unitCostValue = String(form.get("unitCost") || "");

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError("Enter a valid quantity.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await api(`/api/inventory/${itemId}/lots`, {
        method: "POST",
        body: JSON.stringify({
          quantity,
          unit,
          ...(expiresAt ? { expiresAt: new Date(`${expiresAt}T23:59:59`).toISOString() } : {}),
          ...(unitCostValue !== "" ? { unitCost: Number(unitCostValue) } : {}),
        }),
      });

      event.currentTarget.reset();
      setSuccess("Stock lot added successfully.");
      await loadInventory(householdId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add stock.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAdjustLot(
    event: FormEvent<HTMLFormElement>,
    itemId: string,
    lotId: string,
  ) {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const direction = String(form.get("direction") || "DECREASE");
    const quantity = Number(form.get("quantity"));
    const reason = String(form.get("reason") || "").trim();

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError("Enter a valid adjustment quantity.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const result = await api<any>(
        `/api/inventory/${itemId}/lots/${lotId}/adjust`,
        {
          method: "PATCH",
          body: JSON.stringify({ direction, quantity, ...(reason ? { reason } : {}) }),
        },
      );

      event.currentTarget.reset();
      setSuccess(result.message || "Stock adjusted successfully.");
      await loadInventory(householdId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to adjust stock.");
    } finally {
      setSaving(false);
    }
  }
  async function handleUpdateItem(event: FormEvent<HTMLFormElement>, itemId: string) {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const minimumStock = Number(form.get("minimumStock"));
    const targetStock = Number(form.get("targetStock"));
    const notes = String(form.get("notes") || "");

    if (targetStock < minimumStock) {
      setError("Target stock must be greater than or equal to minimum stock.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      await api(`/api/inventory/${itemId}`, {
        method: "PATCH",
        body: JSON.stringify({ minimumStock, targetStock, notes }),
      });

      setSuccess("Inventory settings updated.");
      await loadInventory(householdId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update item.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteItem(itemId: string, productName: string) {
    if (!window.confirm(`Remove ${productName} from this household inventory?`)) return;

    setSaving(true);
    setError("");

    try {
      await api(`/api/inventory/${itemId}`, { method: "DELETE" });
      setSuccess(`${productName} removed from inventory.`);
      await loadInventory(householdId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to remove item.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteLot(itemId: string, lotId: string) {
    if (!window.confirm("Delete this stock lot?")) return;

    setSaving(true);
    setError("");

    try {
      await api(`/api/inventory/${itemId}/lots/${lotId}`, {
        method: "DELETE",
      });
      setSuccess("Stock lot deleted.");
      await loadInventory(householdId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete stock lot.");
    } finally {
      setSaving(false);
    }
  }

  const visibleItems = items.filter((item) => {
    const name = item.product?.name?.toLowerCase() || "";
    const brand = item.product?.brand?.toLowerCase() || "";
    const query = search.toLowerCase();

    const matchesSearch = name.includes(query) || brand.includes(query);
    const matchesCategory =
      categoryFilter === "all" ||
      item.product?.category?.id === categoryFilter;

    const status = getStockStatus(item);
    const matchesStock = stockFilter === "all" ||
      (stockFilter === "low" && status === "Low stock") ||
      (stockFilter === "out" && status === "Out of stock") ||
      (stockFilter === "available" && status === "In stock");

    return matchesSearch && matchesCategory && matchesStock;
  });

  const lowStockCount = items.filter(
    (item) => item.totalQuantity > 0 && item.totalQuantity <= item.minimumStock,
  ).length;

  const outOfStockCount = items.filter(
    (item) => item.totalQuantity <= 0,
  ).length;

  const totalLots = items.reduce(
    (total, item) => total + (item.lots?.length || 0),
    0,
  );

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <Link href="/" className={styles.backLink}>← Back to Dashboard</Link>
          <h1>Inventory Management</h1>
          <p>Manage household products, stock quantities and expiry dates.</p>
        </div>

        {households.length > 1 && (
          <select
            className={styles.householdSelect}
            value={householdId}
            onChange={(event) => {
              const id = event.target.value;
              setHouseholdId(id);
              loadData(id);
            }}
          >
            {households.map((household) => (
              <option key={household.id} value={household.id}>
                {household.name}
              </option>
            ))}
          </select>
        )}
      </header>

      {error && <div className={styles.error}>{error}</div>}
      {success && <div className={styles.success}>{success}</div>}

      {!loading && households.length === 0 && (
        <section className={styles.emptyState}>
          <h2>No household found</h2>
          <p>Create a household from your dashboard before adding inventory.</p>
          <Link href="/" className={styles.primaryButton}>Go to Dashboard</Link>
        </section>
      )}

      {households.length > 0 && (
        <>
          <BarcodeScanner
            householdId={householdId}
            categories={categories}
            onAdded={() => loadInventory(householdId)}
          />

          <section className={styles.stats}>
            <article className={styles.statCard}>
              <span>Total products</span>
              <strong>{items.length}</strong>
            </article>
            <article className={styles.statCard}>
              <span>Low stock</span>
              <strong>{lowStockCount}</strong>
            </article>
            <article className={styles.statCard}>
              <span>Out of stock</span>
              <strong>{outOfStockCount}</strong>
            </article>
            <article className={styles.statCard}>
              <span>Stock lots</span>
              <strong>{totalLots}</strong>
            </article>
          </section>

          <section className={styles.panel}>
            <div className={styles.sectionHeading}>
              <div>
                <h2>Add inventory item</h2>
                <p>Select a product and enter its initial stock.</p>
              </div>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => setShowProductForm((value) => !value)}
              >
                {showProductForm ? "Close product form" : "+ Create product"}
              </button>
            </div>

            {showProductForm && (
              <form className={styles.productForm} onSubmit={handleAddProduct}>
                <label>
                  Product name *
                  <input name="name" required maxLength={100} placeholder="e.g. Basmati Rice" />
                </label>
                <label>
                  Brand
                  <input name="brand" maxLength={100} placeholder="Brand name" />
                </label>
                <label>
                  Barcode
                  <input name="barcode" placeholder="8, 12, 13 or 14 digits" pattern="(\d{8}|\d{12}|\d{13}|\d{14})" />
                </label>
                <label>
                  Category
                  <select name="categoryId" defaultValue="">
                    <option value="">No category</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>{category.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Aisle
                  <input name="aisle" maxLength={80} placeholder="e.g. A1" />
                </label>
                <button className={styles.primaryButton} disabled={saving}>
                  {saving ? "Saving..." : "Save product"}
                </button>
              </form>
            )}

            <form className={styles.addForm} onSubmit={handleCreateInventory}>
              <label>
                Product *
                <select name="productId" required defaultValue="">
                  <option value="">Select a product</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name}{product.brand ? ` — ${product.brand}` : ""}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Initial quantity *
                <input name="quantity" type="number" min="0.001" step="0.001" required placeholder="e.g. 2" />
              </label>

              <label>
                Unit *
                <select name="unit" defaultValue="pcs">
                  <option value="pcs">Pieces</option>
                  <option value="kg">Kilograms</option>
                  <option value="g">Grams</option>
                  <option value="L">Litres</option>
                  <option value="ml">Millilitres</option>
                  <option value="pack">Packs</option>
                  <option value="bottle">Bottles</option>
                  <option value="box">Boxes</option>
                </select>
              </label>

              <label>
                Minimum stock
                <input name="minimumStock" type="number" min="0" step="0.001" defaultValue="1" />
              </label>

              <label>
                Target stock
                <input name="targetStock" type="number" min="0" step="0.001" defaultValue="5" />
              </label>

              <label>
                Expiry date
                <input name="expiresAt" type="date" />
              </label>

              <label>
                Unit cost (optional)
                <input name="unitCost" type="number" min="0" step="0.01" placeholder="e.g. 120" />
              </label>

              <label className={styles.fullWidth}>
                Notes
                <input name="notes" maxLength={500} placeholder="Optional notes about this product" />
              </label>

              <button className={styles.primaryButton} disabled={saving || products.length === 0}>
                {saving ? "Adding..." : "Add to inventory"}
              </button>

              {products.length === 0 && (
                <p className={styles.helperText}>
                  No products available. Create a product first using the button above.
                </p>
              )}
            </form>
          </section>

          <section className={styles.panel}>
            <div className={styles.sectionHeading}>
              <div>
                <h2>Your inventory</h2>
                <p>{visibleItems.length} product(s) displayed</p>
              </div>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => loadData(householdId)}
                disabled={loading}
              >
                Refresh
              </button>
            </div>

            <div className={styles.filters}>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search product or brand..."
              />
              <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
                <option value="all">All categories</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
              <select value={stockFilter} onChange={(event) => setStockFilter(event.target.value)}>
                <option value="all">All stock statuses</option>
                <option value="available">In stock</option>
                <option value="low">Low stock</option>
                <option value="out">Out of stock</option>
              </select>
            </div>

            {loading ? (
              <p className={styles.emptyMessage}>Loading inventory...</p>
            ) : visibleItems.length === 0 ? (
              <div className={styles.emptyMessage}>
                <h3>No inventory items found</h3>
                <p>Add a product above or change your search filters.</p>
              </div>
            ) : (
              <div className={styles.itemList}>
                {visibleItems.map((item) => {
                  const status = getStockStatus(item);

                  return (
                    <article className={styles.itemCard} key={item.id}>
                      <div className={styles.itemTop}>
                        <div>
                          <h3>{item.product?.name || "Unnamed product"}</h3>
                          <p>
                            {item.product?.brand || "No brand"}
                            {item.product?.category?.name ? ` · ${item.product.category.name}` : ""}
                          </p>
                        </div>
                        <span className={`${styles.status} ${
                          status === "In stock" ? styles.inStock :
                          status === "Low stock" ? styles.lowStock : styles.outStock
                        }`}>
                          {status}
                        </span>
                      </div>

                      <div className={styles.quantityRow}>
                        <div>
                          <span>Available quantity</span>
                          <strong>{item.totalQuantity}</strong>
                        </div>
                        <div>
                          <span>Minimum stock</span>
                          <strong>{item.minimumStock}</strong>
                        </div>
                        <div>
                          <span>Target stock</span>
                          <strong>{item.targetStock}</strong>
                        </div>
                        <div>
                          <span>Stock lots</span>
                          <strong>{item.lots?.length || 0}</strong>
                        </div>
                      </div>

                      {item.notes && <p className={styles.notes}>Notes: {item.notes}</p>}

                      <details className={styles.details}>
                        <summary>Manage stock and settings</summary>

                        <h4>Existing stock lots</h4>
                        {item.lots?.length ? (
                          <div className={styles.lotList}>
                            {item.lots.map((lot) => (
                              <div className={styles.lotRow} key={lot.id}>
                                <span>
                                  {lot.quantity} {lot.unit}
                                  <small>Expiry: {dateLabel(lot.expiresAt)}</small>
                                </span>
                                <form
                                  className={styles.inlineForm}
                                  onSubmit={(event) => handleAdjustLot(event, item.id, lot.id)}
                                >
                                  <select name="direction" defaultValue="DECREASE" aria-label="Adjustment type">
                                    <option value="DECREASE">Reduce stock</option>
                                    <option value="INCREASE">Increase stock</option>
                                  </select>
                                  <input
                                    name="quantity"
                                    type="number"
                                    min="0.001"
                                    step="0.001"
                                    required
                                    placeholder="Quantity"
                                    aria-label="Adjustment quantity"
                                  />
                                  <input
                                    name="reason"
                                    maxLength={200}
                                    placeholder="Reason (optional)"
                                    aria-label="Adjustment reason"
                                  />
                                  <button className={styles.secondaryButton} disabled={saving}>
                                    Adjust stock
                                  </button>
                                </form>                                <button
                                  type="button"
                                  className={styles.deleteButton}
                                  disabled={saving}
                                  onClick={() => handleDeleteLot(item.id, lot.id)}
                                >
                                  Delete lot
                                </button>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className={styles.helperText}>No stock lots recorded.</p>
                        )}

                        <h4>Add stock lot</h4>
                        <form
                          className={styles.inlineForm}
                          onSubmit={(event) => handleAddLot(event, item.id)}
                        >
                          <input name="quantity" type="number" min="0.001" step="0.001" required placeholder="Quantity" />
                          <select name="unit" defaultValue="pcs">
                            <option value="pcs">Pieces</option>
                            <option value="kg">Kilograms</option>
                            <option value="g">Grams</option>
                            <option value="L">Litres</option>
                            <option value="ml">Millilitres</option>
                            <option value="pack">Packs</option>
                            <option value="bottle">Bottles</option>
                            <option value="box">Boxes</option>
                          </select>
                          <input name="expiresAt" type="date" aria-label="Expiry date" />
                          <input name="unitCost" type="number" min="0" step="0.01" placeholder="Unit cost" />
                          <button className={styles.primaryButton} disabled={saving}>Add stock</button>
                        </form>

                        <h4>Update stock settings</h4>
                        <form
                          className={styles.inlineForm}
                          onSubmit={(event) => handleUpdateItem(event, item.id)}
                        >
                          <input
                            name="minimumStock"
                            type="number"
                            min="0"
                            step="0.001"
                            defaultValue={item.minimumStock}
                            aria-label="Minimum stock"
                          />
                          <input
                            name="targetStock"
                            type="number"
                            min="0"
                            step="0.001"
                            defaultValue={item.targetStock}
                            aria-label="Target stock"
                          />
                          <input
                            name="notes"
                            defaultValue={item.notes || ""}
                            maxLength={500}
                            placeholder="Notes"
                          />
                          <button className={styles.secondaryButton} disabled={saving}>Update settings</button>
                        </form>
                      </details>

                      <div className={styles.itemFooter}>
                        <span>Product barcode: {item.product?.barcode || "Not added"}</span>
                        <button
                          type="button"
                          className={styles.deleteButton}
                          disabled={saving}
                          onClick={() => handleDeleteItem(item.id, item.product?.name || "this item")}
                        >
                          Remove item
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
