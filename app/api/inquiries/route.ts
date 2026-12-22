import { createHash, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const mailpit = "http://127.0.0.1:54324/api/v1";
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const reply = (message: string, status = 200) => Response.json({ message }, { status });

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.valueOf()) && date.toISOString().startsWith(value);
}

async function send(address: string, subject: string, text: string, attempt?: string) {
  return fetch(mailpit + "/send", {
    method: "POST", signal: AbortSignal.timeout(8000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      From: { Email: "inquiries@kasami.invalid", Name: "Kasami" },
      To: [{ Email: address }], Subject: subject, Text: text,
      Headers: attempt ? { "X-Kasami-Attempt": attempt } : {},
    }),
  });
}

export async function POST(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  const origin = process.env.KASAMI_ORIGIN;
  if (!key || url !== "http://127.0.0.1:54321" || !origin ||
      !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
    return reply("Local inquiry delivery is unavailable.", 503);
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) return reply("Expected JSON.", 415);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return reply("Invalid request.", 400);
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const field = (name: string) => typeof body[name] === "string" ? body[name].trim() as string : "";

  try {
    if (body.token !== undefined) {
      const token = field("token");
      if (!/^[a-f0-9]{64}$/.test(token)) return reply("Invalid verification link.", 400);
      const { data: inquiry } = await db.rpc("verify_inquiry", { challenge: digest(token) }).throwOnError();
      if (!inquiry) return reply("This link is invalid or expired. Start a new inquiry.", 410);
      if (inquiry.status === "used") return reply("Already verified. No additional email was sent.");
      if (inquiry.status === "changed") return reply("The listing or host changed. Check availability and start again.", 409);

      const attempts = db.from("delivery_attempts");
      const text = [
        "Verified inquiry for " + inquiry.listing + " (" + inquiry.slug + ")",
        "Renter: " + inquiry.name, "Reply to: " + inquiry.email,
        inquiry.arrival ? "Stay: " + inquiry.arrival + " to " + inquiry.departure : "Dates flexible",
        "", inquiry.message ?? "",
      ].join("\n");
      const response = await send(inquiry.recipient, "Verified Kasami inquiry", text, inquiry.attempt);
      if (!response.ok) {
        await attempts.update({ state: "failed", failure_code: String(response.status) })
          .eq("id", inquiry.attempt).throwOnError();
        return reply("Verified, but the host email failed. Please contact Kasami.", 502);
      }
      const { ID } = await response.json();
      await attempts.update({ state: "accepted", provider_message_id: ID })
        .eq("id", inquiry.attempt).throwOnError();

      // Confirm actual capture in the intended local mailbox before recording delivery.
      const receipt = await fetch(mailpit + "/message/" + encodeURIComponent(ID), {
        cache: "no-store", signal: AbortSignal.timeout(5000),
      });
      if (receipt.ok && (await receipt.json()).To?.[0]?.Address === inquiry.recipient) {
        await attempts.update({ state: "delivered", delivered_at: new Date().toISOString() })
          .eq("id", inquiry.attempt).throwOnError();
        return reply("Verified. Your inquiry reached the host’s local test inbox.");
      }
      return reply("Verified. Host delivery is awaiting confirmation.", 202);
    }

    const renter = field("name"), email = field("email").toLowerCase(), note = field("message");
    const arrival = field("moveIn"), departure = field("moveOut");
    if (!field("slug") || !renter || renter.length > 100 || email.length > 254 ||
        !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) || note.length > 1500 ||
        ((arrival || departure) && (!validDate(arrival) || !validDate(departure) || arrival >= departure))) {
      return reply("Check your name, email, dates and message.", 400);
    }
    const token = randomBytes(32).toString("hex");
    const { data } = await db.rpc("request_inquiry", {
      listing_slug: field("slug"), renter, email_address: email, note: note || null,
      arrival: arrival || null, departure: departure || null, challenge: digest(token),
    }).throwOnError();
    if (data.status === "limited") return reply("Too many requests. Try again in 15 minutes.", 429);
    if (data.status !== "created") return reply("This home is no longer available for this stay.", 409);
    const response = await send(email, "Verify your Kasami inquiry", [
      "Confirm your inquiry for " + data.listing, arrival ? arrival + " to " + departure : "Dates flexible",
      renter, note, "", "Confirm within 15 minutes to share these details and your email with the host.",
      origin + "/verify#" + token, "", "If you didn’t request this, ignore this message.",
    ].join("\n"));
    if (!response.ok) return reply("We couldn’t send the verification email.", 502);
    return reply("Check your email to confirm this inquiry within 15 minutes.");
  } catch {
    return reply(body.token ? "Delivery could not be confirmed. Please contact Kasami." :
      "Couldn’t send your verification email. Please try again later.", 503);
  }
}
