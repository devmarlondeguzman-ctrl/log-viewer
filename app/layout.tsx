import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Log Viewer",
  description: "A private workspace to manage applications and browse their text logs.",
  icons: {
    icon: "/app-logo.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
