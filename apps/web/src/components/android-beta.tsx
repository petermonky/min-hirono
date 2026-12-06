"use client";

import { useState } from "react";
import { dismissAndroidBeta } from "@/app/dismiss-android-beta";
import { AppModal } from "./app-modal";
import { Icon } from "./icon";

export const androidApkUrl = "https://github.com/petermonky/min-hirono/releases/latest/download/your-hirono.apk";

export function AndroidBetaInvite() {
  const [open, setOpen] = useState(true);
  const [retry, setRetry] = useState(false);

  async function dismiss() {
    setOpen(false);
    if (!(await dismissAndroidBeta().catch(() => false))) {
      setRetry(true);
      setOpen(true);
    }
  }

  if (!open) return null;
  return <AppModal title="It's about time..." onDismiss={() => void dismiss()}>{close => (
    <div className="grid justify-items-center gap-3 p-6">
      <a href={androidApkUrl} download="your-hirono.apk" aria-label="Download Android APK"
        onClick={() => close()} className="chunky-button grid size-12 place-items-center">
        <Icon name="download" className="size-5" />
      </a>
      {retry && <p role="alert" className="text-xs text-error">Couldn’t save your choice. Close to try again.</p>}
    </div>
  )}</AppModal>;
}
