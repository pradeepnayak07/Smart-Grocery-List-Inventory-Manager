"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export default function CreateHouseholdForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const householdName = name.trim();

    if (!householdName) {
      setError("Please enter a household name.");
      return;
    }

    if (householdName.length > 100) {
      setError("Household name cannot exceed 100 characters.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/households", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: householdName }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(
          data.message ||
          "Unable to create household. Please try again.",
        );
        return;
      }

      router.refresh();
    } catch {
      setError("Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <article
      className="panel"
      style={{ marginBottom: 24 }}
    >
      <div className="panel-heading">
        <div>
          <h2>Create your household</h2>
          <p>
            Start managing your groceries by creating your first household.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 12,
          alignItems: "flex-start",
        }}
      >
        <div style={{ flex: "1 1 240px" }}>
          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Enter household name"
            maxLength={100}
            required
            disabled={loading}
            style={{
              width: "100%",
              padding: "12px 14px",
              border: "1px solid #dfe7e1",
              borderRadius: 8,
              fontSize: 13,
              outlineColor: "#238653",
            }}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="primary-button"
          style={{
            border: "none",
            cursor: loading ? "not-allowed" : "pointer",
            opacity: loading ? 0.7 : 1,
          }}
        >
          {loading ? "Creating..." : "＋ Create Household"}
        </button>
      </form>

      {error && (
        <p
          role="alert"
          style={{
            color: "#c0392b",
            fontSize: 12,
            marginTop: 12,
          }}
        >
          {error}
        </p>
      )}
    </article>
  );
}
