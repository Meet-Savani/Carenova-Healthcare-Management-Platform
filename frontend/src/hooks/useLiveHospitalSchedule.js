import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import api from "@/services/api";
import { getLiveOpdStatus } from "@/utils/hospitalTiming";

export const OPD_STATUS_META = {
  open: {
    pillClass: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
    dotClass: "bg-emerald-500",
  },
  break: {
    pillClass: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
    dotClass: "bg-amber-500",
  },
  closed: {
    pillClass: "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20",
    dotClass: "bg-slate-400",
  },
  emergency: {
    pillClass: "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20",
    dotClass: "bg-rose-500",
  },
};

const getTodayIso = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

/**
 * Provides live today's hospital schedule and current OPD state,
 * synced via Socket.IO invalidation and refreshed every minute.
 */
export function useLiveHospitalSchedule() {
  const [now, setNow] = useState(() => new Date());
  const todayIso = getTodayIso();

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(id);
  }, []);

  const { data: timing } = useQuery({
    queryKey: ["hospital-timing-effective", todayIso],
    queryFn: async () => {
      try {
        const res = await api.get(`/admin/hospital-timing/effective?date=${todayIso}`);
        return res.data || null;
      } catch {
        return null;
      }
    },
    staleTime: 60000,
  });

  const opdStatus = getLiveOpdStatus(timing, now);
  const styleMeta = OPD_STATUS_META[opdStatus.state] || OPD_STATUS_META.open;

  return { timing, opdStatus, styleMeta };
}

