"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

type Contact = { id: string; name: string; relationship: string | null; email: string | null; phone: string | null; consent_enabled: boolean };
type Rule = { trigger_type: "mood_low" | "no_response" | "explicit"; threshold: number | null; enabled: boolean };
type Log = { id: string; reason: string; sent_at: string; trusted_contacts: { name: string } | null };

const REASON: Record<string, string> = {
  mood_low: "You said you were low, and said yes",
  no_response: "No response to check-ins",
  explicit: "You asked Mimi to tell them",
  crisis: "You told Mimi something worrying",
};
const sel = "min-h-12 rounded-2xl border border-border bg-surface px-3";

export function TrustedContacts() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [rules, setRules] = useState<Rule[]>([]);
  const [log, setLog] = useState<Log[]>([]);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", relationship: "", email: "", phone: "" });
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const s = createClient();
    const [c, r, l] = await Promise.all([
      s.from("trusted_contacts").select("id, name, relationship, email, phone, consent_enabled").order("created_at"),
      s.from("alert_rules").select("trigger_type, threshold, enabled"),
      s.from("alert_log").select("id, reason, sent_at, trusted_contacts(name)").order("sent_at", { ascending: false }).limit(20),
    ]);
    setContacts((c.data ?? []) as Contact[]);
    setRules((r.data ?? []) as Rule[]);
    setLog((l.data ?? []) as unknown as Log[]);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const rule = (t: Rule["trigger_type"]) => rules.find((r) => r.trigger_type === t);
  const anyConsent = contacts.some((c) => c.consent_enabled);

  async function addContact(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!form.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) { setErr("Please add a name and a valid email."); return; }
    const s = createClient();
    const { data: { user } } = await s.auth.getUser();
    if (!user) return;
    const { error } = await s.from("trusted_contacts").insert({
      user_id: user.id, name: form.name.trim(), relationship: form.relationship.trim() || null,
      email: form.email.trim(), phone: form.phone.trim() || null, consent_enabled: false, // always starts OFF
    });
    if (error) { setErr("Couldn't save. Please try again."); return; }
    setForm({ name: "", relationship: "", email: "", phone: "" });
    void load();
  }

  async function setConsent(id: string, on: boolean) {
    await createClient().from("trusted_contacts").update({ consent_enabled: on }).eq("id", id);
    setConfirming(null);
    void load();
  }
  async function removeContact(id: string) {
    await createClient().from("trusted_contacts").delete().eq("id", id);
    void load();
  }
  async function setRule(t: Rule["trigger_type"], patch: Partial<Rule>) {
    setRules((rs) => rs.map((r) => (r.trigger_type === t ? { ...r, ...patch } : r)));
    await createClient().from("alert_rules").update(patch).eq("trigger_type", t);
  }
  async function allOff() {
    const s = createClient();
    await Promise.all([
      s.from("trusted_contacts").update({ consent_enabled: false }).not("id", "is", null),
      s.from("alert_rules").update({ enabled: false }).not("id", "is", null),
    ]);
    void load();
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-secondary-soft p-4 text-[0.95rem]">
        <p className="font-semibold">This is optional and off by default.</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>You choose up to 2 people and switch each one on yourself.</li>
          <li>Mimi only emails them in the situations you tick below, or if you ever tell Mimi you&apos;re thinking of harming yourself.</li>
          <li>For a low mood, Mimi <b>asks you first</b>. For &ldquo;no response&rdquo;, it tells them automatically, because that&apos;s what you chose.</li>
          <li>The email says you may need support. It never includes anything you wrote or your mood.</li>
          <li>You can turn everything off at any time.</li>
        </ul>
      </div>

      {contacts.map((c) => (
        <div key={c.id} className="rounded-2xl border border-border p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-semibold">{c.name}{c.relationship ? ` · ${c.relationship}` : ""}</p>
              <p className="text-sm text-muted">{c.email}</p>
            </div>
            <Button variant="ghost" onClick={() => removeContact(c.id)} aria-label={`Remove ${c.name}`}>Remove</Button>
          </div>
          {confirming === c.id ? (
            <div className="mt-3 space-y-2 rounded-xl bg-accent-soft p-3">
              <p>Allow Mimi to email <b>{c.name}</b> ({c.email}) in the situations below? Nothing you write is shared.</p>
              <div className="flex gap-2">
                <Button onClick={() => setConsent(c.id, true)}>Yes, turn on</Button>
                <Button variant="ghost" onClick={() => setConfirming(null)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <label className="mt-3 flex min-h-12 cursor-pointer items-center gap-3">
              <input type="checkbox" className="size-6 accent-(--primary)" checked={c.consent_enabled}
                onChange={(e) => (e.target.checked ? setConfirming(c.id) : setConsent(c.id, false))} />
              <span>Allow Mimi to contact {c.name}</span>
            </label>
          )}
        </div>
      ))}

      {contacts.length < 2 && (
        <form onSubmit={addContact} className="flex flex-col gap-3">
          <h3 className="text-lg">Add a trusted person</h3>
          <label className="sr-only" htmlFor="tc-name">Name</label>
          <Input id="tc-name" placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={80} />
          <label className="sr-only" htmlFor="tc-rel">Relationship</label>
          <Input id="tc-rel" placeholder="Relationship (e.g. sister)" value={form.relationship} onChange={(e) => setForm({ ...form, relationship: e.target.value })} maxLength={60} />
          <label className="sr-only" htmlFor="tc-email">Email</label>
          <Input id="tc-email" type="email" placeholder="Email (used for alerts)" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <label className="sr-only" htmlFor="tc-phone">Phone</label>
          <Input id="tc-phone" type="tel" placeholder="Phone (optional, not used for alerts yet)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <Button type="submit" variant="secondary">Add person</Button>
          {err && <p role="alert" className="text-sm text-danger">{err}</p>}
        </form>
      )}

      {contacts.length > 0 && (
        <fieldset className="space-y-3">
          <legend className="mb-1 text-lg font-semibold">When should Mimi reach out?</legend>
          <label className="flex min-h-12 items-center gap-3">
            <input type="checkbox" className="size-6 accent-(--primary)" checked={!!rule("mood_low")?.enabled} onChange={(e) => setRule("mood_low", { enabled: e.target.checked })} />
            <span>I rate my mood</span>
            <select className={sel} aria-label="Mood threshold" value={rule("mood_low")?.threshold ?? 1} onChange={(e) => setRule("mood_low", { threshold: Number(e.target.value) })}>
              <option value={1}>1</option><option value={2}>1 or 2</option>
            </select>
            <span>(Mimi asks me first)</span>
          </label>
          <label className="flex min-h-12 flex-wrap items-center gap-3">
            <input type="checkbox" className="size-6 accent-(--primary)" checked={!!rule("no_response")?.enabled} onChange={(e) => setRule("no_response", { enabled: e.target.checked })} />
            <span>I don&apos;t respond to check-ins for</span>
            <select className={sel} aria-label="Hours of silence" value={rule("no_response")?.threshold ?? 24} onChange={(e) => setRule("no_response", { threshold: Number(e.target.value) })}>
              {[12, 24, 48].map((h) => <option key={h} value={h}>{h} hours</option>)}
            </select>
          </label>
          <label className="flex min-h-12 items-center gap-3">
            <input type="checkbox" className="size-6 accent-(--primary)" checked={!!rule("explicit")?.enabled} onChange={(e) => setRule("explicit", { enabled: e.target.checked })} />
            <span>I ask Mimi, like &ldquo;tell Sara I need help&rdquo;</span>
          </label>
          {!anyConsent && <p className="text-sm text-muted">Nothing will be sent until you allow at least one person above.</p>}
        </fieldset>
      )}

      {(anyConsent || rules.some((r) => r.enabled)) && <Button variant="ghost" onClick={allOff}>Turn everything off</Button>}

      <div>
        <h3 className="mb-2 text-lg">Alert history</h3>
        {log.length === 0 ? <p className="text-muted">No alerts have been sent.</p> : (
          <ul className="space-y-1">
            {log.map((l) => (
              <li key={l.id} className="text-sm">
                {new Date(l.sent_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}: {l.trusted_contacts?.name ?? "A contact"}. {REASON[l.reason] ?? l.reason}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
