// Demo accounts created by the seed. The login page lists them only when
// DEMO_LOGINS=true, so a real deployment never shows them.

export const DEMO_PASSWORD = "registry-demo";

export const DEMO_ACCOUNTS = [
  { email: "registry@uni.example", name: "Sarah Mitchell", note: "Registry: students and fees" },
  {
    email: "academic@uni.example",
    name: "Dr Helen Carter",
    note: "Academic: assessments and marking",
  },
  {
    email: "oliver.bennett@uni.example",
    name: "Oliver Bennett",
    note: "Student with overdue fees",
  },
  { email: "amelia.clarke@uni.example", name: "Amelia Clarke", note: "Student, fully paid" },
  {
    email: "hannah.brooks@uni.example",
    name: "Hannah Brooks",
    note: "Graduate: full degree result",
  },
] as const;

export type DemoAccount = (typeof DEMO_ACCOUNTS)[number];

export function demoLoginsEnabled(): boolean {
  return process.env.DEMO_LOGINS === "true";
}
