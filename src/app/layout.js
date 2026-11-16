import { JetBrains_Mono, Nunito, Pixelify_Sans } from "next/font/google";
import { siteConfig } from "@/lib/site";
import "./globals.css";

const pixel = Pixelify_Sans({ variable: "--font-pixel", subsets: ["latin"], weight: ["500", "600", "700"] });
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["400", "600", "700", "800"] });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"], weight: ["400", "600"] });

export const metadata = {
  title: { default: `${siteConfig.name} — your coding companion`, template: `%s · ${siteConfig.name}` },
  description: siteConfig.description,
  applicationName: siteConfig.name,
};

export const viewport = {
  themeColor: "#fffbf4",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${pixel.variable} ${nunito.variable} ${jetbrains.variable}`}>
      <body>{children}</body>
    </html>
  );
}
