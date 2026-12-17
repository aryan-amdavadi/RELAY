import { run } from "./helpers";
import { setup } from "./scout-fixtures";
import { plans } from "../../src/server/coalition/plans";
export async function reviewed(identity?: Parameters<typeof setup>[1]) {
  const data = await setup(true, identity);
  const { a, x } = data,
    ref = { id: x.id, head: 1 };
  const call = (body: object) => run(a, (c) => plans(c, { id: x.id, ...body }));
  const { source } = await call({ operation: "preview" });
  const settings = { confirmed: true, stamp: source!.stamp, filters: { suppliers: [x.ref] } };
  const { result } = await call({ operation: "search", ...settings });
  const p = result!.plans[0];
  const save = {
    ...settings,
    operation: "save",
    choice: p.choice,
    selection: p.assignments.map(({ id, count }) => ({ id, count })),
  };
  await call({ ...save, head: 0 });
  return { ...data, ref, call, save };
}
