import { Jost } from "next/font/google";
import "./globals.css";

const jost = Jost({ subsets: ["latin"], variable: "--font-jost", display: "swap" });

export const metadata = {
  title: { default: "Scorpion AI Admin", template: "%s · Scorpion AI Admin" },
  robots: { index: false, follow: false, nocache: true },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="scorpion" className={jost.variable}>
      <body className="min-h-screen text-base-content antialiased">{children}</body>
    </html>
  );
}
