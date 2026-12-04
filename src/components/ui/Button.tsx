import * as React from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "subtle";
type Size = "sm" | "md" | "lg";

const variantClasses: Record<Variant, string> = {
  primary:
    "bg-[#245A1F] text-white border border-[#245A1F] hover:bg-[#3F7A2E] hover:border-[#3F7A2E] shadow-xs",
  secondary:
    "bg-[#0F2E12] text-white border border-[#0F2E12] hover:bg-[#245A1F]",
  outline:
    "bg-white text-[#245A1F] border-2 border-[#3F7A2E] hover:bg-[#245A1F] hover:text-white",
  subtle:
    "bg-[#ddead1] text-[#0F2E12] border border-[#c7ddb5] hover:bg-[#c7ddb5]",
  ghost:
    "bg-transparent text-[#0F2E12] hover:bg-[#ddead1]/70",
};

/* Mobile-first sizing: 48px touch heights by default, compacting cleanly on md+ pointer screens */
const sizeClasses: Record<Size, string> = {
  sm: "min-h-10 px-3.5 py-2 text-xs rounded-full",
  md: "min-h-12 px-5 py-2.5 text-sm rounded-full md:min-h-11",
  lg: "min-h-12 px-6 py-3 text-base rounded-full md:text-sm",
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
      className={cn(
        "inline-flex select-none items-center justify-center gap-2 font-semibold transition-all duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3F7A2E] focus-visible:ring-offset-2 cursor-pointer disabled:opacity-55 disabled:pointer-events-none",
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    />
  );
}
