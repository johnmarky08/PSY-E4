import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  function Input({ className, hasError = false, ...props }, ref) {
    return (
      <input
        ref={ref}
        className={cn(
          // Mobile-first: h-12 (48px) + text-base (16px) prevents iOS Safari zoom on input focus; scales to md:h-11 md:text-sm on desktop
          "h-12 w-full rounded-2xl border bg-[#FAFDF8] px-4 text-base text-[#0F2E12] placeholder:text-[#728359] shadow-2xs outline-none transition-all duration-150 md:h-11 md:text-sm",
          hasError
            ? "border-red-500 bg-red-50/30 focus:border-red-600 focus:bg-white focus:ring-2 focus:ring-red-200"
            : "border-[#B5C99A] focus:border-[#3F7A2E] focus:bg-white focus:ring-2 focus:ring-[#A9C78B]/60",
          className,
        )}
        {...props}
      />
    );
  },
);
