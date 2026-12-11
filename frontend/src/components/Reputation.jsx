import { useCallback, useState } from "react";
import api from "../api/axios";
import { useRequestEffect } from "../api/useRequestEffect";
export default function Reputation({ subject }) {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("");
  useRequestEffect(useCallback(async signal => {
    try { setData((await api.get("/market/reputation/" + subject, { signal })).data); }
    catch { if (!signal.aborted) setStatus("Reputation unavailable"); }
  }, [subject]));
  return <details><summary>Reputation · {data?.count ? data.average.toFixed(1) + " / 5 (" + data.count + ")" : "No ratings yet"}</summary>
    {data?.reviews.map(r => <p key={r._id}>{r.rating}/5 · {r.text} <button onClick={async () => {
      try { await api.post("/market/reviews/" + r._id + "/report"); setStatus("Review reported"); }
      catch { setStatus("Could not report review"); }
    }}>Report</button></p>)}<p role="status">{status}</p></details>;
}
