"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const [err, setErr] = useState("");

  async function del() {
    const res = await fetch("/api/account", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: word }) });
    if (res.ok) window.location.href = "/";
    else setErr("Couldn't delete. Please try again.");
  }

  if (!open) return <Button variant="ghost" onClick={() => setOpen(true)} className="text-danger">Delete all my data</Button>;
  return (
    <div className="space-y-3">
      <p>This permanently deletes your account, lists, reminders, notes, check-ins and contacts. It can&apos;t be undone. Type <b>DELETE</b> to confirm.</p>
      <label className="sr-only" htmlFor="del">Type DELETE</label>
      <Input id="del" value={word} onChange={(e) => setWord(e.target.value)} placeholder="DELETE" />
      <div className="flex gap-2">
        <Button onClick={del} disabled={word !== "DELETE"} className="!bg-danger">Delete everything</Button>
        <Button variant="ghost" onClick={() => { setOpen(false); setWord(""); }}>Keep my data</Button>
      </div>
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
    </div>
  );
}
