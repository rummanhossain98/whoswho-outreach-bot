import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "WHOSWHO Outreach Bot & Dashboard",
  description: "Excel-driven WhatsApp & Outlook outreach with position analytics",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f4f6f9] text-slate-900 antialiased">
        <div className="mx-auto max-w-7xl px-4 py-6">{children}</div>
      </body>
    </html>
  );
}
