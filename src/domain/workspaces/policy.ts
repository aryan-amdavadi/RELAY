export type Role = "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";
export const manager = (role: Role) => role === "OWNER" || role === "ADMIN";
export const mayManage = (role: Role, target: Role) =>
  target !== "OWNER" && (role === "OWNER" || (role === "ADMIN" && target !== "ADMIN"));
export const writer = (role: Role) => role !== "VIEWER";
export function mayEdit(role: Role, own: boolean, personal: boolean) {
  return writer(role) && (own || (!personal && manager(role)));
}
