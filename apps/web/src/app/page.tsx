import { Suspense } from "react";
import DashboardContent from "./dashboard-content";

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <main style={{ padding: "40px", fontSize: "16px" }}>
          Loading Smart Grocery Manager...
        </main>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
