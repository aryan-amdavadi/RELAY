"use client";
import { useState } from "react";
import { categories } from "@/domain/procurement/categories";
import { type Scope, perform, message } from "./client";
type Results = {
  more: boolean;
  items: {
    id: string;
    title: string;
    status: string;
    category: string;
    price: string;
    quantity: string;
    arrival: string;
    private: boolean;
    updatedAt: string;
    name: string;
    ready: string;
  }[];
};
export function Library({
  scope,
  initial,
  drafts,
}: {
  scope: Scope;
  initial: Results;
  drafts: boolean;
}) {
  const [result, setResult] = useState(initial);
  const [filters, setFilters] = useState({
    query: "",
    sort: "updated",
    status: drafts ? "DRAFT" : "",
    category: "",
    page: 1,
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function search(values: typeof filters) {
    setBusy(true);
    try {
      setResult(await perform<Results>(scope, { ...values, type: "list" }));
      setFilters(values);
      setError("");
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <form
        className="tools"
        method="post"
        onSubmit={(e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          void search({ ...filters, ...data, page: 1 });
        }}
      >
        <input
          name="query"
          aria-label="Search requirements"
          placeholder="Search your briefs"
          maxLength={120}
        />
        {!drafts && (
          <select name="status" aria-label="Status">
            <option value="">All statuses</option>
            {["DRAFT", "NEEDS_CLARIFICATION", "READY_FOR_REVIEW", "CONFIRMED", "ARCHIVED"].map((x) => (
              <option key={x} value={x}>
                {x.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        )}
        <select name="category" aria-label="Category">
          <option value="">All categories</option>
          {categories.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select name="sort" aria-label="Sort">
          <option value="updated">Recently updated</option>
          <option value="created">Newest first</option>
          <option value="budget">Lowest total cap</option>
          <option value="arrival">Earliest arrival</option>
        </select>
        <button className="solid" disabled={busy}>
          Search
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {!result.items.length && <p>No matching requirements in this workspace.</p>}
      {result.items.map((r) => (
        <a className="panel block-pad" key={r.id} href={"/requirements/" + r.id}>
          <small>
            {r.status.replaceAll("_", " ")} · {r.private ? "Private" : "Shared"} ·{" "}
            {r.name ?? "Former member"}
          </small>
          <h3>{r.title}</h3>
          <p>
            {r.category || "Unclassified"} · {r.quantity || "Quantity pending"} ·{" "}
            {r.price || "Budget pending"} · {r.arrival || "Arrival pending"}
          </p>
          <small>
            {r.ready === "true" ? "Complete" : "Details pending"} · Updated{" "}
            {new Date(r.updatedAt).toISOString()}
          </small>
        </a>
      ))}
      <div className="tools">
        <button
          disabled={busy || filters.page === 1}
          onClick={() => search({ ...filters, page: filters.page - 1 })}
        >
          Previous
        </button>
        Page {filters.page}
        <button
          disabled={busy || !result.more}
          onClick={() => search({ ...filters, page: filters.page + 1 })}
        >
          Next
        </button>
      </div>
    </>
  );
}
