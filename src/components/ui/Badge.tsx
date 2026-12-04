import * as React from "react";
import { cn } from "@/lib/utils";

type BadgeTone = "moss" | "leaf" | "sage" | "outline" | "dark";

const toneClasses: Record<BadgeTone, string> = {
  moss: "bg-[#245A1F] text-white",
  leaf: "bg-[#ddead1] text-[#245A1F] border border-[#b3cf99]",
  sage: "bg-[#DCEBCA]/85 text-[#4b6043] border border-[#C2D5AA]",
  outline: "bg-transparent text-[#4b6043] border border-[#97A97C]",
  dark: "bg-[#0F2E12] text-[#CFE1B9] border border-[#245A1F]",
};

export function Badge({
  className,
  tone = "leaf",
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide sm:px-3 sm:py-1 sm:text-xs",
        toneClasses[tone],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
