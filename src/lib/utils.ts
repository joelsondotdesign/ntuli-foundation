// The shadcn `cn` helper, taught this project's Tailwind prefix.
//
// Every admin utility is written `tw:flex`, `tw:px-3` (see admin.css for
// why). tailwind-merge has to know the prefix or it can't tell that
// `tw:px-3` and `tw:px-4` conflict, and would keep both.
import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const twMerge = extendTailwindMerge({ prefix: "tw" });

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
