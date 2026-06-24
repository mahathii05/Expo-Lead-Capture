// app/layout.js
import "./globals.css";

export const metadata = {
  title: "Expo Lead Capture",
  description: "Capture leads at expos by scanning visitor QR codes",
  viewport: "width=device-width, initial-scale=1, maximum-scale=1",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
