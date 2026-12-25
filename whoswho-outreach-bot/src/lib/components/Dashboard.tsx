import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "WHOSWHO Outreach Bot & Dashboard",
  description: "Excel-driven WhatsApp & Outlook outreach with position analytics",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}