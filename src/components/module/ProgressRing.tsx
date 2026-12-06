import React from "react";

export function ProgressRing({
  percent,
  size = 44,
  strokeWidth = 4,
  tone = "light",
  ariaLabel,
}: {
  percent: number;
  size?: number;
  strokeWidth?: number;
  tone?: "light" | "dark";
  ariaLabel?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const activeColor = tone === "dark" ? "#A9C78B" : "#3F7A2E";
  const trackColor =
    tone === "dark" ? "rgba(255, 255, 255, 0.15)" : "#ddead1";
  const ringMask = `radial-gradient(farthest-side, transparent calc(100% - ${strokeWidth}px), #000 calc(100% - ${strokeWidth}px + 0.5px))`;

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      aria-label={ariaLabel ?? `${clamped}% complete`}
    >
      <span
        aria-hidden="true"
        data-pq-theme-progress-ring=""
        data-pq-theme-progress-ring-tone={tone}
        className="absolute inset-0 rounded-full transition-all duration-500"
        style={{
          "--pq-progress-angle": `${clamped * 3.6}deg`,
          background: `conic-gradient(${activeColor} ${clamped}%, ${trackColor} ${clamped}% 100%)`,
          WebkitMaskImage: ringMask,
          maskImage: ringMask,
        } as React.CSSProperties}
      />
      <span
        className={`relative text-[10px] font-bold ${
          tone === "dark" ? "text-white" : "text-[#0F2E12]"
        }`}
      >
        {clamped}%
      </span>
    </div>
  );
}
