"use client";

import { useTransition } from "react";
import { Check, Loader2, Send } from "lucide-react";
import { markReminderSent } from "../../actions";
import { Button } from "@/components/ui/button";

export default function ReminderButton({ id, url, sent }) {
  const [pending, start] = useTransition();
  function onClick() {
    window.open(url, "_blank");
    const fd = new FormData();
    fd.set("id", String(id));
    start(() => markReminderSent(fd));
  }
  return (
    <Button onClick={onClick} disabled={pending} size="sm" variant={sent ? "outline" : "default"}>
      {pending ? <Loader2 className="animate-spin" /> : sent ? <Check /> : <Send />}
      {sent ? "Enviado" : "Enviar"}
    </Button>
  );
}
