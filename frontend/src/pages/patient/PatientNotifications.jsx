import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useNotifications } from "@/contexts/NotificationContext";
import { Button } from "@/components/ui/button";
import { 
  Bell, CheckCheck, Trash2, 
  Calendar, CreditCard, Pill, 
  MessageSquare, AlertCircle, Clock
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { formatDate } from "@/utils/dateUtils";
import { ScrollArea } from "@/components/ui/scroll-area";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import DataPagination from "@/components/ui/DataPagination";
import { usePagination } from "@/hooks/usePagination";

export default function PatientNotifications() {
  const { notifications, unreadCount, markRead, markAllRead, deleteNotif } = useNotifications();
  const [deleteTarget, setDeleteTarget] = useState(null);
  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedNotifications,
  } = usePagination(notifications || [], 10);

  // Auto-mark all read on mount
  useEffect(() => {
    if (unreadCount > 0) {
      markAllRead();
    }
  }, []);

  const getIcon = (type) => {
    switch (type) {
      case 'appointment_approved': return <Calendar className="w-5 h-5 text-emerald-500" />;
      case 'appointment_rejected':
      case 'appointment_cancelled': return <Calendar className="w-5 h-5 text-destructive" />;
      case 'prescription_generated': return <Pill className="w-5 h-5 text-primary" />;
      default: return <Bell className="w-5 h-5 text-muted-foreground" />;
    }
  };

  return (
    <div className="min-h-screen bg-muted/30 transition-colors duration-300">
      <DashboardLayout role="patient">
        <div className="max-w-4xl mx-auto space-y-6">
          <header className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <motion.h1 
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight"
              >
                Notifications Center
              </motion.h1>
              <p className="text-sm text-muted-foreground font-medium mt-1">Stay updated with your clinical alerts and schedule changes.</p>
            </div>
          </header>

          <Card className="shadow-sm rounded-2xl overflow-hidden bg-card border border-border">
            <ScrollArea className="h-[65vh] p-5">
              <div className="space-y-3">
                <AnimatePresence>
                  {paginatedNotifications.map((notif, idx) => (
                    <motion.div
                      key={notif._id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ delay: idx * 0.05 }}
                      className={`group relative p-4 rounded-2xl border transition-all duration-300 flex items-start gap-4 ${
                        notif.read 
                          ? "bg-muted/20 border-transparent opacity-80" 
                          : "bg-primary/5 border-primary/20 shadow-sm hover:border-primary/30"
                      }`}
                    >
                      {!notif.read && (
                        <div className="absolute top-4 right-4 w-2.5 h-2.5 bg-primary rounded-full animate-pulse shadow-sm shadow-primary/30" />
                      )}

                      <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                        notif.read ? "bg-muted" : "bg-primary/5 shadow-inner"
                      }`}>
                        {getIcon(notif.type)}
                      </div>

                      <div className="flex-1 space-y-1.5">
                         <div className="flex items-center justify-between gap-2">
                            <h3 className={`font-bold tracking-tight ${notif.read ? "text-foreground/60 text-sm" : "text-foreground text-base"}`}>
                              {notif.title}
                            </h3>
                            <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1 whitespace-nowrap">
                              <Clock className="w-3 h-3" /> {formatDate(notif.createdAt)} · {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                         </div>
                         <p className={`text-sm font-medium leading-relaxed ${notif.read ? "text-foreground/50" : "text-foreground/80"}`}>
                           {notif.message}
                         </p>
                         
                         <div className="flex items-center gap-4 pt-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            {!notif.read && (
                              <Button 
                                variant="link" 
                                size="sm" 
                                className="p-0 h-auto text-xs font-bold uppercase text-primary tracking-wider"
                                onClick={() => markRead(notif._id)}
                              >
                                Mark as read
                              </Button>
                            )}
                              <Button 
                                variant="link" 
                                size="sm" 
                                className="p-0 h-auto text-xs font-bold uppercase text-destructive tracking-wider"
                                onClick={() => setDeleteTarget(notif)}
                              >
                                Delete
                              </Button>
                         </div>
                      </div>
                    </motion.div>
                  ))}

                  {notifications.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-14 text-muted-foreground">
                      <Bell className="w-12 h-12 mb-3 opacity-40" />
                      <p className="font-semibold text-sm">No notifications yet</p>
                    </div>
                  )}
                </AnimatePresence>
              </div>
            </ScrollArea>
            <DataPagination
              page={page}
              totalPages={totalPages}
              totalItems={totalItems}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              pageSizeOptions={[10, 25, 50, 100]}
              itemLabel="notifications"
            />
          </Card>
        </div>
      </DashboardLayout>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title="Delete Alert"
        description="Are you sure you want to dismiss this alert permanently?"
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleteTarget) {
            deleteNotif(deleteTarget._id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
