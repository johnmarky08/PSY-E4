import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-[#c7ddb5] bg-white p-4 text-[#0F2E12] shadow-card sm:p-5",
        className,
      )}
      {...props}
    />
  );
}
