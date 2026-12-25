import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "WHOSWHO Outreach Bot & Dashboard",
  description: "Excel-driven WhatsApp & Outlook outreach with position analytics",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#f4f6f9", color: "#0f172a" }}>
        <div style={{ maxWidth: 1280, margin: "0 auto", padding: "24px 16px" }}>{children}</div>
      </body>
    </html>
  );
}
