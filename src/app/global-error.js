"use client";

import { useEffect } from "react";

// Último recurso si falla el diseño general de la página. Sin dependencias para que siempre cargue.
export default function GlobalError({ error, reset }) {
  useEffect(() => {
    fetch("/api/log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: error?.message || "Error global", stack: error?.stack, digest: error?.digest, path: location.pathname }),
      keepalive: true,
    }).catch(() => {});
  }, [error]);

  return (
    <html lang="es">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#FBF6F3", color: "#2B2024", margin: 0 }}>
        <main style={{ maxWidth: 420, margin: "0 auto", padding: "25vh 24px", textAlign: "center" }}>
          <h1 style={{ fontSize: 28, margin: 0 }}>Algo salió mal</h1>
          <p style={{ opacity: 0.7, fontSize: 15 }}>Intenta de nuevo en un momento.</p>
          <button
            onClick={() => reset()}
            style={{ marginTop: 16, padding: "12px 24px", borderRadius: 999, border: 0, background: "#B76E79", color: "#fff", fontSize: 15, fontWeight: 600 }}
          >
            Intentar de nuevo
          </button>
        </main>
      </body>
    </html>
  );
}
