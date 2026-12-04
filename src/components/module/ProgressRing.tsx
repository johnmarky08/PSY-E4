export function ProgressRing({
  percent,
  size = 44,
  strokeWidth = 4,
  tone = "light",
}: {
  percent: number;
  size?: number;
  strokeWidth?: number;
  tone?: "light" | "dark";
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      aria-label={`${clamped}% complete`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className={
            tone === "dark" ? "text-white/15" : "text-[#ddead1]"
          }
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          className={
            tone === "dark"
              ? "text-[#A9C78B] transition-all duration-700"
              : "text-[#3F7A2E] transition-all duration-700"
          }
        />
      </svg>
      <span
        className={`absolute text-[10px] font-extrabold ${
          tone === "dark" ? "text-white" : "text-[#0F2E12]"
        }`}
      >
        {clamped}%
      </span>
    </div>
  );
}
