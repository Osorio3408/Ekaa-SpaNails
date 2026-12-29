"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";

function urlBase64ToUint8Array(base64) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

// Activa los avisos push en ESTE celular o computador (cita nueva, cancelación, comprobante, reseña).
export default function PushToggle() {
  const [state, setState] = useState("cargando"); // cargando | no-soportado | sin-clave | apagado | encendido | bloqueado
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    (async () => {
      if (!KEY) return setState("sin-clave");
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setState("no-soportado");
      if (Notification.permission === "denied") return setState("bloqueado");
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.getSubscription();
      setState(sub ? "encendido" : "apagado");
    })().catch(() => setState("no-soportado"));
  }, []);

  async function enable() {
    setBusy(true);
    setMsg("");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setState(perm === "denied" ? "bloqueado" : "apagado");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(KEY) });
      const res = await fetch("/api/admin/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...sub.toJSON(), test: true }),
      });
      if (!res.ok) throw new Error();
      setState("encendido");
      setMsg("Listo. Te enviamos un aviso de prueba.");
    } catch {
      setMsg("No se pudieron activar los avisos en este dispositivo.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/admin/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
      setState("apagado");
    } finally {
      setBusy(false);
    }
  }

  const info = {
    "no-soportado": "Este navegador no permite avisos. En iPhone: abre la página en Safari, toca Compartir → “Agregar a inicio”, abre la app desde ese ícono y vuelve aquí.",
    "sin-clave": "Faltan las claves de avisos (VAPID) en las variables de entorno.",
    bloqueado: "Bloqueaste los avisos para este sitio. Actívalos en la configuración del navegador (permisos del sitio → Notificaciones).",
  }[state];

  return (
    <div className="space-y-2">
      {state === "cargando" ? (
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
      ) : state === "encendido" ? (
        <Button type="button" variant="outline" size="sm" onClick={disable} disabled={busy}>
          <BellOff /> Desactivar avisos en este dispositivo
        </Button>
      ) : state === "apagado" ? (
        <Button type="button" size="sm" onClick={enable} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <Bell />} Activar avisos en este dispositivo
        </Button>
      ) : null}
      {state === "encendido" && <p className="text-xs text-emerald-700">Avisos activos en este dispositivo ✓</p>}
      {info && <p className="text-xs text-ink/60">{info}</p>}
      {msg && <p className="text-xs text-ink/70">{msg}</p>}
    </div>
  );
}
