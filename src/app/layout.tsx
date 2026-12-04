import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";

export const metadata: Metadata = {
  title: "Мини-ЦРМ & Таск-трекер",
  description: "Командный трекер задач, клиентов, звонков и дедлайнов",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                var m = localStorage.getItem("color-scheme");
                if (m) document.querySelector('meta[name="color-scheme"]').content = m;
                var c = JSON.parse(localStorage.getItem("crm-theme-config") || "null");
                if (c) {
                  var r = document.documentElement;
                  if (c.preset) r.setAttribute("data-theme-preset", c.preset);
                  if (c.radiusStyle) r.setAttribute("data-radius", c.radiusStyle);
                  if (c.fontStyle) r.setAttribute("data-font", c.fontStyle);
                  if (c.preset === "custom" && c.accentColor) {
                    r.style.setProperty("--accent", c.accentColor);
                    r.style.setProperty("--accent-hover", c.accentColor);
                  }
                }
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body className="antialiased">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
