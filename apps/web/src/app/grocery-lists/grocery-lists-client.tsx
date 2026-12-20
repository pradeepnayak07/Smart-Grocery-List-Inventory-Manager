"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import styles from "./grocery-lists.module.css";

type Household = {
  id: string;
  name: string;
};

type GroceryItem = {
  id: string;
  itemName: string;
  quantity: number;
  unit?: string | null;
  isChecked: boolean;
  notes?: string | null;
  product?: { id: string; name: string; aisle?: string | null } | null;
};

type GroceryList = {
  id: string;
  name: string;
  status: "ACTIVE" | "COMPLETED" | "ARCHIVED";
  _count?: { items?: number };
  items?: GroceryItem[];
};

type AisleGroup = {
  aisle: string;
  itemCount: number;
  items: GroceryItem[];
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
  if (Array.isArray(data?.groceryLists)) return data.groceryLists;
  if (Array.isArray(data?.lists)) return data.lists;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

function statusLabel(status: GroceryList["status"]) {
  if (status === "COMPLETED") return "Completed";
  if (status === "ARCHIVED") return "Archived";
  return "Active";
}

export default function GroceryListsClient() {
  const [households, setHouseholds] = useState<Household[]>([]);
  const [householdId, setHouseholdId] = useState("");
  const [lists, setLists] = useState<GroceryList[]>([]);
  const [selectedList, setSelectedList] = useState<GroceryList | null>(null);
  const [items, setItems] = useState<GroceryItem[]>([]);
  const [aisleGroups, setAisleGroups] = useState<AisleGroup[]>([]);
  const [showAisles, setShowAisles] = useState(false);

  const [newListName, setNewListName] = useState("");
  const [newItemName, setNewItemName] = useState("");
  const [newQuantity, setNewQuantity] = useState("1");
  const [newUnit, setNewUnit] = useState("pcs");
  const [newNotes, setNewNotes] = useState("");
  const [renameValue, setRenameValue] = useState("");
  const [isRenaming, setIsRenaming] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const activeList = selectedList?.status === "ACTIVE";

  const completedCount = useMemo(
    () => items.filter((item) => item.isChecked).length,
    [items],
  );

  const duplicateItems = useMemo(() => {
    const seen = new Set<string>();

    return items.filter((item) => {
      const key = item.product?.id
        ? `product:${item.product.id}`
        : `text:${item.itemName.trim().toLowerCase()}::${(item.unit || "").trim().toLowerCase()}`;

      if (seen.has(key)) return true;

      seen.add(key);
      return false;
    });
  }, [items]);
  const progress = items.length
    ? Math.round((completedCount / items.length) * 100)
    : 0;

  const loadLists = useCallback(async (id: string, preferredId?: string) => {
    const data = await api<any>(
      `/api/grocery-lists?householdId=${encodeURIComponent(id)}`,
    );
    const result = asArray<GroceryList>(data);
    setLists(result);

    const next =
      result.find((list) => list.id === preferredId) ||
      result.find((list) => list.id === selectedList?.id) ||
      result[0] ||
      null;

    setSelectedList(next);

    if (next) {
      const detail = await api<GroceryList>(`/api/grocery-lists/${next.id}`);
      setSelectedList(detail);
      setItems(Array.isArray(detail.items) ? detail.items : []);
    } else {
      setItems([]);
    }

    setShowAisles(false);
    setAisleGroups([]);
  }, [selectedList?.id]);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await api<any>("/api/households");
      const result = asArray<Household>(data);
      setHouseholds(result);

      if (result.length > 0) {
        setHouseholdId(result[0].id);
        await loadLists(result[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load grocery lists.");
    } finally {
      setLoading(false);
    }
  }, [loadLists]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  async function refreshSelected(preferredId?: string) {
    if (!householdId) return;
    await loadLists(householdId, preferredId);
  }

  async function handleHouseholdChange(id: string) {
    setHouseholdId(id);
    setSelectedList(null);
    setItems([]);
    setError("");
    setMessage("");

    if (!id) return;

    setLoading(true);
    try {
      await loadLists(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load lists.");
    } finally {
      setLoading(false);
    }
  }

  async function createList(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newListName.trim() || !householdId) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const created = await api<GroceryList>(
        `/api/grocery-lists?householdId=${encodeURIComponent(householdId)}`,
        {
          method: "POST",
          body: JSON.stringify({ name: newListName.trim() }),
        },
      );

      setNewListName("");
      await refreshSelected(created.id);
      setMessage("Grocery list created successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create list.");
    } finally {
      setSaving(false);
    }
  }

  async function selectList(list: GroceryList) {
    setError("");
    setMessage("");
    setSelectedList(list);
    setShowAisles(false);

    try {
      const detail = await api<GroceryList>(`/api/grocery-lists/${list.id}`);
      setSelectedList(detail);
      setItems(Array.isArray(detail.items) ? detail.items : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load list items.");
    }
  }

  async function addItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedList || !newItemName.trim()) return;

    const quantity = Number(newQuantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError("Quantity must be greater than zero.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      await api(`/api/grocery-lists/${selectedList.id}/items`, {
        method: "POST",
        body: JSON.stringify({
          itemName: newItemName.trim(),
          quantity,
          unit: newUnit.trim() || "pcs",
          notes: newNotes.trim() || undefined,
        }),
      });

      setNewItemName("");
      setNewQuantity("1");
      setNewNotes("");
      await refreshSelected(selectedList.id);
      setMessage("Item added to your grocery list.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add item.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleItem(item: GroceryItem) {
    if (!selectedList || !activeList) return;

    setError("");
    try {
      await api(`/api/grocery-lists/${selectedList.id}/items/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isChecked: !item.isChecked }),
      });
      await refreshSelected(selectedList.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update item.");
    }
  }

  async function deleteItem(item: GroceryItem) {
    if (!selectedList || !activeList) return;
    setError("");

    try {
      await api(`/api/grocery-lists/${selectedList.id}/items/${item.id}`, {
        method: "DELETE",
      });
      await refreshSelected(selectedList.id);
      setMessage("Item removed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to remove item.");
    }
  }

  async function removeDuplicateItems() {
    if (!selectedList || !activeList || saving || showAisles) return;

    if (duplicateItems.length === 0) return;

    const duplicateSummary = duplicateItems
      .map((item) => `• ${item.itemName} — ${item.quantity} ${item.unit || ""}`)
      .join("\n");

    const confirmed = window.confirm(
      `Remove ${duplicateItems.length} duplicate item(s) from "${selectedList.name}"?\n\n` +
      `The first occurrence of each item will be kept.\n\n` +
      `${duplicateSummary}\n\n` +
      `This action cannot be undone. Continue?`
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");
    setMessage("");

    let removedCount = 0;

    try {
      for (const item of duplicateItems) {
        await api(
          `/api/grocery-lists/${selectedList.id}/items/${item.id}`,
          { method: "DELETE" },
        );

        removedCount++;
      }

      await refreshSelected(selectedList.id);
      setMessage(`${removedCount} duplicate item(s) removed successfully.`);
    } catch (err) {
      await refreshSelected(selectedList.id).catch(() => undefined);

      setError(
        `${removedCount} duplicate item(s) removed before an error: ${
          err instanceof Error ? err.message : "Unable to remove duplicates."
        }`,
      );
    } finally {
      setSaving(false);
    }
  }
  async function renameList(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedList || !renameValue.trim()) return;

    setSaving(true);
    setError("");

    try {
      await api(`/api/grocery-lists/${selectedList.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: renameValue.trim() }),
      });
      setIsRenaming(false);
      await refreshSelected(selectedList.id);
      setMessage("List name updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to rename list.");
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(status: GroceryList["status"]) {
    if (!selectedList) return;
    setSaving(true);
    setError("");

    try {
      await api(`/api/grocery-lists/${selectedList.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await refreshSelected(selectedList.id);
      setMessage(`List status changed to ${statusLabel(status)}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update status.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteList() {
    if (!selectedList) return;
    if (!window.confirm(`Delete "${selectedList.name}" permanently?`)) return;

    setSaving(true);
    setError("");

    try {
      await api(`/api/grocery-lists/${selectedList.id}`, {
        method: "DELETE",
      });
      setMessage("Grocery list deleted.");
      await loadLists(householdId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete list.");
    } finally {
      setSaving(false);
    }
  }

  async function loadAisles() {
    if (!selectedList) return;
    setError("");

    try {
      const data = await api<any>(
        `/api/grocery-lists/${selectedList.id}/items/sorted-by-aisle`,
      );
      setAisleGroups(Array.isArray(data.groups) ? data.groups : []);
      setShowAisles(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sort by aisle.");
    }
  }

  function showNormalItems() {
    setShowAisles(false);
    setAisleGroups([]);
  }

  if (loading) {
    return (
      <main className={styles.page}>
        <div className={styles.loading}>Loading your grocery lists...</div>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <div>
            <Link href="/" className={styles.backLink}>← Dashboard</Link>
            <p className={styles.eyebrow}>PLAN YOUR SHOPPING</p>
            <h1>Grocery Lists</h1>
            <p className={styles.subtitle}>
              Organise your shopping and keep track of every item.
            </p>
          </div>
          <div className={styles.headerIcon}>🛒</div>
        </header>

        {error && <div className={styles.error}>{error}</div>}
        {message && <div className={styles.success}>{message}</div>}

        {households.length === 0 ? (
          <section className={styles.emptyState}>
            <h2>No household found</h2>
            <p>Create or join a household before managing grocery lists.</p>
            <Link href="/households" className={styles.primaryLink}>
              Open Households
            </Link>
          </section>
        ) : (
          <>
            <section className={styles.toolbar}>
              <label className={styles.fieldLabel}>
                Household
                <select
                  value={householdId}
                  onChange={(event) => void handleHouseholdChange(event.target.value)}
                >
                  {households.map((household) => (
                    <option key={household.id} value={household.id}>
                      {household.name}
                    </option>
                  ))}
                </select>
              </label>
            </section>

            <div className={styles.layout}>
              <aside className={styles.sidebar}>
                <div className={styles.sectionHeading}>
                  <h2>Your lists</h2>
                  <span>{lists.length}</span>
                </div>

                <form className={styles.createForm} onSubmit={createList}>
                  <input
                    value={newListName}
                    onChange={(event) => setNewListName(event.target.value)}
                    placeholder="New list name"
                    maxLength={100}
                    required
                  />
                  <button type="submit" disabled={saving || !newListName.trim()}>
                    + Create list
                  </button>
                </form>

                <div className={styles.listStack}>
                  {lists.map((list) => (
                    <button
                      type="button"
                      key={list.id}
                      onClick={() => void selectList(list)}
                      className={`${styles.listButton} ${
                        selectedList?.id === list.id ? styles.listButtonActive : ""
                      }`}
                    >
                      <span className={styles.listButtonName}>{list.name}</span>
                      <span className={styles.listButtonMeta}>
                        {statusLabel(list.status)} · {list._count?.items ?? 0} items
                      </span>
                    </button>
                  ))}

                  {lists.length === 0 && (
                    <p className={styles.muted}>No lists yet. Create your first list above.</p>
                  )}
                </div>
              </aside>

              <section className={styles.content}>
                {!selectedList ? (
                  <div className={styles.emptyState}>
                    <div className={styles.emptyIcon}>📝</div>
                    <h2>Your shopping starts here</h2>
                    <p>Create a grocery list or select an existing one.</p>
                  </div>
                ) : (
                  <>
                    <div className={styles.listHeader}>
                      <div className={styles.listTitleArea}>
                        {isRenaming ? (
                          <form className={styles.renameForm} onSubmit={renameList}>
                            <input
                              value={renameValue}
                              onChange={(event) => setRenameValue(event.target.value)}
                              maxLength={100}
                              required
                              autoFocus
                            />
                            <button disabled={saving}>Save</button>
                            <button type="button" className={styles.lightButton} onClick={() => setIsRenaming(false)}>
                              Cancel
                            </button>
                          </form>
                        ) : (
                          <>
                            <h2>{selectedList.name}</h2>
                            <span className={`${styles.status} ${styles[selectedList.status.toLowerCase()]}`}>
                              {statusLabel(selectedList.status)}
                            </span>
                          </>
                        )}
                      </div>

                      <div className={styles.actions}>
                        {!isRenaming && (
                          <button
                            className={styles.lightButton}
                            onClick={() => {
                              setRenameValue(selectedList.name);
                              setIsRenaming(true);
                            }}
                          >
                            Rename
                          </button>
                        )}
                        <button className={styles.dangerButton} onClick={() => void deleteList()} disabled={saving}>
                          Delete
                        </button>
                      </div>
                    </div>

                    <div className={styles.progressCard}>
                      <div className={styles.progressTop}>
                        <div>
                          <strong>Shopping progress</strong>
                          <p>{completedCount} of {items.length} items completed</p>
                        </div>
                        <strong className={styles.progressPercent}>{progress}%</strong>
                      </div>
                      <div className={styles.progressTrack}>
                        <div className={styles.progressFill} style={{ width: `${progress}%` }} />
                      </div>
                    </div>

                    <div className={styles.itemToolbar}>
                      <h3>Shopping items</h3>
                      <div className={styles.viewActions}>
                      {!showAisles && activeList && (
                        <button
                          type="button"
                          className={styles.dangerButton}
                          onClick={() => void removeDuplicateItems()}
                          disabled={saving || duplicateItems.length === 0}
                          title="Keep the first copy and remove later duplicates"
                        >
                          {saving
                            ? "Cleaning..."
                            : `Remove duplicates (${duplicateItems.length})`}
                        </button>
                      )}
                        {showAisles ? (
                          <button className={styles.lightButton} onClick={showNormalItems}>
                            Normal view
                          </button>
                        ) : (
                          <button className={styles.lightButton} onClick={() => void loadAisles()}>
                            Sort by aisle
                          </button>
                        )}
                      </div>
                    </div>

                    {activeList && (
                      <form className={styles.addItemForm} onSubmit={addItem}>
                        <div className={styles.addItemMain}>
                          <input
                            value={newItemName}
                            onChange={(event) => setNewItemName(event.target.value)}
                            placeholder="What do you need to buy?"
                            maxLength={150}
                            required
                          />
                          <input
                            type="number"
                            min="0.001"
                            max="9999999.999"
                            step="0.001"
                            value={newQuantity}
                            onChange={(event) => setNewQuantity(event.target.value)}
                            aria-label="Quantity"
                            required
                          />
                          <input
                            value={newUnit}
                            onChange={(event) => setNewUnit(event.target.value)}
                            placeholder="Unit"
                            maxLength={30}
                            aria-label="Unit"
                          />
                          <button type="submit" disabled={saving || !newItemName.trim()}>
                            Add item
                          </button>
                        </div>
                        <input
                          className={styles.notesInput}
                          value={newNotes}
                          onChange={(event) => setNewNotes(event.target.value)}
                          placeholder="Notes (optional)"
                          maxLength={500}
                        />
                      </form>
                    )}

                    {showAisles ? (
                      <div className={styles.itemsArea}>
                        {aisleGroups.length === 0 ? (
                          <p className={styles.muted}>No items available to group by aisle.</p>
                        ) : (
                          aisleGroups.map((group) => (
                            <div className={styles.aisleGroup} key={group.aisle}>
                              <div className={styles.aisleHeading}>
                                <h4>{group.aisle}</h4>
                                <span>{group.itemCount} items</span>
                              </div>
                              {group.items.map((item) => (
                                <div className={`${styles.itemRow} ${item.isChecked ? styles.itemChecked : ""}`} key={item.id}>
                                  <span className={styles.itemName}>{item.itemName}</span>
                                  <span className={styles.itemQuantity}>{item.quantity} {item.unit || ""}</span>
                                </div>
                              ))}
                            </div>
                          ))
                        )}
                      </div>
                    ) : (
                      <div className={styles.itemsArea}>
                        {items.map((item) => (
                          <div className={`${styles.itemRow} ${item.isChecked ? styles.itemChecked : ""}`} key={item.id}>
                            <label className={styles.itemCheck}>
                              <input
                                type="checkbox"
                                checked={item.isChecked}
                                disabled={!activeList}
                                onChange={() => void toggleItem(item)}
                              />
                              <span className={styles.checkmark} />
                            </label>
                            <div className={styles.itemDetails}>
                              <span className={styles.itemName}>{item.itemName}</span>
                              {item.notes && <span className={styles.itemNotes}>{item.notes}</span>}
                            </div>
                            <span className={styles.itemQuantity}>
                              {item.quantity} {item.unit || ""}
                            </span>
                            {activeList && (
                              <button
                                className={styles.removeButton}
                                onClick={() => void deleteItem(item)}
                                aria-label={`Remove ${item.itemName}`}
                                title="Remove item"
                              >
                                ×
                              </button>
                            )}
                          </div>
                        ))}

                        {items.length === 0 && (
                          <div className={styles.emptyItems}>
                            <span>🧺</span>
                            <strong>This list is empty</strong>
                            <p>Add your first shopping item above.</p>
                          </div>
                        )}
                      </div>
                    )}

                    <div className={styles.statusActions}>
                      {selectedList.status === "ACTIVE" && (
                        <button
                          className={styles.completeButton}
                          onClick={() => void changeStatus("COMPLETED")}
                          disabled={saving}
                        >
                          Mark list completed
                        </button>
                      )}
                      {selectedList.status === "COMPLETED" && (
                        <button
                          className={styles.completeButton}
                          onClick={() => void changeStatus("ACTIVE")}
                          disabled={saving}
                        >
                          Reactivate list
                        </button>
                      )}
                      {selectedList.status !== "ARCHIVED" && (
                        <button
                          className={styles.lightButton}
                          onClick={() => void changeStatus("ARCHIVED")}
                          disabled={saving}
                        >
                          Archive list
                        </button>
                      )}
                      {selectedList.status === "ARCHIVED" && (
                        <button
                          className={styles.completeButton}
                          onClick={() => void changeStatus("ACTIVE")}
                          disabled={saving}
                        >
                          Restore list
                        </button>
                      )}
                    </div>
                  </>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </main>
  );
}