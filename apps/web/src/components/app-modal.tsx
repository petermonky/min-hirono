"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/icon";

type Close = (after?: () => void) => void;

export function AppModal({ title, onDismiss, locked = false, descriptionId, children }: {
  title: string;
  onDismiss: () => void;
  locked?: boolean;
  descriptionId?: string;
  children: (close: Close) => ReactNode;
}) {
  const titleId = useId();
  const afterClose = useRef<(() => void) | undefined>(undefined);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closingRef = useRef(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const backdropPress = useRef(false);
  const [closing, setClosing] = useState(false);

  const requestClose: Close = after => {
    if (closingRef.current) return;
    closingRef.current = true;
    afterClose.current = after;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      dialogRef.current?.close();
      return;
    }
    setClosing(true);
    // Still close if the browser does not dispatch the animation-end event.
    closeTimer.current = setTimeout(() => dialogRef.current?.close(), 150);
  };

  useEffect(() => {
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    const body = document.body;
    const root = document.documentElement;
    const previousPadding = body.style.paddingRight;
    const previousOverflow = root.style.overflow;
    const previousScrollBehavior = root.style.scrollBehavior;
    const scrollbarWidth = window.innerWidth - root.clientWidth;
    const paddingRight = parseFloat(getComputedStyle(body).paddingRight) || 0;

    // Lock the viewport without changing the sticky header's containing block.
    body.style.paddingRight = `${paddingRight + scrollbarWidth}px`;
    root.style.overflow = "hidden";
    const preventBackdropScroll = (event: TouchEvent) => {
      const dialog = dialogRef.current;
      const touch = event.touches[0];
      if (!dialog || !touch) return;
      const bounds = dialog.getBoundingClientRect();
      if (touch.clientX < bounds.left || touch.clientX > bounds.right || touch.clientY < bounds.top || touch.clientY > bounds.bottom) {
        event.preventDefault();
      }
    };
    document.addEventListener("touchmove", preventBackdropScroll, { passive: false });
    if (!dialogRef.current?.open) dialogRef.current?.showModal();

    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
      document.removeEventListener("touchmove", preventBackdropScroll);
      body.style.paddingRight = previousPadding;
      root.style.overflow = previousOverflow;
      root.style.scrollBehavior = "auto";
      window.scrollTo({ left: scrollX, top: scrollY, behavior: "instant" });
      root.style.scrollBehavior = previousScrollBehavior;
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onClose={() => { onDismiss(); afterClose.current?.(); }}
      onCancel={(event) => { event.preventDefault(); if (!locked) requestClose(); }}
      onPointerDown={(event) => {
        const bounds = event.currentTarget.getBoundingClientRect();
        backdropPress.current = event.target === event.currentTarget && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom);
      }}
      onClick={(event) => {
        const bounds = event.currentTarget.getBoundingClientRect();
        const outside = event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom;
        if (!locked && backdropPress.current && event.target === event.currentTarget && outside) requestClose();
        backdropPress.current = false;
      }}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget && event.animationName === "changelog-out") dialogRef.current?.close();
      }}
      data-closing={closing}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className="changelog-modal m-auto max-h-[calc(100dvh-40px)] w-[min(520px,calc(100%-40px))] overflow-y-auto overscroll-contain border border-ink bg-canvas p-0 text-ink"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-hairline bg-canvas px-6 py-4">
        <h2 id={titleId} className="display-sm">{title}</h2>
        <button type="button" disabled={locked || closing} onClick={() => requestClose()} aria-label={`Close ${title}`} className="grid size-11 shrink-0 place-items-center">
          <Icon name="x" className="size-5" />
        </button>
      </div>
      {/* eslint-disable-next-line react-hooks/refs -- Children attach the close callback to event handlers. */}
      <div inert={closing}>{children(requestClose)}</div>
    </dialog>
  );
}
