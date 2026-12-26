"use client";

import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/app/lib/utils";

/**
 * Wraps a list of links with one highlight that glides to whichever link is
 * pointed at. It fades in where the pointer enters, and out where it leaves.
 * Touch is left out, as a tap has no hover to follow.
 */
export default function SlidingHighlight({
  children,
  highlightClassName = "bg-(--fill)",
}: {
  children: ReactNode;
  highlightClassName?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState({
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    visible: false,
    // Only glide between two links, not from wherever it was last seen
    glide: false,
  });

  const moveTo = (target: EventTarget) => {
    const link = (target as Element).closest("a");
    if (!link || !root.current) return;
    const from = root.current.getBoundingClientRect();
    const to = link.getBoundingClientRect();
    setSpot((last) => ({
      x: to.left - from.left,
      y: to.top - from.top,
      width: to.width,
      height: to.height,
      visible: true,
      glide: last.visible,
    }));
  };
  const hide = () => setSpot((last) => ({ ...last, visible: false }));

  return (
    <div
      ref={root}
      className="relative isolate"
      onPointerOver={(e) => e.pointerType === "mouse" && moveTo(e.target)}
      onPointerLeave={hide}
      onFocus={(e) => e.target.matches(":focus-visible") && moveTo(e.target)}
      onBlur={hide}
    >
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute left-0 top-0 -z-10",
          spot.glide &&
            "transition-[transform,width,height] duration-350 ease-[cubic-bezier(.5,0,.2,1)] motion-reduce:transition-none",
        )}
        style={{
          width: spot.width,
          height: spot.height,
          transform: `translate3d(${spot.x}px, ${spot.y}px, 0)`,
        }}
      >
        <span
          className={cn(
            "absolute inset-0 rounded-xl transition-opacity duration-300 ease-in-out motion-reduce:transition-none",
            highlightClassName,
            !spot.visible && "opacity-0",
          )}
        />
      </span>
      {children}
    </div>
  );
}
