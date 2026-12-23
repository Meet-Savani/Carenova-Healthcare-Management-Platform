import { useId, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useTheme } from "@/contexts/ThemeContext";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

/**
 * Clean horizontal KPI card matching modern hospital dashboard layout.
 */
export function ModernKpiCard({
  label,
  value,
  subtitle,
  icon,
  iconBoxClassName = "bg-primary/12 text-primary",
  badgeText,
  badgeClassName = "bg-muted text-muted-foreground",
  index = 0,
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06 }}
      className="h-full"
    >
      <Card className="h-full border border-border/70 bg-card rounded-2xl shadow-xs hover:shadow-md transition-all duration-200 overflow-hidden">
        <CardContent className="p-3.5 sm:p-5 flex flex-col items-start sm:flex-row sm:items-center gap-2.5 sm:gap-3.5 min-w-0">
          <div
            className={cn(
              "w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0",
              iconBoxClassName
            )}
          >
            {icon}
          </div>
          <div className="min-w-0 w-full sm:w-auto sm:flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] sm:text-xs font-medium text-muted-foreground truncate">{label}</p>
              {badgeText && (
                <Badge
                  variant="secondary"
                  className={cn(
                    "border-none px-2 py-0.5 text-[10px] font-bold shrink-0 whitespace-nowrap",
                    badgeClassName
                  )}
                >
                  {badgeText}
                </Badge>
              )}
            </div>
            <p className="text-base sm:text-2xl font-extrabold text-foreground tracking-tight leading-tight mt-0.5 truncate">
              {value}
            </p>
            {subtitle && (
              <p className="text-[11px] font-medium text-muted-foreground mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function PillCurveTooltip({ active, payload, label, seriesA, seriesB, valuePrefix = "" }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;
  const headerLabel = row.fullLabel || label;

  return (
    <div className="rounded-xl border border-border bg-card/95 backdrop-blur-md px-3.5 py-2.5 shadow-lg text-xs min-w-[150px]">
      {headerLabel && (
        <p className="font-bold text-foreground mb-1.5 pb-1 border-b border-border/50">
          {headerLabel}
        </p>
      )}
      <div className="space-y-1">
        {seriesA && (
          <div className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground font-medium">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: seriesA.color }} />
              {seriesA.label}
            </span>
            <span className="font-bold text-foreground">
              {valuePrefix}
              {Number(row[seriesA.key] || 0).toLocaleString("en-IN")}
            </span>
          </div>
        )}
        {seriesB && (
          <div className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground font-medium">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: seriesB.color }} />
              {seriesB.label}
            </span>
            <span className="font-bold text-foreground">
              {valuePrefix}
              {Number(row[seriesB.key] || 0).toLocaleString("en-IN")}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Smooth dual-curve trend card (e.g. Appointment/Consultation History).
 */
export function DualTrendChartCard({
  title,
  subtitle,
  data = [],
  xKey = "label",
  seriesA,
  seriesB,
  valuePrefix = "",
  rightControl = null,
  emptyText = "No activity recorded yet.",
  className = "",
}) {
  const { isDarkMode } = useTheme();
  const gradPrefix = useId().replace(/:/g, "");
  const gridColor = isDarkMode ? "rgba(148, 163, 184, 0.14)" : "#e2e8f0";
  const labelColor = isDarkMode ? "#94a3b8" : "#64748b";
  const hasValues = data.some(
    (d) => (seriesA && Number(d[seriesA.key]) > 0) || (seriesB && Number(d[seriesB.key]) > 0)
  );

  return (
    <Card className={cn("border border-border/70 bg-card rounded-2xl shadow-xs overflow-hidden flex flex-col", className)}>
      <CardHeader className="p-5 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <CardTitle className="text-base sm:text-lg font-bold text-foreground">{title}</CardTitle>
          {subtitle && (
            <p className="text-xs text-muted-foreground font-medium mt-0.5">{subtitle}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 sm:gap-4 shrink-0">
          {seriesA && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground/85">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: seriesA.color }} />
              {seriesA.label}
            </span>
          )}
          {seriesB && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground/85">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: seriesB.color }} />
              {seriesB.label}
            </span>
          )}
          {rightControl}
        </div>
      </CardHeader>

      <CardContent className="p-5 pt-2 flex-1 min-h-[250px]">
        {!hasValues && data.length === 0 ? (
          <div className="h-[235px] flex items-center justify-center text-xs font-semibold text-muted-foreground bg-muted/20 rounded-xl border border-dashed border-border">
            {emptyText}
          </div>
        ) : (
          <div className="h-[245px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 12, right: 14, left: -14, bottom: 2 }}>
                <defs>
                  {seriesA && (
                    <linearGradient id={`${gradPrefix}-a`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={seriesA.color} stopOpacity={0.16} />
                      <stop offset="95%" stopColor={seriesA.color} stopOpacity={0} />
                    </linearGradient>
                  )}
                  {seriesB && (
                    <linearGradient id={`${gradPrefix}-b`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={seriesB.color} stopOpacity={0.12} />
                      <stop offset="95%" stopColor={seriesB.color} stopOpacity={0} />
                    </linearGradient>
                  )}
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                <XAxis
                  dataKey={xKey}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: labelColor, fontSize: 11, fontWeight: 600 }}
                  dy={6}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: labelColor, fontSize: 11, fontWeight: 600 }}
                />
                <Tooltip
                  content={
                    <PillCurveTooltip
                      seriesA={seriesA}
                      seriesB={seriesB}
                      valuePrefix={valuePrefix}
                    />
                  }
                />
                {seriesA && (
                  <Area
                    type="monotone"
                    dataKey={seriesA.key}
                    name={seriesA.label}
                    stroke={seriesA.color}
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill={`url(#${gradPrefix}-a)`}
                    dot={{
                      r: 3,
                      fill: seriesA.color,
                      strokeWidth: 1.5,
                      stroke: isDarkMode ? "#0f172a" : "#ffffff",
                    }}
                    activeDot={{ r: 5.5, strokeWidth: 2, stroke: isDarkMode ? "#0f172a" : "#ffffff" }}
                  />
                )}
                {seriesB && (
                  <Area
                    type="monotone"
                    dataKey={seriesB.key}
                    name={seriesB.label}
                    stroke={seriesB.color}
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill={`url(#${gradPrefix}-b)`}
                    dot={{
                      r: 3,
                      fill: seriesB.color,
                      strokeWidth: 1.5,
                      stroke: isDarkMode ? "#0f172a" : "#ffffff",
                    }}
                    activeDot={{ r: 5.5, strokeWidth: 2, stroke: isDarkMode ? "#0f172a" : "#ffffff" }}
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Joint seamless donut card with balanced dot legend below.
 */
export function StatusDonutCard({
  title,
  subtitle,
  centerLabel = "Total",
  centerValue = 0,
  data = [],
  className = "",
}) {
  const { isDarkMode } = useTheme();
  const [activeIndex, setActiveIndex] = useState(null);
  const emptyColor = isDarkMode ? "rgba(148, 163, 184, 0.16)" : "#e2e8f0";
  const totalCount = data.reduce((sum, d) => sum + (Number(d.value) || 0), 0);
  const chartData =
    totalCount > 0
      ? data.filter((d) => Number(d.value) > 0)
      : [{ key: "empty", label: "No Data", value: 1, color: emptyColor }];

  return (
    <Card className={cn("border border-border/70 bg-card rounded-2xl shadow-xs overflow-hidden flex flex-col", className)}>
      <CardHeader className="p-5 pb-2">
        <CardTitle className="text-base sm:text-lg font-bold text-foreground">{title}</CardTitle>
        {subtitle && (
          <p className="text-xs text-muted-foreground font-medium mt-0.5">{subtitle}</p>
        )}
      </CardHeader>

      <CardContent className="p-5 pt-2 flex-1 flex flex-col justify-between">
        <div
          className="relative w-full h-[185px]"
          onMouseLeave={() => setActiveIndex(null)}
        >
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              {centerLabel}
            </span>
            <span className="text-2xl font-extrabold text-foreground leading-tight">
              {centerValue}
            </span>
          </div>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart onMouseLeave={() => setActiveIndex(null)}>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                innerRadius={56}
                outerRadius={78}
                paddingAngle={0}
                stroke="none"
                strokeWidth={0}
                dataKey="value"
                nameKey="label"
                onMouseEnter={(_, idx) => {
                  if (totalCount > 0) setActiveIndex(idx);
                }}
                onMouseLeave={() => setActiveIndex(null)}
              >
                {chartData.map((entry, idx) => {
                  const isDimmed =
                    totalCount > 0 && activeIndex !== null && activeIndex !== idx;
                  return (
                    <Cell
                      key={entry.key || idx}
                      fill={entry.color}
                      fillOpacity={isDimmed ? 0.35 : 1}
                      stroke="none"
                      strokeWidth={0}
                      cornerRadius={0}
                      style={{
                        cursor: totalCount > 0 ? "pointer" : "default",
                        outline: "none",
                        transition: "fill-opacity 150ms ease",
                      }}
                    />
                  );
                })}
              </Pie>
              <Tooltip
                formatter={(val, name) => {
                  if (!totalCount) return ["0", "No cases"];
                  const pct = Math.round(((Number(val) || 0) / totalCount) * 100);
                  return [`${val} (${pct}%)`, name];
                }}
                contentStyle={{
                  borderRadius: "12px",
                  border: "1px solid hsl(var(--border))",
                  backgroundColor: "hsl(var(--card))",
                  color: "hsl(var(--foreground))",
                  fontSize: "12px",
                  fontWeight: 600,
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-2 gap-x-3 gap-y-2 pt-3 border-t border-border/50">
          {data.map((item) => (
            <div key={item.key} className="flex items-center justify-between gap-2 text-xs min-w-0">
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="font-medium text-muted-foreground truncate">{item.label}</span>
              </span>
              <span className="font-bold text-foreground shrink-0">{item.value}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Slim side-by-side rounded pill bar chart (e.g. Visits Per Day).
 */
export function PairedPillBarCard({
  title,
  subtitle,
  data = [],
  xKey = "day",
  barA,
  barB,
  className = "",
}) {
  const { isDarkMode } = useTheme();
  const [hovered, setHovered] = useState(null);
  const gridColor = isDarkMode ? "rgba(148, 163, 184, 0.14)" : "#e2e8f0";
  const labelColor = isDarkMode ? "#94a3b8" : "#64748b";

  return (
    <Card className={cn("border border-border/70 bg-card rounded-2xl shadow-xs overflow-hidden flex flex-col", className)}>
      <CardHeader className="p-5 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <CardTitle className="text-base sm:text-lg font-bold text-foreground">{title}</CardTitle>
          {subtitle && (
            <p className="text-xs text-muted-foreground font-medium mt-0.5">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-4 text-xs shrink-0">
          {barA && (
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground/85">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: barA.color }} />
              {barA.label}
            </span>
          )}
          {barB && (
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground/85">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: barB.color }} />
              {barB.label}
            </span>
          )}
        </div>
      </CardHeader>

      <CardContent className="p-5 pt-2 flex-1 min-h-[245px]">
        <div className="h-[235px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              barSize={10}
              barGap={5}
              barCategoryGap="28%"
              margin={{ top: 10, right: 10, left: -16, bottom: 2 }}
              onMouseLeave={() => setHovered(null)}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
              <XAxis
                dataKey={xKey}
                axisLine={false}
                tickLine={false}
                tick={{ fill: labelColor, fontSize: 11, fontWeight: 600 }}
                dy={6}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fill: labelColor, fontSize: 11, fontWeight: 600 }}
              />
              <Tooltip
                cursor={false}
                content={
                  <PillCurveTooltip
                    seriesA={barA}
                    seriesB={barB}
                  />
                }
              />
              {barA && (
                <Bar
                  dataKey={barA.key}
                  name={barA.label}
                  fill={barA.color}
                  barSize={10}
                  radius={[8, 8, 8, 8]}
                  onMouseEnter={(_, idx) => setHovered({ idx, key: barA.key })}
                  onMouseLeave={() => setHovered(null)}
                >
                  {data.map((_, idx) => (
                    <Cell
                      key={`a-${idx}`}
                      fill={barA.color}
                      fillOpacity={
                        hovered !== null && !(hovered.idx === idx && hovered.key === barA.key) ? 0.35 : 1
                      }
                      style={{ transition: "fill-opacity 150ms ease", outline: "none" }}
                    />
                  ))}
                </Bar>
              )}
              {barB && (
                <Bar
                  dataKey={barB.key}
                  name={barB.label}
                  fill={barB.color}
                  barSize={10}
                  radius={[8, 8, 8, 8]}
                  onMouseEnter={(_, idx) => setHovered({ idx, key: barB.key })}
                  onMouseLeave={() => setHovered(null)}
                >
                  {data.map((_, idx) => (
                    <Cell
                      key={`b-${idx}`}
                      fill={barB.color}
                      fillOpacity={
                        hovered !== null && !(hovered.idx === idx && hovered.key === barB.key) ? 0.35 : 1
                      }
                      style={{ transition: "fill-opacity 150ms ease", outline: "none" }}
                    />
                  ))}
                </Bar>
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

