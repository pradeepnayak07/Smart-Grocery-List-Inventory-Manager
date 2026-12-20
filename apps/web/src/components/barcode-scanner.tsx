"use client";

import { useEffect, useRef, useState } from "react";
import type { Html5Qrcode } from "html5-qrcode";
import styles from "./barcode-scanner.module.css";

type Category = {
  id: string;
  name: string;
};

type Product = {
  id: string;
  name: string;
  brand?: string | null;
  barcode?: string | null;
  category?: { id: string; name: string } | null;
};

type Props = {
  householdId: string;
  categories: Category[];
  onAdded: () => Promise<void>;
};

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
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
      : data.message || "Request failed.";
    throw new Error(message);
  }

  return data as T;
}

export default function BarcodeScanner({
  householdId,
  categories,
  onAdded,
}: Props) {
  const [barcode, setBarcode] = useState("");
  const [product, setProduct] = useState<Product | null>(null);
  const [unknownProduct, setUnknownProduct] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [showRegistration, setShowRegistration] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      const scanner = scannerRef.current;
      scannerRef.current = null;

      if (scanner?.isScanning) {
        void scanner.stop().catch(() => {});
      }
    };
  }, []);

  async function stopCamera() {
    const scanner = scannerRef.current;
    scannerRef.current = null;

    if (scanner?.isScanning) {
      try {
        await scanner.stop();
      } catch {
        // Scanner may already have stopped after a successful scan.
      }
    }

    if (mountedRef.current) setCameraActive(false);
  }

  async function lookupBarcode(value: string) {
    const clean = value.trim();

    if (!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(clean)) {
      setError("Enter a valid barcode containing 8, 12, 13 or 14 digits.");
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");
    setProduct(null);
    setUnknownProduct(false);
    setShowRegistration(false);
    setBarcode(clean);

    try {
      const found = await request<Product>(
        `/api/catalog/products/barcode/${encodeURIComponent(clean)}`,
      );

      setProduct(found);
      setMessage("Product found. Enter the stock details below.");
    } catch (err) {
      const text = err instanceof Error ? err.message : "Product lookup failed.";

      if (text.toLowerCase().includes("product not found")) {
        setUnknownProduct(true);
        setMessage("This barcode is not registered in your product catalog.");
      } else {
        setError(text);
      }
    } finally {
      setBusy(false);
    }
  }

  async function startCamera() {
    setError("");
    setMessage("");

    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const scanner = new Html5Qrcode("barcode-reader");
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 250, height: 150 },
          aspectRatio: 1.5,
        },
        async (decodedText) => {
          if (!mountedRef.current || !scannerRef.current) return;

          await stopCamera();
          await lookupBarcode(decodedText);
        },
        () => {},
      );

      if (mountedRef.current) setCameraActive(true);
    } catch (err) {
      scannerRef.current = null;
      setCameraActive(false);
      setError(
        err instanceof Error
          ? `Unable to start camera: ${err.message}`
          : "Unable to start camera. Check browser camera permission.",
      );
    }
  }

  async function addStock(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!householdId || !product || !barcode) return;

    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const quantity = Number(form.get("quantity"));
    const unit = String(form.get("unit") || "pcs");
    const expiresAt = String(form.get("expiresAt") || "");
    const unitCost = String(form.get("unitCost") || "");

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError("Enter a valid quantity greater than zero.");
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await request(
        `/api/inventory/barcode/${encodeURIComponent(barcode)}?householdId=${encodeURIComponent(householdId)}`,
        {
          method: "POST",
          body: JSON.stringify({
            quantity,
            unit,
            ...(expiresAt
              ? { expiresAt: new Date(`${expiresAt}T23:59:59`).toISOString() }
              : {}),
            ...(unitCost !== "" ? { unitCost: Number(unitCost) } : {}),
          }),
        },
      );

      setMessage(`${product.name} added to household inventory successfully.`);
      setProduct(null);
      setBarcode("");
      setUnknownProduct(false);

      await onAdded();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add stock.");
    } finally {
      setBusy(false);
    }
  }

  async function registerProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") || "").trim();
    const brand = String(form.get("brand") || "").trim();
    const categoryId = String(form.get("categoryId") || "");
    const aisle = String(form.get("aisle") || "").trim();

    if (!name) {
      setError("Product name is required.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      const created = await request<Product>("/api/catalog/products", {
        method: "POST",
        body: JSON.stringify({
          name,
          barcode,
          ...(brand ? { brand } : {}),
          ...(categoryId ? { categoryId } : {}),
          ...(aisle ? { aisle } : {}),
        }),
      });

      setProduct(created);
      setUnknownProduct(false);
      setShowRegistration(false);
      setMessage("Product registered. Now enter its initial stock.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to register product.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.panel}>
      <div className={styles.heading}>
        <div>
          <h2>Barcode Scanner</h2>
          <p>Scan a product or enter its barcode manually.</p>
        </div>
        <span className={styles.tag}>Camera + Manual</span>
      </div>

      <div className={styles.cameraArea}>
        <div id="barcode-reader" className={styles.reader} />
        {!cameraActive && (
          <p className={styles.cameraHint}>
            Camera preview will appear here when scanning starts.
          </p>
        )}
      </div>

      <div className={styles.actions}>
        {!cameraActive ? (
          <button
            type="button"
            className={styles.primaryButton}
            onClick={startCamera}
            disabled={busy || !householdId}
          >
            Start camera scanner
          </button>
        ) : (
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={stopCamera}
          >
            Stop camera
          </button>
        )}
      </div>

      <form
        className={styles.manualForm}
        onSubmit={(event) => {
          event.preventDefault();
          void lookupBarcode(barcode);
        }}
      >
        <label htmlFor="manual-barcode">Barcode number</label>
        <div className={styles.inputRow}>
          <input
            id="manual-barcode"
            value={barcode}
            onChange={(event) => setBarcode(event.target.value.replace(/\D/g, ""))}
            placeholder="Enter 8, 12, 13 or 14 digits"
            inputMode="numeric"
            maxLength={14}
          />
          <button className={styles.primaryButton} disabled={busy}>
            Find product
          </button>
        </div>
      </form>

      {busy && <p className={styles.info}>Please wait...</p>}
      {error && <p className={styles.error}>{error}</p>}
      {message && <p className={styles.success}>{message}</p>}

      {unknownProduct && (
        <div className={styles.formCard}>
          <h3>Register this product</h3>
          <p>Barcode: {barcode}</p>

          {!showRegistration ? (
            <button
              type="button"
              className={styles.primaryButton}
              onClick={() => setShowRegistration(true)}
            >
              Register product
            </button>
          ) : (
            <form onSubmit={registerProduct} className={styles.stockForm}>
              <label>Product name *</label>
              <input name="name" required maxLength={100} placeholder="e.g. Milk" />

              <label>Brand</label>
              <input name="brand" maxLength={100} placeholder="Brand name" />

              <label>Category</label>
              <select name="categoryId" defaultValue="">
                <option value="">No category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>

              <label>Aisle</label>
              <input name="aisle" maxLength={80} placeholder="e.g. Dairy" />

              <button className={styles.primaryButton} disabled={busy}>
                Register product
              </button>
            </form>
          )}
        </div>
      )}

      {product && (
        <div className={styles.formCard}>
          <h3>Product found</h3>
          <p><strong>{product.name}</strong></p>
          {product.brand && <p>Brand: {product.brand}</p>}
          {product.category && <p>Category: {product.category.name}</p>}
          <p>Barcode: {product.barcode || barcode}</p>

          <form onSubmit={addStock} className={styles.stockForm}>
            <h3>Add stock details</h3>

            <label>Quantity *</label>
            <input
              name="quantity"
              type="number"
              min="0.001"
              max="9999999.999"
              step="0.001"
              defaultValue="1"
              required
            />

            <label>Unit *</label>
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

            <label>Expiry date (optional)</label>
            <input name="expiresAt" type="date" />

            <label>Unit cost (optional)</label>
            <input
              name="unitCost"
              type="number"
              min="0"
              max="99999999.99"
              step="0.01"
              placeholder="e.g. 45.00"
            />

            <button className={styles.primaryButton} disabled={busy}>
              Add to Inventory
            </button>
          </form>
        </div>
      )}
    </section>
  );
}