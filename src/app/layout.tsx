import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Iniformku — AI form builder & link shortener",
  description: "Describe a form in plain words or build it by hand. Share it with short links on your own domain.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
