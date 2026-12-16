"use client";
import { useState } from "react";
import type { Vertex, Link } from "@/domain/capability-graph/graph";
export function Explorer({ nodes, edges }: { nodes: Vertex[]; edges: Link[] }) {
  const [selected, select] = useState(nodes[0].id),
    [query, search] = useState(""),
    [type, filter] = useState(""),
    [state, verify] = useState(""),
    [zoom, scale] = useState(1),
    [expanded, toggle] = useState(true);
  const [x, pan] = useState(0),
    [y, move] = useState(0);
  const current = nodes.find((n) => n.id === selected)!;
  const matches = nodes.filter(
    (n) =>
      (!type || type === n.type) &&
      (!state || n.state === state) &&
      n.name.toLowerCase().includes(query.toLowerCase()),
  );
  const links = edges.filter((e) => e.from === selected || e.to === selected);
  const other = (e: Link) => (e.from === selected ? e.to : e.from);
  const adjacent = expanded ? links.filter((e) => matches.some((n) => n.id === other(e))) : [];
  const visible = adjacent.slice(0, 7);
  return (
    <section className="panel block-pad">
      <h2>Capability Graph</h2>
      <div className="tools">
        <input
          aria-label="Search nodes"
          placeholder="Search nodes"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select aria-label="Node category" value={type} onChange={(e) => filter(e.target.value)}>
          <option value="">All categories</option>
          {Array.from(new Set(nodes.map((n) => n.type))).map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select aria-label="Evidence state" value={state} onChange={(e) => verify(e.target.value)}>
          <option value="">All evidence states</option>
          {Array.from(new Set(nodes.map((n) => n.state))).map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <div className="tools">
        {matches.slice(0, 16).map((n) => (
          <button
            className="outline"
            key={n.id}
            aria-pressed={selected === n.id}
            onClick={() => select(n.id)}
          >
            {n.name}
          </button>
        ))}
      </div>
      <small>
        {matches.length} matches · Search to narrow results. Diagram shows up to seven neighbors.
      </small>
      <div className="tools">
        <button className="outline" onClick={() => scale(Math.min(2, zoom + 0.2))}>
          Zoom in
        </button>
        <button className="outline" onClick={() => scale(Math.max(0.5, zoom - 0.2))}>
          Zoom out
        </button>
        <button className="outline" onClick={() => toggle(!expanded)}>
          {expanded ? "Collapse" : "Expand"}
        </button>
        <button
          className="outline"
          onClick={() => {
            select(nodes[0].id);
            filter("");
            search("");
            verify("");
            scale(1);
            pan(0);
            move(0);
            toggle(true);
          }}
        >
          Reset view
        </button>
      </div>
      <svg
        aria-label="Drag to pan the capability graph"
        role="img"
        viewBox="0 0 700 400"
        style={{ width: "100%", borderRadius: 14, background: "#faf8f2", touchAction: "none" }}
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            pan(x + e.movementX);
            move(y + e.movementY);
          }
        }}
      >
        <g transform={"translate(" + (350 + x) + " " + (200 + y) + ") scale(" + zoom + ")"}>
          <g fill="#184a40">
            <rect x="-95" y="-29" width="190" height="58" rx="16" />
            <text fill="white" textAnchor="middle" y="5">
              {current.name.slice(0, 20)}
            </text>
          </g>
          {visible.map((e, i) => {
            const n = nodes.find((n) => n.id === other(e))!,
              side = i % 2 ? 1 : -1,
              dy = Math.floor(i / 2) * 100 - 146;
            return (
              <g
                key={i}
                onPointerDown={(ev) => ev.stopPropagation()}
                onClick={() => select(n.id)}
                style={{ cursor: "pointer" }}
              >
                <path
                  stroke="#b28e67"
                  fill="none"
                  strokeWidth="2"
                  d={"M" + side * 95 + " 0 Q" + side * 135 + " 0 " + side * 146 + " " + dy}
                />
                <g transform={"translate(" + side * 240 + " " + dy + ")"}>
                  <rect x="-94" y="-34" width={188} height={68} rx="13" fill="#fff" stroke="#c6c5bb" />
                  <text textAnchor="middle" y="-8" fontSize="12" fill="#953d16">
                    {e.type}
                  </text>
                  <text textAnchor="middle" y="13">
                    {n.name.slice(0, 19)}
                  </text>
                </g>
              </g>
            );
          })}
        </g>
      </svg>
      <h3>
        {current.name} · {current.type}
      </h3>
      <p>
        {current.state} · Revision {current.revision}
      </p>
      <h3>Relationship list</h3>
      {adjacent.map((e, i) => (
        <div className="entry" key={i}>
          <button className="outline" onClick={() => select(other(e))}>
            {e.from === selected ? "Outgoing" : "Incoming"} · {e.type} ·{" "}
            {nodes.find((n) => n.id === other(e))?.name}
          </button>
          <small>
            {e.provenance} · {e.visibility} · {e.state} · v{e.revision} · {e.since ?? "Start unknown"} –{" "}
            {e.until ?? "End unknown"}
          </small>
        </div>
      ))}
      {!adjacent.length && <p>No expanded links match these filters.</p>}
      <details>
        <summary>Browse matching nodes as a list</summary>
        {matches.map((n) => (
          <button className="outline" key={n.id} onClick={() => select(n.id)}>
            {n.type} · {n.name}
          </button>
        ))}
      </details>
    </section>
  );
}
