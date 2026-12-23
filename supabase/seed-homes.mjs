import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

const local = "http://127.0.0.1:54321";
if (process.env.NEXT_PUBLIC_SUPABASE_URL !== local || !process.env.SUPABASE_SECRET_KEY) {
  throw new Error("Configure local Supabase in .env.local before seeding fictional homes.");
}
const db = createClient(local, process.env.SUPABASE_SECRET_KEY);
const bucket = db.storage.from("listing-photos");

const homes = {
  kimihurura: {
    name: "Garden apartment", host: 1,
    alt: "Sage sofa and open French doors leading to a garden patio",
    description: "Open the living room doors onto a private garden with a stone patio and a table for two. The separate bedroom has a queen bed and space to unpack for a longer stay.",
    amenities: ["Garden", "Patio", "Equipped kitchen", "Washing machine"],
    utilities: "Water and garden care included. Top up the electricity meter as needed.",
    wifi: "Private fibre connection included in rent.",
    house_rules: "No smoking indoors. Keep the garden gate closed.",
  },
  remera: {
    name: "Two-bedroom home", host: 1,
    alt: "Dining table beside an arched kitchen entrance and a window overlooking Kigali",
    description: "A four-seat dining table connects the kitchen and sunny living area. The main bedroom has a double bed and the second has two singles.",
    amenities: ["Equipped kitchen", "Dining area", "Parking", "Washing machine"],
    utilities: "Water included. Electricity and cooking gas are paid separately.",
    wifi: "Fibre Wi-Fi included. The router is in the living room.",
    house_rules: "No parties. Quiet hours from 10 pm to 7 am.",
  },
  gazcue: {
    name: "Balcony studio", host: 2,
    alt: "Studio with green shutters opening onto a balcony overlooking palm trees",
    description: "A compact studio with a double bed, kitchenette and a small dining table. Open the shutters for a breeze or take breakfast on the balcony.",
    amenities: ["Balcony", "Ceiling fan", "Kitchenette", "TV"],
    utilities: "Water included. Electricity billed monthly by meter.",
    wifi: "Shared building Wi-Fi included.",
    house_rules: "No smoking, including on the balcony. No pets.",
  },
  "los-jardines": {
    name: "Courtyard apartment", host: 2,
    alt: "Living room with a blue sofa and a white arch framing a sunny courtyard",
    description: "An arched doorway opens onto a courtyard shaded by flowering vines. The separate bedroom faces the courtyard, with a double bed and blackout curtains.",
    amenities: ["Private courtyard", "Air conditioning", "Kitchen", "Shared laundry"],
    utilities: "Water and cooking gas included. Electricity billed separately.",
    wifi: "Private Wi-Fi included in the monthly rent.",
    house_rules: "No events. Keep the courtyard quiet after 9 pm.",
  },
};

for (const [slug, { host, name, alt, ...details }] of Object.entries(homes)) {
  const { data: home } = await db.from("listings").select("*,listing_photos(id)")
    .eq("host_id", "10000000-0000-4000-8000-00000000000" + host)
    .eq("slug", slug).eq("name", name).maybeSingle().throwOnError();
  if (!home) continue;
  if (!home.description && !home.amenities.length && !home.house_rules && !home.utilities && !home.wifi) {
    await db.from("listings").update(details).eq("id", home.id).throwOnError();
    console.log("Added details", slug);
  }
  if (home.listing_photos.length) continue;
  const file = await readFile(new URL("./fixtures/" + slug + ".webp", import.meta.url));
  const path = home.id + "/fixture-" + crypto.randomUUID() + ".webp";
  const upload = await bucket.upload(path, file, { contentType: "image/webp" });
  if (upload.error) throw upload.error;
  const { error } = await db.from("listing_photos").insert({
    listing_id: home.id, position: 0, object_path: path, alt_text: alt,
  });
  if (error) {
    await bucket.remove([path]);
    throw error;
  }
  console.log("Added photo", slug);
}
