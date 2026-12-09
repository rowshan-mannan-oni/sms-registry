// Demo accounts created by the seed. The login page lists them only when
// DEMO_LOGINS=true, so a real deployment never shows them.

export const DEMO_PASSWORD = "registry-demo";

export const DEMO_ACCOUNTS = [
  { email: "registry@uni.example", name: "Sarah Mitchell", note: "Registry staff" },
  {
    email: "oliver.bennett@uni.example",
    name: "Oliver Bennett",
    note: "Student with overdue fees",
  },
  { email: "amelia.clarke@uni.example", name: "Amelia Clarke", note: "Student, fully paid" },
] as const;

export type DemoAccount = (typeof DEMO_ACCOUNTS)[number];

export function demoLoginsEnabled(): boolean {
  return process.env.DEMO_LOGINS === "true";
}
