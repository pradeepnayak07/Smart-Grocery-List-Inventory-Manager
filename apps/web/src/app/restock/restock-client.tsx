"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import styles from "./restock.module.css";

type Household = {
  id: string;
  name: string;
};

type GroceryList = {
  id: string;
  name: string;
  status: "ACTIVE" | "COMPLETED" | "ARCHIVED";
};

type Suggestion = {
  inventoryItemId: string;
  productId: string;
  productName: string;
  brand?: string | null;
  category?: string | null;
  currentQuantity: number;
  minimumStock: number;
  targetStock: number;
  suggestedQuantity: number;
  unit?: string | null;
  status: string;
};

async function api<T = any>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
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
  if (Array.isArray(data?.groceryLists)) return data.groceryLists;
  if (Array.isArray(data?.lists)) return data.lists;
  if (Array.isArray(data?.suggestions)) return data.suggestions;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

export default function RestockClient() {
  const [households, setHouseholds] = useState<Household[]>([]);
  const [householdId, setHouseholdId] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [lists, setLists] = useState<GroceryList[]>([]);
  const [selectedListId, setSelectedListId] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const activeLists = useMemo(
    () => lists.filter((list) => list.status === "ACTIVE"),
    [lists],
  );

  const loadHouseholdData = useCallback(async (id: string) => {
    const [restockData, listData] = await Promise.all([
      api<any>(`/api/restock?householdId=${encodeURIComponent(id)}`),
      api<any>(`/api/grocery-lists?householdId=${encodeURIComponent(id)}`),
    ]);

    setSuggestions(asArray<Suggestion>(restockData));
    const availableLists = asArray<GroceryList>(listData);
    setLists(availableLists);

    setSelectedListId((current) => {
      if (availableLists.some((list) => list.id === current && list.status === "ACTIVE")) {
        return current;
      }
      return availableLists.find((list) => list.status === "ACTIVE")?.id || "";
    });
  }, []);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await api<any>("/api/households");
      const result = asArray<Household>(data);
      setHouseholds(result);

      if (result.length > 0) {
        setHouseholdId(result[0].id);
        await loadHouseholdData(result[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load restock suggestions.");
    } finally {
      setLoading(false);
    }
  }, [loadHouseholdData]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  async function changeHousehold(id: string) {
    setHouseholdId(id);
    setSuggestions([]);
    setLists([]);
    setSelectedListId("");
    setError("");
    setMessage("");

    if (!id) return;

    setLoading(true);
    try {
      await loadHouseholdData(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load household data.");
    } finally {
      setLoading(false);
    }
  }

  async function refresh() {
    if (!householdId) return;

    setLoading(true);
    setError("");
    setMessage("");

    try {
      await loadHouseholdData(householdId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to refresh suggestions.");
    } finally {
      setLoading(false);
    }
  }

  async function addToGroceryList(item: Suggestion) {
    if (!selectedListId) {
      setError("Please select an active grocery list first.");
      return;
    }

    if (item.suggestedQuantity <= 0) {
      setError("This product does not need additional stock.");
      return;
    }

    setSavingId(item.inventoryItemId);
    setError("");
    setMessage("");

    try {
      await api(`/api/grocery-lists/${selectedListId}/items`, {
        method: "POST",
        body: JSON.stringify({
          itemName: item.productName,
          quantity: item.suggestedQuantity,
          unit: item.unit || "pcs",
          ...(item.productId ? { productId: item.productId } : {}),
          notes: "Added from Smart Restock Suggestions",
        }),
      });

      const listName = lists.find((list) => list.id === selectedListId)?.name;
      setMessage(`${item.productName} added to ${listName || "your grocery list"}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add product to grocery list.");
    } finally {
      setSavingId("");
    }
  }

  const lowStockCount = suggestions.length;
  const totalSuggested = suggestions.reduce(
    (total, item) => total + Math.max(0, item.suggestedQuantity),
    0,
  );

  if (loading && households.length === 0) {
    return (
      <main className={styles.page}>
        <div className={styles.emptyState}>Loading restock suggestions...</div>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <Link href="/" className={styles.backLink}>← Dashboard</Link>
          <h1>Smart Restock Suggestions</h1>
          <p>See which products need replenishment and add them to your shopping list.</p>
        </div>

        <div className={styles.headerActions}>
          <select
            className={styles.householdSelect}
            value={householdId}
            onChange={(event) => void changeHousehold(event.target.value)}
            disabled={households.length === 0 || loading}
            aria-label="Select household"
          >
            {households.length === 0 && <option value="">No households</option>}
            {households.map((household) => (
              <option key={household.id} value={household.id}>
                {household.name}
              </option>
            ))}
          </select>
          <button className={styles.secondaryButton} onClick={() => void refresh()} disabled={!householdId || loading}>
            Refresh
          </button>
        </div>
      </header>

      {error && <div className={styles.error} role="alert">{error}</div>}
      {message && <div className={styles.success} role="status">{message}</div>}

      <section className={styles.stats}>
        <article className={styles.statCard}>
          <span>Products needing restock</span>
          <strong>{lowStockCount}</strong>
        </article>
        <article className={styles.statCard}>
          <span>Total suggested quantity</span>
          <strong>{Number(totalSuggested.toFixed(3))}</strong>
        </article>
        <article className={styles.statCard}>
          <span>Active grocery lists</span>
          <strong>{activeLists.length}</strong>
        </article>
      </section>

      <section className={styles.panel}>
        <div className={styles.sectionHeading}>
          <div>
            <h2>Add products to a grocery list</h2>
            <p>Choose an active list before adding any suggested product.</p>
          </div>
        </div>

        <label className={styles.listSelector}>
          Active grocery list
          <select
            value={selectedListId}
            onChange={(event) => setSelectedListId(event.target.value)}
            disabled={activeLists.length === 0}
          >
            <option value="">Select an active grocery list</option>
            {activeLists.map((list) => (
              <option key={list.id} value={list.id}>{list.name}</option>
            ))}
          </select>
        </label>

        {activeLists.length === 0 && (
          <p className={styles.helperText}>
            No active grocery list found. <Link href="/grocery-lists">Create a grocery list</Link> first.
          </p>
        )}
      </section>

      <section className={styles.panel}>
        <div className={styles.sectionHeading}>
          <div>
            <h2>Products to restock</h2>
            <p>Suggestions are calculated using current, minimum and target stock.</p>
          </div>
          <span className={styles.count}>{suggestions.length} products</span>
        </div>

        {loading ? (
          <div className={styles.emptyState}>Refreshing suggestions...</div>
        ) : suggestions.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>✓</div>
            <h3>Everything looks sufficiently stocked!</h3>
            <p>No low-stock products were found for this household.</p>
          </div>
        ) : (
          <div className={styles.itemList}>
            {suggestions.map((item) => (
              <article className={styles.itemCard} key={item.inventoryItemId}>
                <div className={styles.itemTop}>
                  <div>
                    <h3>{item.productName}</h3>
                    <p>
                      {[item.brand, item.category].filter(Boolean).join(" · ") || "Grocery product"}
                    </p>
                  </div>
                  <span className={styles.lowStock}>Low stock</span>
                </div>

                <div className={styles.quantityGrid}>
                  <div>
                    <span>Current stock</span>
                    <strong>{item.currentQuantity} {item.unit || ""}</strong>
                  </div>
                  <div>
                    <span>Minimum stock</span>
                    <strong>{item.minimumStock} {item.unit || ""}</strong>
                  </div>
                  <div>
                    <span>Target stock</span>
                    <strong>{item.targetStock} {item.unit || ""}</strong>
                  </div>
                  <div className={styles.suggested}>
                    <span>Suggested purchase</span>
                    <strong>{item.suggestedQuantity} {item.unit || ""}</strong>
                  </div>
                </div>

                <div className={styles.itemFooter}>
                  <small>
                    {item.unit ? `Unit: ${item.unit}` : "No stock unit recorded; adding with default unit: pcs."}
                  </small>
                  <button
                    className={styles.primaryButton}
                    onClick={() => void addToGroceryList(item)}
                    disabled={!selectedListId || savingId === item.inventoryItemId || item.suggestedQuantity <= 0}
                  >
                    {savingId === item.inventoryItemId ? "Adding..." : "＋ Add to Grocery List"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}