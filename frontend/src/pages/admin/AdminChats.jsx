import { useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useQuery } from "@tanstack/react-query";
import api from "@/services/api";
import { 
  MessageSquare, User, Search, Filter, 
  ChevronRight, Calendar, ArrowLeft, MoreVertical, Clock 
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import ClearableSearch from "@/components/ui/ClearableSearch";
import { formatDate } from "@/utils/dateUtils";

export default function AdminChats() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [filterRole, setFilterRole] = useState("all");

  const { data: chats, isLoading } = useQuery({
    queryKey: ["admin-all-chats"],
    queryFn: async () => {
      const response = await api.get("/chat/admin/all");
      return response.data || [];
    },
  });

  const filteredChats = chats?.filter(chat => {
    const doctorName = chat.appointmentId?.doctorId?.userId?.fullName?.toLowerCase() || "";
    const patientName = chat.appointmentId?.patientId?.fullName?.toLowerCase() || "";
    const matchesSearch = doctorName.includes(search.toLowerCase()) || patientName.includes(search.toLowerCase());
    return matchesSearch;
  });

  return (
    <DashboardLayout role="admin">
      <div className="space-y-6 pb-6">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">Communication Surveillance</h1>
            <p className="text-sm text-slate-500 dark:text-muted-foreground font-medium mt-1">Monitor all doctor-patient interactions for quality assurance.</p>
          </div>
          
          <div className="flex items-center gap-2 bg-card p-1.5 rounded-xl border border-border shadow-sm">
            <ClearableSearch
              value={search}
              onChange={setSearch}
              placeholder="Search by name..."
              leftIcon={Search}
              className="w-56"
              inputClassName="h-9 border-none bg-transparent focus-visible:ring-0 text-sm font-medium"
            />
            <div className="w-px h-5 bg-border" />
            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-muted-foreground">
               <Filter className="w-4 h-4" />
            </Button>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {isLoading ? (
            Array(6).fill(0).map((_, i) => (
              <div key={i} className="h-52 bg-muted animate-pulse rounded-2xl" />
            ))
          ) : filteredChats?.length === 0 ? (
             <div className="col-span-full py-14 text-center bg-muted/20 rounded-2xl border-2 border-dashed border-border">
                <MessageSquare className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
                <p className="font-semibold text-muted-foreground uppercase tracking-wider text-xs">No active conversations found</p>
             </div>
          ) : (
            filteredChats.map((chat, i) => (
              <motion.div
                key={chat._id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="bg-card rounded-2xl border border-border p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 group cursor-pointer"
                onClick={() => navigate(`/chats/${chat.appointmentId._id}`)}
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="flex -space-x-3">
                     <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center font-bold text-base border-2 border-card shadow-sm">
                       {chat.appointmentId?.doctorId?.userId?.fullName?.charAt(0)}
                     </div>
                     <div className="w-10 h-10 rounded-xl bg-foreground text-background flex items-center justify-center font-bold text-base border-2 border-card shadow-sm">
                       {chat.appointmentId?.patientId?.fullName?.charAt(0)}
                     </div>
                  </div>
                  <div className="bg-primary/10 text-primary text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider inline-flex items-center whitespace-nowrap shrink-0">
                    Active Session
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 opacity-80">Surveillance Targets</p>
                    <p className="font-bold text-foreground text-base tracking-tight truncate">
                      Dr. {chat.appointmentId?.doctorId?.userId?.fullName} <span className="text-muted-foreground font-light mx-1">&</span> {chat.appointmentId?.patientId?.fullName}
                    </p>
                  </div>

                  <div className="flex items-center justify-between text-xs font-medium text-muted-foreground pt-3 border-t border-border">
                    <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5 text-primary/40" /> {formatDate(chat.updatedAt)}</span>
                    <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-primary/40" /> {format(new Date(chat.updatedAt), 'hh:mm a')}</span>
                  </div>
                </div>

                <Button className="w-full mt-4 h-9 rounded-xl bg-muted/50 text-foreground hover:bg-foreground hover:text-background border border-border shadow-none font-semibold text-xs uppercase tracking-wider transition-all">
                  Intervene / View Logs
                </Button>
              </motion.div>
            ))
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
