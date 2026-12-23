import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

const labels = {
  pending: "Awaiting verification",
  expired: "Verification expired",
  queued: "Queued for delivery",
  accepted: "Accepted, awaiting receipt",
  delivered: "Delivered",
  failed: "Delivery failed",
  missing: "Verified without a delivery attempt",
};

type Inquiry = {
  id: string; created_at: string; listing: string; slug: string; host: string;
  move_in: string | null; move_out: string | null; status: keyof typeof labels;
  verified_at: string | null; delivered_at: string | null; attempt_number: number | null;
};

const pageSize = 20;
const time = (value: string) => new Date(value).toLocaleString(undefined, {
  dateStyle: "medium", timeStyle: "short",
});

export function Inquiries({ db, back }: { db: SupabaseClient; back: () => void }) {
  const [rows, setRows] = useState<Inquiry[]>([]);
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(0);
  const [revision, refresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setFailed(false);
      const start = page * pageSize;
      let query = db.from("operator_inquiries").select("*")
        .order("created_at", { ascending: false }).order("id").range(start, start + pageSize);
      if (filter) query = query.eq("status", filter);
      const { data, error } = await query.abortSignal(controller.signal);
      if (controller.signal.aborted) return;
      setRows(data ?? []);
      setFailed(Boolean(error));
      setLoading(false);
    }
    void load();
    return () => controller.abort();
  }, [db, filter, page, revision]);

  return <>
    <button className="quiet" onClick={back}>← All listings</button>
    <div className="row">
      <h1>Inquiries</h1>
      <button disabled={loading} onClick={() => refresh(n => n + 1)}>Refresh</button>
    </div>
    <p>Delivery confirms receipt in the local test inbox. Refresh to see the latest status.</p>
    <div className="row">
      <label>Status
        <select value={filter} onChange={event => { setFilter(event.target.value); setPage(0); }}>
          <option value="">All inquiries</option>
          {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
    </div>
    {loading ? <p>Loading inquiries…</p> : failed ? <p role="alert">Couldn’t load inquiries. Try refreshing.</p> :
      <>
        {!rows.length && <p>{filter ? "No inquiries with this status." : "No inquiries yet."}</p>}
        {rows.slice(0, pageSize).map(row => <article key={row.id}>
          <small>{labels[row.status]}</small>
          <h2>{row.listing}</h2>
          <p>Host · {row.host}</p>
          <p>{row.move_in ? row.move_in + " to " + row.move_out : "Flexible dates"}</p>
          <p>Received {time(row.created_at)}</p>
          {row.verified_at && <p>Verified {time(row.verified_at)}</p>}
          {row.attempt_number && <p>Delivery attempt {row.attempt_number}</p>}
          {row.delivered_at && <p>Delivered {time(row.delivered_at)}</p>}
        </article>)}
        <div className="row">
          {page > 0 && <button className="quiet" onClick={() => setPage(page - 1)}>Newer inquiries</button>}
          {rows.length > pageSize && <button className="quiet" onClick={() => setPage(page + 1)}>Older inquiries</button>}
        </div>
      </>}
  </>;
}
