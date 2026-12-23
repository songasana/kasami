import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState, type FormEvent } from "react";
import { markets, type Market } from "../listings";
import type { Host, Listing } from "./page";

type Actions = {
  db: SupabaseClient;
  run: (action: () => Promise<string>, message: string, resetDraft?: boolean) => Promise<void>;
};

export function Draft({ db, run, item, hosts }: Actions & { item?: Listing; hosts: Host[] }) {
  const [market, setMarket] = useState<Market>(item?.market_id ?? "kigali");
  const [host, setHost] = useState(item?.host_id ?? "");
  const [dates, setDates] = useState(() => item?.availability_windows.length
    ? item.availability_windows : [{ start_date: "", end_date: "" }]);
  const currency = markets[market].currency;

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const publish = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "publish";
    const details = Object.fromEntries(Array.from(new FormData(event.currentTarget),
      ([name, value]) => [name, String(value).trim() || null]));
    void run(async () => {
      if (!details.name || !details.neighborhood || (!host && !details.host_name))
        throw new Error("Complete the property and host names and neighborhood.");
      if (dates.some(d => d.end_date <= d.start_date))
        throw new Error("Each move-out date must be after its move-in date.");
      const amenities = [...new Set((details.amenities ?? "").split(",")
        .map(value => value.trim()).filter(Boolean))];
      if (amenities.length > 30) throw new Error("Enter up to 30 amenities.");
      const { data: id, error } = await db.rpc("save_listing_draft", {
        draft_id: item?.id ?? null, details: { ...details, amenities }, periods: dates,
      });
      if (error) throw new Error(error.code === "23505" ? "Choose a different listing slug." : error.message);
      if (publish) {
        const result = await db.from("listings").update({ status: "published" })
          .eq("id", id).eq("status", "draft").select("id").single();
        if (result.error) throw new Error("Draft saved. Reload to retry publishing.");
      }
      return id;
    }, publish ? "Listing published." : "Draft saved.", true);
  }

  return <form onSubmit={save}>
    <article><h2>Property</h2><div className="fields">
      <label>Listing name<input name="name" defaultValue={item?.name} required /></label>
      <label>Listing slug<input name="slug" placeholder="garden-apartment" pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={item?.slug} required /></label>
      <label>City<select name="market_id" value={market} onChange={e => setMarket(e.target.value as Market)}>
        {Object.entries(markets).map(([id, m]) => <option key={id} value={id}>{m.city}</option>)}
      </select></label>
      <label>Neighborhood<input name="neighborhood" defaultValue={item?.neighborhood} required /></label>
      <label>Bedrooms (0 for studio)<input type="number" min="0" name="bedrooms" defaultValue={item?.bedrooms} required /></label>
      <label>Minimum nights<input type="number" min="1" name="minimum_nights" defaultValue={item?.minimum_nights ?? 30} required /></label>
      <label>Monthly rent ({currency})<input key={currency} type="number" name="monthly_rent" min="1" defaultValue={item?.market_id === market ? item.monthly_rent : undefined} required /></label>
      <label>Refundable deposit ({currency})<input key={currency} type="number" name="deposit" min="0" defaultValue={item?.market_id === market ? item.deposit : undefined} required /></label>
    </div></article>
    <article className="home-extras">
      <h2>About the home</h2>
      <p>These details are public. Leave out contact details, access codes and passwords.</p>
      <label>Description<textarea name="description" rows={4} maxLength={2000}
        defaultValue={item?.description ?? ""} /></label>
      <label>Amenities (comma-separated)<input name="amenities" placeholder="Kitchen, parking, washing machine"
        defaultValue={item?.amenities.join(", ")} /></label>
      <label>Utilities<textarea name="utilities" rows={2} maxLength={500}
        placeholder="Which bills are included in rent?" defaultValue={item?.utilities ?? ""} /></label>
      <label>Wi-Fi<input name="wifi" maxLength={300} placeholder="Availability, speed and cost"
        defaultValue={item?.wifi ?? ""} /></label>
      <label>House rules<textarea name="house_rules" rows={3} maxLength={1000}
        defaultValue={item?.house_rules ?? ""} /></label>
    </article>
    <article><h2>Host</h2>
      <label>Contact<select name="host_id" value={host} onChange={e => setHost(e.target.value)}>
        <option value="">Add a host</option>
        {hosts.map(h => <option key={h.id} value={h.id}>{h.display_name} · {h.email}</option>)}
      </select></label>
      {!host && <div className="fields">
        <label>Host name<input name="host_name" required /></label>
        <label>Host email<input name="email" type="email" required /></label>
      </div>}
    </article>
    <article><h2>Availability</h2>
      {dates.map((period, i) => <div className="row" key={i}>
        {(["start_date","end_date"] as const).map(field => <label key={field}>
          {field === "start_date" ? "First move-in" : "Last move-out"}
          <input type="date" value={period[field]} required onChange={e => setDates(dates.map(
            (d, j) => i === j ? { ...d, [field]: e.target.value } : d))} />
        </label>)}
        {dates.length > 1 && <button type="button" className="quiet" onClick={() =>
          setDates(dates.filter((_, j) => j !== i))}>Remove period</button>}
      </div>)}
      <button type="button" className="quiet" onClick={() =>
        setDates([...dates, { start_date: "", end_date: "" }])}>+ Add period</button>
    </article>
    {!item && <p>Save a draft to add photos before publishing.</p>}
    <div className="row"><button className="quiet">Save draft</button>
      {item && <button value="publish">Save and publish</button>}</div>
  </form>;
}

const bucket = "listing-photos";

export function Photos({ item, db, run }: Actions & { item: Listing }) {
  const [urls, setUrls] = useState<Record<string,string>>({});
  const photos = item.listing_photos;
  const storage = db.storage.from(bucket);
  useEffect(() => {
    let active = true;
    const links: Record<string,string> = {};
    void Promise.all(photos.map(async photo => {
      const { data } = await db.storage.from(bucket).download(photo.object_path);
      if (active && data) links[photo.id] = URL.createObjectURL(data);
    })).then(() => { if (active) setUrls(links); });
    return () => { active = false; Object.values(links).forEach(link => URL.revokeObjectURL(link)); };
  }, [db, photos]);

  function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const file = fields.get("photo") as File;
    const alt = String(fields.get("alt")).trim();
    void run(async () => {
      if (!alt) throw new Error("Describe the photo.");
      const path = item.id + "/" + crypto.randomUUID();
      const upload = await storage.upload(path, file, { contentType: file.type });
      if (upload.error) throw upload.error;
      const result = await db.from("listing_photos").insert({
        listing_id: item.id, object_path: path, alt_text: alt,
        position: (photos.at(-1)?.position ?? -1) + 1,
      });
      if (result.error) {
        await storage.remove([path]);
        throw new Error(result.error.message);
      }
      form.reset();
      return item.id;
    }, "Photo added.");
  }

  return <article><h2>Photos</h2>
    {photos.map((photo, i) => <figure key={photo.id}>
      {urls[photo.id] && <img src={urls[photo.id]} alt={photo.alt_text} />}
      <figcaption>{i === 0 && "Cover · "}{photo.alt_text}</figcaption>
      {item.status === "draft" && <button className="quiet" onClick={() => {
        if (!confirm("Delete this photo?")) return;
        void run(async () => {
          const result = await storage.remove([photo.object_path]);
          if (result.error) throw result.error;
          await db.from("listing_photos").delete().eq("id", photo.id).throwOnError();
          return item.id;
        }, "Photo removed.");
      }}>Remove photo</button>}
    </figure>)}
    {item.status === "draft" && <form onSubmit={upload}>
      <label>JPEG, PNG or WebP<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required /></label>
      <label>Photo description<input name="alt" required /></label>
      <button>Upload photo</button>
    </form>}
  </article>;
}
