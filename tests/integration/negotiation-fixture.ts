import { run } from "./helpers";
import { setup } from "./scout-fixtures";
import { create } from "../../src/server/scout/threads";
import { approve } from "../../src/server/scout/approval";
import { dispatch } from "../../src/server/scout/dispatch";
import { respond } from "../../src/server/scout/responses";
export async function delivered(identity?: Parameters<typeof setup>[1]) {
  const t = await setup(true, identity);
  const d = await run(t.a, (c) =>
    create(c, { target: t.x, settings: { city: true, deadline: true, specs: true } }),
  );
  const proof = await run(t.a, (c) =>
    approve(c, { id: d.id, version: 1, explicit: true, digest: d.digest }),
  );
  await run(t.a, (c) => dispatch(c, proof));
  const { product, quantity, unit, currency } = d.visible.fields;
  const quote = {
    line: product,
    quantity,
    unit,
    currency,
    unitPrice: 26000,
    earliest: "2026-12-20",
    latest: "2026-12-21",
    terms: {
      schema: 1,
      remainderIncluded: true,
      delivered: true,
      end: "2099-01-01T00:00:00Z",
      extras: [{ key: "freight", amount: null, disposition: "EXTRA" }],
    },
  };
  const reply = (
    version: number,
    q: unknown = quote,
    operation = "submit",
    request = crypto.randomUUID(),
  ) =>
    run(t.s, (c) =>
      respond(c, { id: d.id, version, operation, request, data: { answers: [], quote: q } }),
    );
  return { ...t, d, quote, reply, id: d.id };
}
export async function commercial(complete = false, identity?: Parameters<typeof setup>[1]) {
  const t = await delivered(identity);
  if (!complete) await t.reply(3);
  else {
    const day = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
    const quote = {
      ...t.quote,
      earliest: day(2),
      latest: day(4),
      terms: { ...t.quote.terms, extras: [] },
    };
    const answers = t.d.visible.questions
      .filter((q) => ["product", "capacity", "region", "quantity"].includes(q.id))
      .map((q) => ({
        id: q.id,
        state: "CONFIRMED_BY_SUPPLIER",
        value: q.id === "capacity" ? "180" : "yes",
      }));
    await run(t.s, (c) =>
      respond(c, {
        id: t.id,
        version: 3,
        operation: "submit",
        request: crypto.randomUUID(),
        data: { quote, answers },
      }),
    );
  }
  return { ...t, ref: { brief: t.x.id, inquiry: t.id, revision: 1, number: 1 } };
}
