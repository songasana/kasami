import type { Metadata } from "next";
import "./styles.css";

export const metadata: Metadata = {
  title: "Kasami | Furnished homes by the month",
  description: "Explore furnished monthly rentals in Rwanda and the Dominican Republic.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
