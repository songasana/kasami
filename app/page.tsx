"use client";

import { Inquiry } from "./inquiry";
import { createClient } from "@supabase/supabase-js";
import { useEffect, useState, type FormEvent } from "react";
import { formatRent, markets, type Market } from "./listings";

type Search = {
  market: Market;
  moveIn: string;
  moveOut: string;
  budget: string;
};

const initialSearch: Search = { market: "kigali", moveIn: "", moveOut: "", budget: "" };
type HomeResult = {
  slug: string;
  name: string;
  neighborhood: string;
  bedrooms: number;
  monthly_rent: number;
  deposit: number;
  minimum_nights: number;
  object_path: string | null;
  alt_text: string | null;
};

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
// Always browse anonymously, even in a browser with an active operator session.
const db = url && key ? createClient(url, key, {
  auth: { persistSession: false, detectSessionInUrl: false, autoRefreshToken: false, storageKey: "kasami-renter" },
}) : null;

function Cover({ path, alt }: { path: string; alt: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let active = true;
    let link: string | undefined;
    void db?.storage.from("listing-photos").download(path).then(({ data }) => {
      if (active && data) {
        link = URL.createObjectURL(data);
        setSrc(link);
      }
    });
    return () => {
      active = false;
      if (link) URL.revokeObjectURL(link);
    };
  }, [path]);
  return src ? <img className="cover" src={src} alt={alt} /> : null;
}

export default function Home() {
  const [draft, setDraft] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const [error, setError] = useState("");

  const [results, setResults] = useState<HomeResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setFailed(false);
      setResults([]);
      try {
        if (!db) throw new Error("Supabase is not configured");
        const { data, error } = await db.rpc("search_homes", {
          city_id: search.market,
          move_in: search.moveIn || null,
          move_out: search.moveOut || null,
          budget: search.budget || null,
        }).abortSignal(controller.signal);
        if (error) throw error;
        if (!controller.signal.aborted) setResults(data);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [search]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (Boolean(draft.moveIn) !== Boolean(draft.moveOut)) {
      setError("Enter both move-in and move-out dates.");
      return;
    }
    if (draft.moveIn && draft.moveOut <= draft.moveIn) {
      setError("Move-out must be after move-in.");
      return;
    }
    setError("");
    setSearch({ ...draft });
  }

  return (
    <main>
      <header><a href="/" className="wordmark">Kasami</a></header>
      <section className="hero" aria-labelledby="title">
        <h1 id="title">Furnished homes<br />by the month.</h1>
        <form onSubmit={submit}>
          <label>City
            <select value={draft.market} onChange={(event) =>
              setDraft({ ...draft, market: event.target.value as Market, budget: "" })}>
              {Object.entries(markets).map(([id, market]) =>
                <option key={id} value={id}>{market.city}, {market.country}</option>,
              )}
            </select>
          </label>
          <label>Move-in
            <input type="date" value={draft.moveIn}
              onChange={(event) => setDraft({ ...draft, moveIn: event.target.value })} />
          </label>
          <label>Move-out
            <input type="date" value={draft.moveOut}
              onChange={(event) => setDraft({ ...draft, moveOut: event.target.value })} />
          </label>
          <label>Monthly budget ({markets[draft.market].currency})
            <input type="number" min="1" step="1" placeholder="Any budget" value={draft.budget}
              onChange={(event) => setDraft({ ...draft, budget: event.target.value })} />
          </label>
          <button type="submit">Find homes</button>
        </form>
        {error && <p role="alert">{error}</p>}
      </section>
      <section className="results" aria-labelledby="results-title">
        <div className="results-heading">
          <h2 id="results-title">{markets[search.market].city}</h2>
          <span aria-live="polite">{loading ? "Looking for homes…" : !failed &&
            <>{results.length} {results.length === 1 ? "home" : "homes"}</>}</span>
        </div>
        {failed && <p role="alert">{db ? "Couldn’t load homes. Try searching again." :
          "Search is unavailable. Configure Supabase to load homes."}</p>}
        {!loading && !failed && results.length === 0 && <p>No homes match. Try changing your dates or budget.</p>}
        <div className="cards">
          {results.map((listing) => (
            <article key={listing.slug}>
              {listing.object_path && <Cover key={listing.object_path} path={listing.object_path} alt={listing.alt_text ?? listing.name} />}
              <p className="neighborhood">{listing.neighborhood}</p>
              <h3>{listing.name}</h3>
              <p>{listing.bedrooms === 0 ? "Studio" :
                `${listing.bedrooms} ${listing.bedrooms === 1 ? "bedroom" : "bedrooms"}`}
                {" · "}{listing.minimum_nights} nights minimum</p>
              <p className="price">{formatRent(listing.monthly_rent, search.market)} <small>/ month</small></p>
              <details>
                <summary>Estimated move-in cost</summary>
                <dl>
                  <div><dt>First month</dt><dd>{formatRent(listing.monthly_rent, search.market)}</dd></div>
                  <div><dt>Refundable deposit</dt><dd>{formatRent(listing.deposit, search.market)}</dd></div>
                  <div><dt>Estimated total</dt><dd>{formatRent(listing.monthly_rent + listing.deposit, search.market)}</dd></div>
                </dl>
              </details>
              <Inquiry slug={listing.slug} moveIn={search.moveIn} moveOut={search.moveOut} />
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
