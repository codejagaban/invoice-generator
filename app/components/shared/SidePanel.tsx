"use client";

/**
 * Panel that slides in from the right: quick views and add/edit forms.
 *
 * It is drawn with springs, not CSS keyframes, so it can be reopened or
 * closed halfway through its own animation without jumping, and on a touch
 * screen it can be thrown away to the right by its header.
 */

import { Dialog } from "radix-ui";
import {
  AnimatePresence,
  MotionConfig,
  animate,
  motion,
  useDragControls,
  useMotionValue,
} from "motion/react";
import { Button } from "@/app/components/ui/button";
import { X } from "@/app/components/shared/icons";
import { cn } from "@/app/lib/utils";

/** How far the panel travels, a little more than its own width. */
const WIDTH = { md: 500, lg: 640 };
const SPRING = { type: "spring", bounce: 0, duration: 0.4 } as const;

export default function SidePanel({
  open,
  onOpenChange,
  title,
  description,
  header,
  footer,
  children,
  size = "md",
  modal = true,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Read out by screen readers; also shown unless `header` replaces it. */
  title: string;
  description?: string;
  /** Custom top area. The title is then only for screen readers. */
  header?: React.ReactNode;
  /** Pinned to the bottom, for the main actions. */
  footer?: React.ReactNode;
  children: React.ReactNode;
  size?: "md" | "lg";
  /**
   * A form takes over: the page behind is dimmed and cannot be used. Pass
   * false for a panel that sits beside the page, such as a quick view, so
   * the list stays usable and another row can be picked straight away.
   */
  modal?: boolean;
}) {
  const width = WIDTH[size];
  const x = useMotionValue(0);
  const dragControls = useDragControls();

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange} modal={modal}>
      {/* Reduced motion keeps the fade and drops the slide */}
      <MotionConfig reducedMotion="user">
        <AnimatePresence>
          {open && (
            <Dialog.Portal forceMount>
              {modal && (
                <Dialog.Overlay asChild forceMount>
                  <motion.div
                    data-slot="sheet-overlay"
                    className="fixed inset-0 z-50 bg-black/30 supports-backdrop-filter:backdrop-blur-xs"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                  />
                </Dialog.Overlay>
              )}
              <Dialog.Content
                asChild
                forceMount
                // A panel beside the page stays open while the page is used;
                // only Escape, its close button or a new row change it.
                onInteractOutside={
                  modal ? undefined : (e) => e.preventDefault()
                }
              >
                <motion.div
                  data-slot="sheet-content"
                  style={{ x }}
                  initial={{ x: width, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{
                    x: width,
                    opacity: 0,
                    transition: { ...SPRING, duration: 0.3 },
                  }}
                  transition={SPRING}
                  drag="x"
                  dragControls={dragControls}
                  dragListener={false}
                  dragConstraints={{ left: 0 }}
                  dragElastic={{ left: 0.08, right: 1 }}
                  onDragEnd={(_, info) => {
                    // Where the throw would land, not where the finger let go
                    const landing = info.offset.x + info.velocity.x * 0.2;
                    if (landing > width * 0.4) onOpenChange(false);
                    else
                      animate(x, 0, {
                        ...SPRING,
                        velocity: info.velocity.x,
                      });
                  }}
                  className={cn(
                    "fixed inset-y-2 right-2 z-50 flex w-[calc(100%-1rem)] flex-col overflow-hidden rounded-[22px] border border-(--border) bg-(--background) text-sm outline-none",
                    "shadow-[0_12px_40px_-12px_rgba(24,24,27,0.25)]",
                    size === "lg" ? "sm:max-w-[620px]" : "sm:max-w-[480px]",
                  )}
                >
                  <div
                    // On a touch screen the header is the handle for swiping
                    // the panel away; a mouse still selects text as usual.
                    onPointerDown={(e) => {
                      if (e.pointerType === "touch") dragControls.start(e);
                    }}
                    className="shrink-0 touch-pan-y border-b border-(--border) py-4 pl-6 pr-16"
                  >
                    {header ? (
                      <>
                        <Dialog.Title className="sr-only">{title}</Dialog.Title>
                        {description && (
                          <Dialog.Description className="sr-only">
                            {description}
                          </Dialog.Description>
                        )}
                        {header}
                      </>
                    ) : (
                      <>
                        <Dialog.Title className="text-base font-semibold text-black dark:text-white">
                          {title}
                        </Dialog.Title>
                        {description && (
                          <Dialog.Description className="mt-0.5 text-sm text-(--muted)">
                            {description}
                          </Dialog.Description>
                        )}
                      </>
                    )}
                  </div>
                  <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
                    {children}
                  </div>
                  {footer && (
                    <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-(--border) px-6 py-4">
                      {footer}
                    </div>
                  )}
                  <Dialog.Close asChild>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="absolute right-4 top-3.5"
                      aria-label="Close"
                    >
                      <X aria-hidden="true" />
                    </Button>
                  </Dialog.Close>
                </motion.div>
              </Dialog.Content>
            </Dialog.Portal>
          )}
        </AnimatePresence>
      </MotionConfig>
    </Dialog.Root>
  );
}
