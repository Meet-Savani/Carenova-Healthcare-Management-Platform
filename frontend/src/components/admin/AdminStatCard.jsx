import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export function toPercentLabel(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "0%";
  return `${Math.min(100, Math.max(0, Math.round(num)))}%`;
}

const SOFT_COLOR_MAP = {
  "bg-blue-500": "bg-blue-500/12 text-blue-600 dark:text-blue-400",
  "bg-teal-500": "bg-teal-500/12 text-teal-600 dark:text-teal-400",
  "bg-emerald-500": "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
  "bg-amber-500": "bg-amber-500/12 text-amber-600 dark:text-amber-400",
  "bg-violet-500": "bg-violet-500/12 text-violet-600 dark:text-violet-400",
  "bg-rose-500": "bg-rose-500/12 text-rose-600 dark:text-rose-400",
  "bg-indigo-500": "bg-indigo-500/12 text-indigo-600 dark:text-indigo-400",
};

export default function AdminStatCard({
  label,
  value,
  subtitle,
  icon,
  color = "bg-blue-500",
  trend,
  positive = true,
  compactValue = false,
  index = 0,
}) {
  const iconBoxClass = SOFT_COLOR_MAP[color] || `${color} text-white`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06 }}
      className="h-full"
    >
      <Card className="h-full border border-border/70 shadow-xs hover:shadow-md rounded-2xl bg-card transition-all cursor-default overflow-hidden">
        <CardContent className="p-3.5 sm:p-5 flex flex-col items-start sm:flex-row sm:items-center gap-2.5 sm:gap-3.5 min-w-0">
          <div className={cn("w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0", iconBoxClass)}>
            {icon}
          </div>
          <div className="min-w-0 w-full sm:w-auto sm:flex-1">
            <div className="flex items-center justify-between gap-1.5 sm:gap-2">
              <p className="text-[11px] sm:text-xs font-medium text-muted-foreground truncate">
                {label}
              </p>
              {trend && (
                <Badge
                  variant="outline"
                  className={`border-none shrink-0 whitespace-nowrap px-1.5 sm:px-2 py-0.5 ${
                    positive
                      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      : "bg-red-500/10 text-red-600 dark:text-red-400"
                  } font-bold text-[10px]`}
                >
                  {positive ? (
                    <TrendingUp className="w-3 h-3 mr-0.5 sm:mr-1" />
                  ) : (
                    <TrendingDown className="w-3 h-3 mr-0.5 sm:mr-1" />
                  )}
                  {trend}
                </Badge>
              )}
            </div>
            <h3
              className={cn(
                "font-extrabold text-foreground mt-0.5 leading-tight tracking-tight truncate",
                compactValue ? "text-base sm:text-xl" : "text-lg sm:text-2xl"
              )}
            >
              {value}
            </h3>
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
