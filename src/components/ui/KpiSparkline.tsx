"use client";

interface KpiSparklineProps {
  values: number[];
  color: "blue" | "emerald" | "amber" | "sky";
  label: string;
}

const COLOR_CLASS: Record<KpiSparklineProps["color"], string> = {
  blue: "bg-blue-500 dark:bg-blue-400",
  emerald: "bg-emerald-500 dark:bg-emerald-400",
  amber: "bg-amber-500 dark:bg-amber-400",
  sky: "bg-sky-500 dark:bg-sky-400",
};

export function KpiSparkline({ values, color, label }: KpiSparklineProps) {
  const safeValues = values.length > 0 ? values : [0, 0, 0, 0, 0, 0, 0];
  const maxVal = Math.max(...safeValues, 1);
  const peakIndex = safeValues.indexOf(Math.max(...safeValues));

  return (
    <div
      className="flex h-16 items-end gap-1.5 border-b border-[var(--line-subtle)] pb-1"
      role="img"
      aria-label={label}
    >
      {safeValues.map((value, index) => {
        const pct = value === 0 ? 12 : Math.max(16, Math.round((value / maxVal) * 100));
        const isPeak = index === peakIndex && value > 0;
        return (
          <span
            key={index}
            className={`w-1.5 rounded-t-full ${COLOR_CLASS[color]} ${
              isPeak ? "opacity-100" : "opacity-30"
            }`}
            style={{ height: `${pct}%` }}
          />
        );
      })}
    </div>
  );
}
