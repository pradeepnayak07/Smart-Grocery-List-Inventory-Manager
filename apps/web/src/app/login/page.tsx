import { Suspense } from "react";
import LoginForm from "./login-form";
import styles from "../auth.module.css";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className={styles.page}>
          <section className={styles.card}>
            Loading login...
          </section>
        </main>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
