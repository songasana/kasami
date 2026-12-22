"use client";

import { Inquiry } from "./inquiry";
import { useEffect, useState, type FormEvent } from "react";
import { Cover } from "./photos";
import { db } from "./public-db";
import { formatRent, markets, queryString, type Market, type Search } from "./listings";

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

export default function Home({ initialSearch }: { initialSearch: Search }) {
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
    window.history.replaceState(null, "", "/?" + queryString(draft));
    setSearch({ ...draft });
  }

  return (
    <main className="browse">
      <header><a href="/" className="wordmark">Kasami</a><a href="#results-title">Browse homes ↓</a></header>
      <section className="hero" aria-labelledby="title">
        <p className="eyebrow">Rwanda &amp; Dominican Republic</p>
        <h1 id="title">Furnished homes<br /><em>by the month.</em></h1>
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
            <input type="number" min="1" max="9999999999" step="1" placeholder="Any budget" value={draft.budget}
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
              <a className="home-link" href={`/homes/${encodeURIComponent(listing.slug)}?${queryString(search)}`}>
                {listing.object_path
                  ? <Cover key={listing.object_path} path={listing.object_path} alt={listing.alt_text ?? listing.name} />
                  : <div className="photo-empty">No photos yet</div>}
                <p className="neighborhood">{listing.neighborhood}</p>
                <h3>{listing.name} <span aria-hidden="true">↗</span></h3>
              </a>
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
