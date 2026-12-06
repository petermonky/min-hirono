import type { Metadata, Viewport } from "next";
import { panelMotion } from "@hirono/ui/panel-motion";
import { Suspense, type CSSProperties } from "react";
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/700.css";
import "@fontsource/barlow/900.css";
import { NavigationProgress } from "@/components/navigation-progress";
import { getSession } from "@/lib/session";
import { getCatalog } from "@/lib/catalog";
import { getFriendsDirectory } from "@/lib/friends-store";
import { SessionDataProvider } from "@/components/session-data";
import { AndroidBetaInvite } from "@/components/android-beta";
import { androidBetaEligible } from "@/lib/android-beta";
import "./globals.css";

export const metadata: Metadata = {
  title: "your hirono",
  description: "they yearn to be yours",
  icons: {
    icon: [
      { url: "/brand/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/hirono-head.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/brand/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FFFFFF",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await getSession();
  const data = session && await Promise.all([
    getCatalog(), getFriendsDirectory(session.username).catch(error => { console.error(error); return null; }),
  ]);
  return (
    <html lang="en" style={{
      "--motion-easing": `cubic-bezier(${panelMotion.curve.join(",")})`,
      "--panel-duration": `${panelMotion.duration}ms`,
      "--panel-fade": `${panelMotion.fadeDuration}ms`,
      "--filter-gap": `${panelMotion.filterGap}px`,
      "--series-gap": `${panelMotion.seriesGap}px`,
      "--wide-series-gap": `${panelMotion.wideSeriesGap}px`,
    } as CSSProperties}>
      <body className="antialiased">
        <Suspense fallback={null}><NavigationProgress /></Suspense>
        {session && androidBetaEligible(session.username, process.env.VERCEL_ENV) && !session.androidBetaDismissed && <AndroidBetaInvite key={session.username} />}
        {session && data ? <SessionDataProvider key={session.username} releases={data[0]} initialDirectory={data[1]} initialAvatarPath={session.avatarPath}>{children}</SessionDataProvider> : children}
      </body>
    </html>
  );
}
