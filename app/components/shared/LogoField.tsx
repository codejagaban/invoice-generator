"use client";

/**
 * Logo picker for forms: a preview, an upload button and a remove button.
 */

import { useId } from "react";
import { ImagePlus } from "@/app/components/shared/icons";
import { Button } from "@/app/components/ui/button";

export default function LogoField({
  label = "Logo",
  logo,
  error,
  inputRef,
  onPick,
  onRemove,
}: {
  label?: string;
  logo?: string;
  error?: string;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onPick: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemove: () => void;
}) {
  const id = useId();
  return (
    <div className="p-1">
      <p className="text-sm font-medium text-black dark:text-white">{label}</p>
      <div className="mt-2 flex items-center gap-4">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logo}
            alt=""
            className="size-14 shrink-0 rounded-2xl border border-(--border) bg-white object-contain p-1"
          />
        ) : (
          <div className="grid size-14 shrink-0 place-items-center rounded-2xl border border-dashed border-(--border) text-(--muted)">
            <ImagePlus className="size-5" aria-hidden="true" />
          </div>
        )}
        <div className="min-w-0">
          <input
            ref={inputRef}
            id={id}
            type="file"
            accept="image/*"
            onChange={onPick}
            className="sr-only"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => inputRef.current?.click()}
            >
              {logo ? "Change" : "Upload"}
            </Button>
            {logo && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onRemove}
              >
                Remove
              </Button>
            )}
          </div>
          <p
            className={
              error
                ? "mt-1.5 text-[0.8125rem] text-destructive"
                : "mt-1.5 text-[0.8125rem] text-(--muted)"
            }
            role={error ? "alert" : undefined}
          >
            {error ?? "PNG, JPG or SVG, up to 2MB"}
          </p>
        </div>
      </div>
    </div>
  );
}
