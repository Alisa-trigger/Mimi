"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";

export function WhatsAppLink() {
  const [status, setStatus] = useState<{ linked: boolean; number: string | null } | null>(null);
  const [code, setCode] = useState<{ code: string; to: string | null } | null>(null);

  const load = () => fetch("/api/whatsapp/link").then((r) => r.json()).then(setStatus).catch(() => {});
  useEffect(() => { void load(); }, []);

  async function getCode() {
    const r = await fetch("/api/whatsapp/link", { method: "POST" });
    if (r.ok) setCode(await r.json());
  }
  async function unlink() {
    await fetch("/api/whatsapp/link", { method: "DELETE" });
    setCode(null);
    void load();
  }

  if (!status) return <p className="text-muted">Checking…</p>;
  if (status.linked)
    return (
      <div className="flex items-center justify-between gap-3">
        <p>Linked to {status.number} ✓</p>
        <Button variant="ghost" onClick={unlink}>Unlink</Button>
      </div>
    );
  return (
    <div className="space-y-3">
      <p className="text-muted">Talk to Mimi on WhatsApp, with text or voice notes. Reminders still arrive as app notifications.</p>
      {code ? (
        <div className="rounded-2xl bg-primary-soft p-4">
          <p>Send this message{code.to ? ` to ${code.to}` : " to Mimi's WhatsApp number"} within 15 minutes:</p>
          <p className="my-2 text-2xl font-bold tracking-wider">link {code.code}</p>
          <Button variant="ghost" onClick={load}>I sent it</Button>
        </div>
      ) : (
        <Button onClick={getCode}>Link WhatsApp</Button>
      )}
    </div>
  );
}
