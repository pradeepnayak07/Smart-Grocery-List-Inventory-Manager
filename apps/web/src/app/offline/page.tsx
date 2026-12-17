import Link from "next/link";

export const metadata = {
  title: "You are offline | Smart Grocery Manager",
  description: "Reconnect to continue managing your groceries.",
};

export default function OfflinePage() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        background: "#f7faf7",
        color: "#183326",
        textAlign: "center",
      }}
    >
      <section style={{ maxWidth: "440px" }}>
        <div style={{ fontSize: "64px", marginBottom: "16px" }}>🛒</div>
        <h1 style={{ fontSize: "30px", marginBottom: "12px" }}>
          You are offline
        </h1>
        <p style={{ color: "#587064", lineHeight: 1.7, marginBottom: "24px" }}>
          Smart Grocery Manager cannot connect right now. Please check your
          internet connection and try again. Your private grocery data is not
          stored in the offline cache.
        </p>
        <Link
          href="/"
          style={{
            display: "inline-block",
            padding: "12px 22px",
            borderRadius: "10px",
            background: "#21834d",
            color: "#ffffff",
            textDecoration: "none",
            fontWeight: 600,
          }}
        >
          Try again
        </Link>
      </section>
    </main>
  );
}