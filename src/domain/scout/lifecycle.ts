export const limits = {
  recipients: 5,
  workspace: 20,
  supplier: 30,
  followups: 3,
  message: 1200,
  questions: 24,
  concurrent: 1,
};
export function canAdd(count: number, cap = limits.recipients) {
  return count >= 0 && count < cap;
}
export function terminal(state: string) {
  return ["CANCELLED", "CLOSED", "EXPIRED", "DECLINED"].includes(state);
}
export function transition(state: string, action: string, sent: number) {
  if (terminal(state)) return null;
  if (action === "cancel" && !sent) return "CANCELLED";
  if (action === "close" && sent) return "CLOSED";
  if (!sent || ["APPROVED", "DRAFT"].includes(state)) return null;
  if (action === "review" && state === "DISPATCHED") return "UNDER_REVIEW";
  if (action === "decline") return "DECLINED";
  return null;
}
