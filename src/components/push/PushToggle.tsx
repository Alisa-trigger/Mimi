"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";

function b64ToUint8(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export const isIOS = () => typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);
export const isStandalone = () =>
  typeof window !== "undefined" &&
  (window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true);

type State = "loading" | "unsupported" | "needs-install" | "off" | "on" | "denied";

export function PushToggle({ onChange }: { onChange?: (on: boolean) => void }) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [testMsg, setTestMsg] = useState("");

  async function sendTest() {
    setTestMsg("Sending…");
    const res = await fetch("/api/push/test", { method: "POST" });
    const d = await res.json().catch(() => null);
    if (!res.ok || !d) return setTestMsg("Couldn't reach the server.");
    setTestMsg(
      d.delivered > 0
        ? "Sent. If you see nothing, check Windows/phone notification settings (Focus Assist / Do Not Disturb) and that Chrome is allowed to show notifications."
        : `Not delivered (${d.failed.join(", ") || "no device"}). Turn notifications off and on again.`,
    );
  }

  useEffect(() => {
    (async () => {
      if (isIOS() && !isStandalone()) return setState("needs-install");
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) return setState("unsupported");
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, []);

  async function enable() {
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setState("denied");
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: b64ToUint8(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
      });
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });
      if (res.ok) { setState("on"); onChange?.(true); }
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
      setState("off"); onChange?.(false);
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading") return <p className="text-muted">Checking…</p>;
  if (state === "needs-install")
    return (
      <div className="rounded-2xl bg-accent-soft p-4">
        <p className="font-semibold">On iPhone, add Yaad to your Home Screen first</p>
        <ol className="mt-2 list-decimal pl-5">
          <li>Tap the Share button in Safari.</li>
          <li>Choose “Add to Home Screen”, then Add.</li>
          <li>Open Yaad from your Home Screen and turn on notifications here.</li>
        </ol>
        <p className="mt-2 text-sm text-muted">Needs iOS 16.4 or newer.</p>
      </div>
    );
  if (state === "unsupported") return <p className="text-muted">This browser can&apos;t show notifications. Try Chrome or Safari (installed).</p>;
  if (state === "denied") return <p className="text-muted">Notifications are blocked. Allow them for Yaad in your browser or phone settings, then come back.</p>;
  return state === "on" ? (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p>Notifications are on ✓</p>
        <Button variant="ghost" onClick={disable} disabled={busy}>Turn off</Button>
      </div>
      <Button variant="secondary" onClick={sendTest} disabled={busy}>Send test notification</Button>
      {testMsg && <p role="status" className="text-sm text-muted">{testMsg}</p>}
    </div>
  ) : (
    <Button onClick={enable} disabled={busy}>Turn on notifications</Button>
  );
}
