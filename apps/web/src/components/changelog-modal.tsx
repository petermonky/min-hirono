"use client";

import { changelog } from "@hirono/catalog/changelog";
import { androidApkUrl } from "./android-beta";
import { AppModal } from "./app-modal";

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function ChangelogModal({ onDismiss, androidBeta }: { onDismiss: () => void; androidBeta: boolean }) {
  return <AppModal title="Changelog" onDismiss={onDismiss}>{() => (
      <div className="px-6 pb-2">
        {changelog.map((release) => (
          <section key={release.date} aria-labelledby={`changelog-${release.date}`} className="border-b border-hairline py-6 last:border-b-0">
            <h3 id={`changelog-${release.date}`} className="mb-5 flex flex-wrap items-center gap-3 text-[10px] font-bold uppercase text-secondary">
              <time dateTime={release.date}>{dateFormatter.format(new Date(`${release.date}T12:00:00Z`))}</time>
              {release.status === "unreleased" && <span className="bg-canvas-soft px-2 py-1 text-mute">Unreleased</span>}
            </h3>
            <ul className="space-y-5">
              {androidBeta && release.date === "2026-12-06" && <li>
                <h4 className="text-sm font-bold">Android beta</h4>
                <a href={androidApkUrl} download="your-hirono.apk" className="text-xs text-secondary underline underline-offset-4">Download Android APK</a>
              </li>}
              {release.updates.map((update) => (
                <li key={update.title}>
                  <h4 className="text-sm font-bold">{update.title}</h4>
                  <p className="mt-1 text-xs leading-relaxed text-secondary">{update.description}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
  )}</AppModal>;
}
