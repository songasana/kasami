"use client";

import { useState, type FormEvent } from "react";
import { formatRent, listings, markets, type Market } from "./listings";

type Search = {
  market: Market;
  moveIn: string;
  moveOut: string;
  budget: string;
};

const initialSearch: Search = { market: "kigali", moveIn: "", moveOut: "", budget: "" };
const millisecondsPerDay = 86_400_000;

export default function Home() {
  const [draft, setDraft] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const [error, setError] = useState("");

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
    setSearch(draft);
  }

  const nights = search.moveIn
    ? (Date.parse(search.moveOut) - Date.parse(search.moveIn)) / millisecondsPerDay
    : null;
  const results = listings.filter((listing) =>
    listing.market === search.market &&
    (search.budget === "" || listing.monthlyRent <= Number(search.budget)) &&
    (nights === null || (nights >= listing.minimumNights &&
      search.moveIn >= listing.availableFrom && search.moveOut <= listing.availableUntil)),
  );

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
          <span aria-live="polite">{results.length} sample {results.length === 1 ? "home" : "homes"}</span>
        </div>
        {results.length === 0 && <p>No sample homes match. Try changing your dates or budget.</p>}
        <div className="cards">
          {results.map((listing) => (
            <article key={listing.id}>
              <p className="neighborhood">{listing.neighborhood}</p>
              <h3>{listing.name}</h3>
              <p>{listing.bedrooms === 0 ? "Studio" :
                `${listing.bedrooms} ${listing.bedrooms === 1 ? "bedroom" : "bedrooms"}`}
                {" · "}{listing.minimumNights} nights minimum</p>
              <p className="price">{formatRent(listing.monthlyRent, listing.market)} <small>/ month</small></p>
              <details>
                <summary>Estimated move-in cost</summary>
                <dl>
                  <div><dt>First month</dt><dd>{formatRent(listing.monthlyRent, listing.market)}</dd></div>
                  <div><dt>Refundable deposit</dt><dd>{formatRent(listing.deposit, listing.market)}</dd></div>
                  <div><dt>Estimated total</dt><dd>{formatRent(listing.monthlyRent + listing.deposit, listing.market)}</dd></div>
                </dl>
              </details>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
