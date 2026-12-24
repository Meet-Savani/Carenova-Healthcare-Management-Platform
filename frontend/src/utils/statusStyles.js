/**
 * Shared semantic status styles and non-breaking pill classes across
 * Admin, Doctor, and Patient panels so every status has the same
 * color, border, padding, and never wraps onto multiple lines.
 */

const STATUS_PILL_BASE =
  "inline-flex items-center justify-center whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider border";

const APPOINTMENT_STATUS_CONFIG = {
  approved: {
    color: "bg-blue-500/15 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300 border-blue-500/30",
    label: "Approved",
  },
  completed: {
    color: "bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 border-emerald-500/30",
    label: "Completed",
  },
  pending: {
    color: "bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 border-amber-500/30",
    label: "Pending",
  },
  pending_reschedule: {
    color: "bg-violet-500/15 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300 border-violet-500/30",
    label: "Pending Reschedule",
  },
  rejected: {
    color: "bg-red-500/15 text-red-700 dark:bg-red-500/20 dark:text-red-300 border-red-500/30",
    label: "Rejected",
  },
  cancelled: {
    color: "bg-slate-500/15 text-slate-700 dark:bg-slate-500/25 dark:text-slate-300 border-slate-500/30",
    label: "Cancelled",
  },
};

export function getAppointmentStatusMeta(status) {
  const key = typeof status === "string" ? status.toLowerCase() : "pending";
  const cfg = APPOINTMENT_STATUS_CONFIG[key] || {
    color: "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20",
    label: status || "Unknown",
  };

  return {
    className: `${STATUS_PILL_BASE} ${cfg.color}`,
    label: cfg.label,
  };
}

export function getLeaveStatusMeta(status) {
  const key = typeof status === "string" ? status.toLowerCase() : "approved";
  const cfg =
    key === "pending"
      ? {
          color: "bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 border-amber-500/30",
          label: "Pending Approval",
        }
      : key === "rejected"
        ? {
            color: "bg-red-500/15 text-red-700 dark:bg-red-500/20 dark:text-red-300 border-red-500/30",
            label: "Rejected",
          }
        : {
            color: "bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 border-emerald-500/30",
            label: "Approved",
          };

  return {
    className: `${STATUS_PILL_BASE} ${cfg.color}`,
    label: cfg.label,
  };
}

export function getPaymentStatusMeta({ isPaid, status, payNowLabel = "Not Paid" }) {
  if (isPaid) {
    return {
      className: `${STATUS_PILL_BASE} bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 border-emerald-500/30`,
      label: "Paid",
    };
  }

  if (status === "rejected" || status === "cancelled") {
    return {
      className: `${STATUS_PILL_BASE} bg-slate-500/15 text-slate-700 dark:bg-slate-500/25 dark:text-slate-300 border-slate-500/30`,
      label: "N/A",
    };
  }

  return {
    className: `${STATUS_PILL_BASE} bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 border-amber-500/30`,
    label: payNowLabel,
  };
}

const BLOG_STATUS_CONFIG = {
  draft: {
    color: "bg-slate-500/15 text-slate-700 dark:bg-slate-500/25 dark:text-slate-300 border-slate-500/30",
    dot: "bg-slate-500",
    label: "Draft",
  },
  pending: {
    color: "bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 border-amber-500/30",
    dot: "bg-amber-500",
    label: "Pending Review",
  },
  approved: {
    color: "bg-blue-500/15 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300 border-blue-500/30",
    dot: "bg-blue-500",
    label: "Approved",
  },
  published: {
    color: "bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 border-emerald-500/30",
    dot: "bg-emerald-500",
    label: "Published",
  },
  rejected: {
    color: "bg-red-500/15 text-red-700 dark:bg-red-500/20 dark:text-red-300 border-red-500/30",
    dot: "bg-red-500",
    label: "Rejected",
  },
};

export function getBlogStatusMeta(status) {
  const key = typeof status === "string" ? status.toLowerCase() : "published";
  const cfg = BLOG_STATUS_CONFIG[key] || BLOG_STATUS_CONFIG.published;
  return {
    className: `${STATUS_PILL_BASE} gap-1.5 ${cfg.color}`,
    dotClassName: `w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dot}`,
    label: cfg.label,
  };
}
