import * as React from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "subtle";
type Size = "sm" | "md" | "lg";

const variantClasses: Record<Variant, string> = {
  primary:
    "bg-[#245A1F] text-white border border-[#245A1F] shadow-2xs enabled:hover:bg-[#3F7A2E] enabled:hover:border-[#3F7A2E]",
  secondary:
    "bg-[#0F2E12] text-white border border-[#0F2E12] shadow-2xs enabled:hover:bg-[#245A1F] enabled:hover:border-[#245A1F]",
  outline:
    "bg-white text-[#245A1F] border border-[#b3cf99] enabled:hover:border-[#3F7A2E] enabled:hover:bg-[#F4F7F1]",
  subtle:
    "bg-[#EEF3E9] text-[#0F2E12] border border-[#ddead1] enabled:hover:bg-[#ddead1]",
  ghost:
    "bg-transparent text-[#245A1F] border border-transparent enabled:hover:bg-[#EEF3E9]",
};

/* Mobile-first 4-point grid sizing + ~2:1 horizontal-to-vertical button padding ratio */
const sizeClasses: Record<Size, string> = {
  sm: "min-h-9 px-4 py-2 text-xs rounded-xl",
  md: "min-h-12 px-5 py-2.5 text-sm rounded-xl md:min-h-11",
  lg: "min-h-12 px-6 py-3 text-sm rounded-xl",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export function Button({
  className,
  variant = "primary",
  size = "md",
  ...props
}: ButtonProps) {
  return (
    <button
      // browser extensions inject attributes (e.g. fdprocessedid) before hydration
      suppressHydrationWarning
      className={cn(
        "inline-flex select-none items-center justify-center gap-2 font-semibold transition-all duration-200 enabled:active:scale-[0.98] enabled:cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F7A2E] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45 disabled:saturate-50",
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    />
  );
}
