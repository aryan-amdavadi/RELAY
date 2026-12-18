import { run } from "./helpers";
import { setup } from "./scout-fixtures";
import { create } from "../../src/server/scout/threads";
import { approve } from "../../src/server/scout/approval";
import { dispatch } from "../../src/server/scout/dispatch";
import { respond } from "../../src/server/scout/responses";
export async function delivered() {
  const t = await setup();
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
export async function commercial() {
  const t = await delivered();
  await t.reply(3);
  return { ...t, ref: { brief: t.x.id, inquiry: t.id, revision: 1, number: 1 } };
}
