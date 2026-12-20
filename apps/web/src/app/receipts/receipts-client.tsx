"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import styles from "./receipts.module.css";

type Household = { id: string; name: string };
type Product = { id: string; name: string; brand?: string | null };

type ReceiptItem = {
  id: string;
  itemName: string;
  productId?: string | null;
  quantity?: number | string | null;
  unit?: string | null;
  amount?: number | string | null;
  product?: Product | null;
};

type Receipt = {
  id: string;
  merchant?: string | null;
  purchasedAt?: string | null;
  totalAmount?: number | string | null;
  currencyCode?: string | null;
  rawText?: string;
  status: "PENDING" | "CONFIRMED" | "REJECTED";
  createdAt: string;
  items?: ReceiptItem[];
};

type Draft = {
  productId: string;
  quantity: string;
  unit: string;
  amount: string;
};

async function api<T>(url: string, options: RequestInit = {}): Promise<T> {
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;

  const response = await fetch(url, {
    ...options,
    cache: "no-store",
    headers: {
      ...(!isFormData && options.body
        ? { "Content-Type": "application/json" }
        : {}),
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = Array.isArray(data.message)
      ? data.message.join(", ")
      : data.message || data.error;
    throw new Error(message || `Request failed (${response.status})`);
  }

  return data as T;
}

function asArray<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];

  if (data && typeof data === "object") {
    const value = data as Record<string, unknown>;

    for (const key of ["data", "items", "receipts", "households", "products"]) {
      if (Array.isArray(value[key])) return value[key] as T[];
    }
  }

  return [];
}

function money(
  value?: number | string | null,
  currencyCode?: string | null,
) {
  if (value === null || value === undefined || value === "") return "\u2014";

  const amount = Number(value);
  if (!Number.isFinite(amount)) return "\u2014";

  const supportedCurrencies = ["INR", "USD", "EUR", "GBP"];
  const requestedCurrency = (currencyCode ?? "INR").toUpperCase();
  const currency = supportedCurrencies.includes(requestedCurrency)
    ? requestedCurrency
    : "INR";

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}


function dateLabel(value?: string | null) {
  if (!value) return "Date not detected";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function makeDrafts(items: ReceiptItem[]) {
  const result: Record<string, Draft> = {};

  for (const item of items) {
    result[item.id] = {
      productId: item.productId || "",
      quantity:
        item.quantity === null || item.quantity === undefined
          ? ""
          : String(item.quantity),
      unit: item.unit || "pcs",
      amount:
        item.amount === null || item.amount === undefined
          ? ""
          : String(item.amount),
    };
  }

  return result;
}

export default function ReceiptsClient() {
  const [households, setHouseholds] = useState<Household[]>([]);
  const [householdId, setHouseholdId] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [selected, setSelected] = useState<Receipt | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [savingItem, setSavingItem] = useState("");
  const [actionLoading, setActionLoading] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const pendingCount = useMemo(
    () => receipts.filter((receipt) => receipt.status === "PENDING").length,
    [receipts],
  );

  const loadReceipts = useCallback(async (id: string) => {
    const data = await api<unknown>(
      `/api/receipts?householdId=${encodeURIComponent(id)}`,
    );

    const rows = asArray<Receipt>(data);
    setReceipts(rows);
    return rows;
  }, []);

  const loadReceipt = useCallback(async (id: string) => {
    const detail = await api<Receipt>(`/api/receipts/${id}`);
    setSelected(detail);
    setDrafts(makeDrafts(detail.items || []));
    return detail;
  }, []);

  const refreshSelected = useCallback(async () => {
    if (!householdId) return;

    const rows = await loadReceipts(householdId);

    if (selected?.id && rows.some((row) => row.id === selected.id)) {
      await loadReceipt(selected.id);
    } else if (rows.length > 0) {
      await loadReceipt(rows[0].id);
    } else {
      setSelected(null);
      setDrafts({});
    }
  }, [householdId, loadReceipt, loadReceipts, selected?.id]);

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

        const first = householdRows[0];

        if (first) {
          setHouseholdId(first.id);
          const rows = await loadReceipts(first.id);

          if (!cancelled && rows.length > 0) {
            await loadReceipt(rows[0].id);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Unable to load receipts.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void initialise();

    return () => {
      cancelled = true;
    };
  }, [loadReceipt, loadReceipts]);

  async function changeHousehold(id: string) {
    setHouseholdId(id);
    setSelected(null);
    setDrafts({});
    setError("");
    setSuccess("");

    if (!id) {
      setReceipts([]);
      return;
    }

    try {
      const rows = await loadReceipts(id);
      if (rows.length > 0) await loadReceipt(rows[0].id);
      else {
        setSelected(null);
        setDrafts({});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load receipts.");
    }
  }

  async function scanReceipt(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!householdId || !file) {
      setError("Please select a household and receipt image.");
      return;
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Only JPG, PNG and WEBP images are supported.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("Image size must not exceed 10 MB.");
      return;
    }

    setUploading(true);
    setError("");
    setSuccess("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const result = await api<{ receipt: Receipt; message?: string }>(
        `/api/receipts/scan?householdId=${encodeURIComponent(householdId)}`,
        { method: "POST", body: formData },
      );

      setFile(null);
      const input = document.getElementById(
        "receipt-image",
      ) as HTMLInputElement | null;
      if (input) input.value = "";

      await loadReceipts(householdId);

      if (result.receipt?.id) {
        await loadReceipt(result.receipt.id);
      }

      setSuccess(
        "Receipt scanned successfully. Review and complete its items before confirmation.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Receipt scan failed.");
    } finally {
      setUploading(false);
    }
  }

  function updateDraft(itemId: string, field: keyof Draft, value: string) {
    setDrafts((current) => ({
      ...current,
      [itemId]: {
        ...(current[itemId] || {
          productId: "",
          quantity: "",
          unit: "pcs",
          amount: "",
        }),
        [field]: value,
      },
    }));
  }

  async function saveItem(item: ReceiptItem) {
    if (!selected || selected.status !== "PENDING") return;

    const draft = drafts[item.id];
    if (!draft) return;

    const quantity =
      draft.quantity.trim() === "" ? null : Number(draft.quantity);
    const amount =
      draft.amount.trim() === "" ? null : Number(draft.amount);

    if (quantity !== null && (!Number.isFinite(quantity) || quantity <= 0)) {
      setError(`Enter a valid quantity for ${item.itemName}.`);
      return;
    }

    if (amount !== null && (!Number.isFinite(amount) || amount < 0)) {
      setError(`Enter a valid amount for ${item.itemName}.`);
      return;
    }

    setSavingItem(item.id);
    setError("");
    setSuccess("");

    try {
      await api(`/api/receipts/${selected.id}/items/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          productId: draft.productId || null,
          quantity,
          unit: draft.unit.trim() || null,
          amount,
        }),
      });

      await loadReceipt(selected.id);
      setSuccess(`${item.itemName} updated.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update item.");
    } finally {
      setSavingItem("");
    }
  }

  const canConfirm = useMemo(() => {
    if (!selected || selected.status !== "PENDING") return false;
    if (!selected.items?.length) return false;

    return selected.items.every((item) => {
      const draft = drafts[item.id];
      if (!draft) return false;

      return (
        Boolean(draft.productId) &&
        Number(draft.quantity) > 0 &&
        Boolean(draft.unit.trim())
      );
    });
  }, [drafts, selected]);

  async function confirmReceipt() {
    if (!selected || !canConfirm) return;

    const confirmed = window.confirm(
      "Confirm this receipt? This will add its items to household inventory and update price history.",
    );

    if (!confirmed) return;

    setActionLoading("confirm");
    setError("");
    setSuccess("");

    try {
      await api(`/api/receipts/${selected.id}/confirm`, {
        method: "POST",
      });

      await loadReceipts(householdId);
      await loadReceipt(selected.id);
      setSuccess("Receipt confirmed. Inventory and price history were updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to confirm receipt.");
    } finally {
      setActionLoading("");
    }
  }

  async function rejectReceipt() {
    if (!selected || selected.status !== "PENDING") return;

    const confirmed = window.confirm(
      "Reject this receipt? Rejected receipts will not update inventory.",
    );

    if (!confirmed) return;

    setActionLoading("reject");
    setError("");
    setSuccess("");

    try {
      await api(`/api/receipts/${selected.id}/reject`, {
        method: "POST",
      });

      await loadReceipts(householdId);
      await loadReceipt(selected.id);
      setSuccess("Receipt rejected. Inventory was not changed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to reject receipt.");
    } finally {
      setActionLoading("");
    }
  }

  if (loading) {
    return (
      <main className={styles.page}>
        <div className={styles.loading}>Loading receipt workspace...</div>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>HOUSEHOLD WORKSPACE</p>
          <h1>Receipts</h1>
          <p className={styles.subtitle}>
            Scan bills, review detected items and update your inventory.
          </p>
        </div>

        <div className={styles.householdSelect}>
          <label htmlFor="household-select">Household</label>
          <select
            id="household-select"
            value={householdId}
            onChange={(event) => void changeHousehold(event.target.value)}
          >
            {households.map((household) => (
              <option key={household.id} value={household.id}>
                {household.name}
              </option>
            ))}
          </select>
        </div>
      </header>

      {error && <div className={styles.error} role="alert">{error}</div>}
      {success && <div className={styles.success} role="status">{success}</div>}

      {!households.length ? (
        <section className={styles.empty}>
          <h2>No household found</h2>
          <p>Create or join a household before scanning receipts.</p>
        </section>
      ) : (
        <>
          <section className={styles.stats}>
            <article>
              <span>Total receipts</span>
              <strong>{receipts.length}</strong>
            </article>
            <article>
              <span>Waiting for review</span>
              <strong>{pendingCount}</strong>
            </article>
            <article>
              <span>Catalog products</span>
              <strong>{products.length}</strong>
            </article>
          </section>

          <section className={styles.uploadPanel}>
            <div>
              <p className={styles.eyebrow}>NEW RECEIPT</p>
              <h2>Scan a receipt image</h2>
              <p>
                Upload a clear JPG, PNG or WEBP image. Maximum file size: 10 MB.
              </p>
            </div>

            <form className={styles.uploadForm} onSubmit={scanReceipt}>
              <input
                id="receipt-image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => setFile(event.target.files?.[0] || null)}
              />
              {file && <span className={styles.fileName}>{file.name}</span>}
              <button
                type="submit"
                className={styles.primaryButton}
                disabled={!file || uploading}
              >
                {uploading ? "Scanning receipt..." : "Scan receipt"}
              </button>
            </form>
          </section>

          <div className={styles.workspace}>
            <section className={styles.historyPanel}>
              <div className={styles.sectionHeading}>
                <div>
                  <h2>Receipt history</h2>
                  <p>Select a receipt to review its details.</p>
                </div>
              </div>

              {receipts.length === 0 ? (
                <div className={styles.emptySmall}>
                  <span>🧾</span>
                  <strong>No receipts yet</strong>
                  <p>Upload your first receipt image to get started.</p>
                </div>
              ) : (
                <div className={styles.receiptList}>
                  {receipts.map((receipt) => (
                    <button
                      type="button"
                      key={receipt.id}
                      className={`${styles.receiptRow} ${
                        selected?.id === receipt.id ? styles.receiptSelected : ""
                      }`}
                      onClick={() => {
                        setError("");
                        setSuccess("");
                        void loadReceipt(receipt.id).catch((err) =>
                          setError(
                            err instanceof Error
                              ? err.message
                              : "Unable to open receipt.",
                          ),
                        );
                      }}
                    >
                      <span className={styles.receiptIcon}>🧾</span>
                      <span className={styles.receiptSummary}>
                        <strong>{receipt.merchant || "Unknown merchant"}</strong>
                        <small>{dateLabel(receipt.purchasedAt || receipt.createdAt)}</small>
                        <small>{receipt.items?.length ?? 0} items</small>
                      </span>
                      <span className={styles.receiptAmount}>
                        {money(receipt.totalAmount, receipt.currencyCode)}
                        <span className={`${styles.status} ${styles[receipt.status.toLowerCase()]}`}>
                          {receipt.status}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className={styles.detailPanel}>
              {!selected ? (
                <div className={styles.emptyDetail}>
                  <span>📄</span>
                  <h2>Select a receipt</h2>
                  <p>Receipt details and detected items will appear here.</p>
                </div>
              ) : (
                <>
                  <div className={styles.detailHeader}>
                    <div>
                      <p className={styles.eyebrow}>RECEIPT DETAILS</p>
                      <h2>{selected.merchant || "Unknown merchant"}</h2>
                      <p>{dateLabel(selected.purchasedAt)}</p>
                    </div>
                    <span className={`${styles.status} ${styles[selected.status.toLowerCase()]}`}>
                      {selected.status}
                    </span>
                  </div>

                  <div className={styles.totalBox}>
                    <span>Receipt total detected</span>
                    <strong>{money(selected.totalAmount, selected.currencyCode)}</strong>
                  </div>

                  <div className={styles.itemsHeading}>
                    <div>
                      <h3>Detected items</h3>
                      <p>
                        Match each item with a catalog product and enter quantity.
                      </p>
                    </div>
                    <span>{selected.items?.length || 0} items</span>
                  </div>

                  {!selected.items?.length ? (
                    <div className={styles.emptySmall}>
                      No line items were detected in this receipt.
                    </div>
                  ) : (
                    <div className={styles.itemList}>
                      {selected.items.map((item) => {
                        const draft = drafts[item.id] || {
                          productId: "",
                          quantity: "",
                          unit: "pcs",
                          amount: "",
                        };

                        return (
                          <article className={styles.itemCard} key={item.id}>
                            <div className={styles.itemTitle}>
                              <strong>{item.itemName}</strong>
                              <span>{money(draft.amount, selected.currencyCode)}</span>
                            </div>

                            {selected.status === "PENDING" ? (
                              <>
                                <label>
                                  Match catalog product
                                  <select
                                    value={draft.productId}
                                    onChange={(event) =>
                                      updateDraft(item.id, "productId", event.target.value)
                                    }
                                  >
                                    <option value="">Select a product</option>
                                    {products.map((product) => (
                                      <option key={product.id} value={product.id}>
                                        {product.name}
                                        {product.brand ? ` — ${product.brand}` : ""}
                                      </option>
                                    ))}
                                  </select>
                                </label>

                                <div className={styles.fieldGrid}>
                                  <label>
                                    Quantity
                                    <input
                                      type="number"
                                      min="0.001"
                                      step="0.001"
                                      value={draft.quantity}
                                      placeholder="e.g. 1"
                                      onChange={(event) =>
                                        updateDraft(item.id, "quantity", event.target.value)
                                      }
                                    />
                                  </label>

                                  <label>
                                    Unit
                                    <input
                                      type="text"
                                      maxLength={30}
                                      value={draft.unit}
                                      placeholder="pcs, kg, litre"
                                      onChange={(event) =>
                                        updateDraft(item.id, "unit", event.target.value)
                                      }
                                    />
                                  </label>

                                  <label>
                                    Item amount (₹)
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.01"
                                      value={draft.amount}
                                      placeholder="0.00"
                                      onChange={(event) =>
                                        updateDraft(item.id, "amount", event.target.value)
                                      }
                                    />
                                  </label>
                                </div>

                                <button
                                  type="button"
                                  className={styles.saveButton}
                                  disabled={savingItem === item.id}
                                  onClick={() => void saveItem(item)}
                                >
                                  {savingItem === item.id ? "Saving..." : "Save item"}
                                </button>
                              </>
                            ) : (
                              <p className={styles.mappedProduct}>
                                Product: {item.product?.name || "Not mapped"} · Quantity:{" "}
                                {item.quantity ?? "—"} {item.unit || ""}
                              </p>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}

                  {selected.status === "PENDING" && (
                    <div className={styles.actions}>
                      <p>
                        Save all item details before confirming. Confirmation adds
                        stock to inventory and records item prices.
                      </p>
                      <div>
                        <button
                          type="button"
                          className={styles.rejectButton}
                          disabled={Boolean(actionLoading)}
                          onClick={() => void rejectReceipt()}
                        >
                          {actionLoading === "reject" ? "Rejecting..." : "Reject receipt"}
                        </button>
                        <button
                          type="button"
                          className={styles.primaryButton}
                          disabled={!canConfirm || Boolean(actionLoading) || Boolean(savingItem)}
                          onClick={() => void confirmReceipt()}
                        >
                          {actionLoading === "confirm" ? "Confirming..." : "Confirm & update inventory"}
                        </button>
                      </div>
                      {!canConfirm && (
                        <small>
                          Select a product and enter a valid quantity and unit for every item.
                        </small>
                      )}
                    </div>
                  )}

                  {selected.rawText && (
                    <details className={styles.rawText}>
                      <summary>View original OCR text</summary>
                      <pre>{selected.rawText}</pre>
                    </details>
                  )}
                </>
              )}
            </section>
          </div>
        </>
      )}
    </main>
  );
}
