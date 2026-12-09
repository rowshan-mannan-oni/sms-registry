import type { Metadata } from "next";
import { Cabin, Source_Sans_3 } from "next/font/google";
import { cookies } from "next/headers";
import { parseTheme, THEME_COOKIE } from "@/lib/theme";
import "./globals.css";

// Cabin (after Johnston and Gill's British lettering) for titles; Source Sans 3 for everything else.
const display = Cabin({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const body = Source_Sans_3({
  variable: "--font-body",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "SMS Registry", template: "%s | SMS Registry" },
  description: "Student Management System: Registry module",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);

  return (
    <html
      lang="en-GB"
      // No attribute for "system": the CSS then follows the device setting.
      data-theme={theme === "system" ? undefined : theme}
      className={`${display.variable} ${body.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
