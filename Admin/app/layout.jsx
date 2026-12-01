import "./globals.css";

export const metadata = {
  title: { default: "Scorpion AI Admin", template: "%s · Scorpion AI Admin" },
  robots: { index: false, follow: false, nocache: true },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="scorpion">
      <body className="min-h-screen bg-base-300 text-base-content antialiased">{children}</body>
    </html>
  );
}
