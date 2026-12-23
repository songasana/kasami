"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState, type FormEvent } from "react";
import { formatRent, markets, type Market } from "../listings";
import { Inquiries } from "./inquiries";
import { Draft, Photos } from "./editor";
import "./operator.css";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const db = url && key ? createClient(url, key) : null;

export type Host = { id: string; display_name: string; email: string };
export type Listing = {
  id: string; slug: string; name: string; market_id: Market; host_id: string;
  neighborhood: string; bedrooms: number; monthly_rent: number; deposit: number;
  description: string | null; amenities: string[]; utilities: string | null;
  wifi: string | null; house_rules: string | null;
  minimum_nights: number; status: "published" | "draft";
  availability_windows: { start_date: string; end_date: string }[];
  listing_photos: { id: string; object_path: string; alt_text: string; position: number }[];
};

export default function Operator() {
  const [user, setUser] = useState<string | null>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!db) return;
    const { data } = db.auth.onAuthStateChange((_, session) => setUser(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const result = await db!.auth.signInWithPassword({
        email: String(form.get("email")).trim(), password: String(form.get("password")),
      });
      if (result.error) setError(result.error.message);
    } catch {
      setError("Unable to connect. Check Supabase and try again.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="operator">
    <header><a className="wordmark" href="/">Kasami</a>
      {user && <button className="quiet" onClick={async () => {
        const result = await db!.auth.signOut({ scope: "local" });
        setError(result.error?.message ?? "");
      }}>Sign out</button>}
    </header>
    {error && <p role="alert">{error}</p>}
    {!db ? <p>Set the Supabase URL and publishable key in .env.local and restart Next.js.</p>
      : user === undefined ? <p>Checking session…</p>
      : user ? <Workspace key={user} db={db} user={user} />
      : <section className="login">
        <small>Kasami operations</small><h1>Operator sign in</h1>
        <form onSubmit={login}>
          <label>Email<input name="email" type="email" autoComplete="username" required /></label>
          <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
          <button disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        </form>
      </section>}
  </main>;
}

function Workspace({ db, user }: { db: SupabaseClient; user: string }) {
  const [inventory, setInventory] = useState<{ listings: Listing[]; hosts: Host[] }>();
  const [selected, select] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState("");

  async function load() {
    const membership = await db.from("operators").select("id").eq("id", user).maybeSingle().throwOnError();
    if (!membership.data) throw new Error("This account does not have operator access.");
    const [listings, hosts] = await Promise.all([
      db.from("listings").select("*,availability_windows(start_date,end_date),listing_photos(*)")
        .order("created_at", { ascending: false }).order("position", { referencedTable: "listing_photos" })
        .order("start_date", { referencedTable: "availability_windows" }).throwOnError(),
      db.from("hosts").select("id,display_name,email").order("display_name").throwOnError(),
    ]);
    setInventory({ listings: listings.data, hosts: hosts.data });
  }

  async function run(action: () => Promise<string>, message: string, resetDraft = false) {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const id = await action();
      setNotice(message);
      await load();
      select(id);
      if (resetDraft) setRevision(value => value + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not complete this action. Please reload.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { void run(async () => "", ""); }, []);
  if (inventory && selected === "inquiries") {
    return <Inquiries db={db} back={() => select("")} />;
  }
  const item = inventory?.listings.find(l => l.id === selected);

  return <>
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {!inventory ? busy && <p>Loading listings…</p> :
      <fieldset disabled={busy}>
        {!selected ? <>
          <div className="row"><h1>Listings</h1>
            <button className="quiet" onClick={() => select("inquiries")}>Inquiries</button>
            <button onClick={() => {
            select("new"); setNotice(""); setError("");
          }}>New listing</button></div>
          <div className="cards">{inventory.listings.map(l => <article key={l.id}>
            <small>{l.status}</small><h2>{l.name}</h2>
            <p>{l.neighborhood} · {markets[l.market_id].city}</p>
            <p className="price">{formatRent(l.monthly_rent, l.market_id)} / month</p>
            <button className="quiet" onClick={() => {
              select(l.id); setNotice(""); setError("");
            }}>Manage</button>
          </article>)}</div>
        </> : <>
          <button className="quiet" onClick={() => { select(""); setNotice(""); setError(""); }}>← All listings</button>
          <div className="row"><h1>{item?.name ?? "New listing"}</h1>
            {item && <small>{item.status}</small>}</div>
          {item?.status === "published" ? <article>
            <p>Unpublish to edit this listing. It will disappear from published inventory until you publish again.</p>
            <button onClick={() => unpublish(item)}>Unpublish</button>
          </article> : <Draft key={selected + revision} item={item} hosts={inventory.hosts} db={db} run={run} />}
          {item && <Photos item={item} db={db} run={run} />}
        </>}
      </fieldset>}
  </>;

  function unpublish(listing: Listing) {
    void run(async () => {
      await db.from("listings").update({ status: "draft" }).eq("id", listing.id)
        .eq("status", "published").select("id").single().throwOnError();
      return listing.id;
    }, "Listing unpublished.");
  }
}
