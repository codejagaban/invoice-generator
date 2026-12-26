"use client";

import { useEffect, useRef, useState } from "react";
import SlidingHighlight from "@/app/components/shared/SlidingHighlight";
import { cn } from "@/app/lib/utils";

/** Stands out on the gray page, where the usual fill cannot be seen. */
const TINT = "bg-[#e6e6e6] dark:bg-(--fill)";

/** How far down the window a section has to reach to be the one being read. */
const READING_LINE = 160;

/** Links to each section, with the one being read marked. */
export default function Contents({
  sections,
}: {
  sections: { id: string; title: string }[];
}) {
  const [current, setCurrent] = useState(sections[0].id);
  // A short last section never reaches the reading line, so a click decides
  // the jump it causes, and scrolling decides again after that
  const picked = useRef({ id: "", at: 0 });

  useEffect(() => {
    const update = () => {
      if (Date.now() - picked.current.at < 500) {
        setCurrent(picked.current.id);
        return;
      }
      const atEnd =
        window.scrollY > 0 &&
        window.innerHeight + window.scrollY >=
          document.documentElement.scrollHeight - 2;
      const reached = sections.filter(({ id }) => {
        const top = document.getElementById(id)?.getBoundingClientRect().top;
        return top !== undefined && top <= READING_LINE;
      });
      setCurrent(
        (atEnd ? sections.at(-1) : (reached.at(-1) ?? sections[0]))!.id,
      );
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [sections]);

  return (
    <nav
      aria-labelledby="contents-title"
      className="sticky top-24 hidden self-start lg:block"
    >
      <p
        id="contents-title"
        className="mb-2 px-3 text-sm font-semibold text-black dark:text-white"
      >
        On this page
      </p>
      <SlidingHighlight highlightClassName={TINT}>
        <ul className="flex flex-col gap-0.5">
          {sections.map(({ id, title }) => {
            const on = id === current;
            return (
              <li key={id}>
                <a
                  href={`#${id}`}
                  aria-current={on ? "location" : undefined}
                  onClick={() => {
                    picked.current = { id, at: Date.now() };
                    setCurrent(id);
                  }}
                  className={cn(
                    "group flex gap-2 rounded-xl px-3 py-[7px] text-sm font-medium outline-none transition-colors duration-300 focus-visible:ring-[1.5px] focus-visible:ring-ring",
                    on
                      ? cn(TINT, "text-black dark:text-white")
                      : "text-(--muted) hover:text-black dark:hover:text-white",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "transition-opacity duration-300 group-hover:opacity-100",
                      !on && "opacity-60",
                    )}
                  >
                    #
                  </span>
                  {title}
                </a>
              </li>
            );
          })}
        </ul>
      </SlidingHighlight>
    </nav>
  );
}
