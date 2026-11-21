"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/layout/PageShell";

type Item = { id: string; text: string; note: string | null; done: boolean };
type List = { id: string; name: string; items: Item[] };

const CACHE_KEY = "mimi:lists:v1";

export function ListsView() {
  const [lists, setLists] = useState<List[] | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const load = async () => {
      const { data, error } = await createClient()
        .from("lists")
        .select("id, name, items(id, text, note, done, created_at)")
        .order("last_used_at", { ascending: false });
      if (error || !data) {
        // Offline: show the last copy we saw (viewing works offline).
        try {
          const cached = localStorage.getItem(CACHE_KEY);
          if (cached) { setLists(JSON.parse(cached)); setOffline(true); return; }
        } catch {}
        setLists([]);
        return;
      }
      setLists(data as List[]);
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch {}
    };
    void load();
  }, []);

  async function toggle(listId: string, item: Item) {
    if (offline) return;
    const done = !item.done;
    setLists((ls) => ls!.map((l) => l.id !== listId ? l : { ...l, items: l.items.map((i) => i.id === item.id ? { ...i, done } : i) }));
    await createClient().from("items").update({ done, done_at: done ? new Date().toISOString() : null }).eq("id", item.id);
  }

  if (!lists) return <p className="text-muted">Loading…</p>;
  const visible = lists.filter((l) => l.items.length > 0);
  if (!visible.length) return <EmptyState message="Nothing on your lists. Tell Mimi “need to buy milk” ☁️" />;

  return (
    <div className="space-y-4">
      {offline && <p role="status" className="rounded-xl bg-accent-soft px-4 py-2 text-sm">Offline: showing your last saved lists.</p>}
      {visible.map((l) => (
        <Card key={l.id}>
          <h2 className="mb-2 text-xl">{l.name}</h2>
          <ul>
            {l.items.map((i) => (
              <li key={i.id}>
                <label className="flex min-h-12 cursor-pointer items-center gap-3">
                  <input type="checkbox" checked={i.done} onChange={() => toggle(l.id, i)} disabled={offline} className="size-6 accent-(--primary)" />
                  <span className={i.done ? "text-muted line-through" : ""}>
                    {i.text}
                    {i.note && <span className="text-muted"> ({i.note})</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}
