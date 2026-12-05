import * as React from "react";
import { cn } from "@/lib/utils";

type BadgeTone = "moss" | "leaf" | "sage" | "outline" | "dark";

const toneClasses: Record<BadgeTone, string> = {
  moss: "bg-[#245A1F] text-white border border-transparent",
  leaf: "bg-[#EEF3E9] text-[#245A1F] border border-[#c7ddb5]",
  sage: "bg-[#F4F7F1] text-[#4b6043] border border-[#ddead1]",
  outline: "bg-transparent text-[#4b6043] border border-[#b3cf99]",
  dark: "bg-[#163B19] text-[#DCEBCA] border border-white/10",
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
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-tight sm:px-3 sm:py-1 sm:text-xs",
        toneClasses[tone],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
