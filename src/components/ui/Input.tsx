import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
  hasWarning?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  function Input({ className, hasError = false, hasWarning = false, ...props }, ref) {
    return (
      <input
        ref={ref}
        // password managers / Edge inject attributes (e.g. fdprocessedid) before hydration
        suppressHydrationWarning
        className={cn(
          // Mobile-first: h-12 (48px) + text-base (16px) prevents iOS Safari zoom on input focus; scales to md:h-11 md:text-sm on desktop
          "h-12 w-full rounded-xl border bg-[#FAFDF8] px-4 text-base text-[#0F2E12] placeholder:text-[#606F49] outline-none transition-all duration-150 disabled:cursor-not-allowed disabled:bg-[#EFF4EB] disabled:opacity-55 md:h-11 md:text-sm",
          hasError
            ? "border-red-500 bg-red-50/40 focus:border-red-600 focus:bg-white focus:ring-2 focus:ring-red-200"
            : hasWarning
              ? "border-amber-500 bg-amber-50/35 focus:border-amber-600 focus:bg-white focus:ring-2 focus:ring-amber-200"
              : "border-[#c7ddb5] hover:border-[#97A97C] focus:border-[#3F7A2E] focus:bg-white focus:ring-2 focus:ring-[#A9C78B]/50",
          className,
        )}
        {...props}
      />
    );
  },
);
