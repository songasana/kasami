import { notFound } from "next/navigation";
import { Inquiry } from "../../inquiry";
import { formatRent, markets, queryString, readSearch, type Market, type Query } from "../../listings";
import { Gallery } from "../../photos";
import { db } from "../../public-db";

const calendar = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
const day = (value: string) => calendar.format(new Date(value));

export default async function HomePage({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<Query>;
}) {
  const { slug } = await params;
  const unavailable = <main><p>Couldn’t load this home. Please try again.</p><a href="/">Browse homes</a></main>;
  if (!db) return unavailable;
  const [listing, windows, photos] = await Promise.all([
    db.from("published_listings").select("*").eq("slug", slug).maybeSingle(),
    db.from("published_windows").select("start_date,end_date").eq("slug", slug).order("start_date"),
    db.from("published_photos").select("object_path,alt_text,position").eq("slug", slug).order("position"),
  ]);
  if (listing.error || photos.error || windows.error) return unavailable;
  const home = listing.data;
  if (!home || !Object.hasOwn(markets, home.market_id)) notFound();
  const market = home.market_id as Market;
  const search = readSearch(await searchParams, market);
  const { moveIn, moveOut } = search;
  const nights = (Date.parse(moveOut) - Date.parse(moveIn)) / 86_400_000;
  const fits = !moveIn || (nights >= home.minimum_nights && windows.data.some(
    w => moveIn >= w.start_date && moveOut <= w.end_date));
  const back = "/?" + queryString(search);
  const money = (amount: number) => formatRent(amount, market);
  return <main className="home-detail">
    <header><a className="wordmark" href="/">Kasami</a><a href={back + "#results-title"}>← Back to results</a></header>
    <p className="eyebrow">{home.neighborhood} · {markets[market].city}, {markets[market].country}</p>
    <h1>{home.name}</h1>
    <p>{home.bedrooms === 0 ? "Studio" : home.bedrooms + (home.bedrooms === 1 ? " bedroom" : " bedrooms")}
      {" · Furnished · "}{home.minimum_nights} nights minimum</p>
    <div className="home-grid">
      <div className="home-media"><Gallery photos={photos.data} /></div>
      <section className="home-description">
        <div className="home-info">
          {home.description && <section><h2>About this home</h2><p>{home.description}</p></section>}
          {home.amenities.length > 0 && <section>
            <h2>Amenities</h2>
            <ul>{home.amenities.map((amenity: string) => <li key={amenity}>{amenity}</li>)}</ul>
          </section>}
          {home.utilities && <section><h2>Utilities</h2><p>{home.utilities}</p></section>}
          {home.wifi && <section><h2>Wi-Fi</h2><p>{home.wifi}</p></section>}
          {home.house_rules && <section><h2>House rules</h2><p>{home.house_rules}</p></section>}
        </div>
        <h2>Available stays</h2>
        <p>Move in and out within one of these periods.</p>
        {windows.data.map(w => <p key={w.start_date}>{day(w.start_date)} – {day(w.end_date)}</p>)}
      </section>
      <article>
        <h2>{money(home.monthly_rent)} <small>/ month</small></h2>
        <dl>
          <div><dt>First month</dt><dd>{money(home.monthly_rent)}</dd></div>
          <div><dt>Refundable deposit</dt><dd>{money(home.deposit)}</dd></div>
          <div className="total"><dt>Estimated move-in</dt><dd>{money(home.monthly_rent + home.deposit)}</dd></div>
        </dl>
        <p>{moveIn ? day(moveIn) + " – " + day(moveOut) : "Flexible dates"}</p>
        {!fits && <p role="alert">These dates are unavailable. Choose another stay.</p>}
        <a href={back + "#title"}>Change dates</a>
        {fits && <Inquiry slug={slug} moveIn={moveIn} moveOut={moveOut} />}
        <p className="terms">Free to inquire. Arrange the lease and rent directly with the host.</p>
      </article>
    </div>
  </main>;
}
