// Synthetic declarations for the isolated lab and tests only.
import { option, graph, task, type Task } from "./model";
import { quote } from "../scout/quote";
export const instant = "2026-12-17T09:00:00+05:30";
export function sampleTask(id = "make", from?: Task) {
  return task.parse({
    id,
    process: from ? "Personalize" : "Manufacture",
    product: "boxes",
    unit: "boxes",
    location: "Ahmedabad",
    spec: "Rigid board",
    format: id + " boxes",
    split: true,
    refs: [],
    inputs: from ? [{ from: from.id, unit: from.unit, format: from.format, ratio: 1 }] : [],
  });
}
export function sampleGraph(serial = true) {
  const first = sampleTask(),
    end = sampleTask("print", first);
  return graph.parse({
    schema: 1,
    revision: 1,
    quantity: 150,
    unit: "boxes",
    final: serial ? "print" : "make",
    tasks: serial ? [first, end] : [first],
    coverage: [],
    budget: 4500000,
    operator: "LTE",
    deadline: 12,
    strict: false,
    currency: "INR",
    coordination: 0,
    singleArrival: false,
  });
}
export function sample(t: Task, supplier: string, price = 2100000, count = 150) {
  return option.parse({
    id: t.id + "." + supplier,
    supplier,
    name: "Fictional " + supplier,
    task: t.id,
    publication: supplier + ".1",
    source: "synthetic " + supplier,
    scope: "lab",
    active: true,
    fresh: true,
    participation: "declared",
    product: t.product,
    process: t.process,
    unit: t.unit,
    format: t.format,
    spec: t.spec,
    location: t.location,
    quantity: count,
    terms: {
      facility: supplier,
      resource: supplier,
      capacity: 500,
      minimum: 1,
      maximum: 500,
      lot: 1,
      fits: true,
      accepts: true,
      quality: true,
      parallel: true,
      split: true,
      duration: [4, 4],
      setup: 0,
      calendar: Array.from({ length: 30 }, (_, i) => i),
      handoff: {
        owner: "Recipient",
        acceptance: "Inspect",
        packaging: "Crate",
        route: true,
        days: [1, 1],
        amount: 0,
      },
      arrival: [1, 1],
      yieldBps: 10000,
    },
    quote: quote.parse({
      quantity: count,
      line: t.product,
      unit: t.unit,
      currency: "INR",
      base: price,
      terms: {
        schema: 1,
        basis: "ORDER",
        delivered: true,
        remainderIncluded: true,
        end: "2027-01-01T00:00:00Z",
      },
    }),
  });
}
