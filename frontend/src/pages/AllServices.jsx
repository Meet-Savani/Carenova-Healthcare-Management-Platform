import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Search } from "lucide-react";
import api from "@/services/api";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import BackButton from "@/components/ui/BackButton";
import ClearableSearch from "@/components/ui/ClearableSearch";
import DataPagination from "@/components/ui/DataPagination";
import { usePagination } from "@/hooks/usePagination";
import { getServiceIcon } from "@/components/landing/ServicesSection";

export default function AllServices() {
  const [search, setSearch] = useState("");

  const { data: services, isLoading } = useQuery({
    queryKey: ["services"],
    queryFn: async () => {
      const response = await api.get("/content/services");
      return response.data || [];
    },
  });

  const filteredServices = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = services || [];
    if (!q) return list;
    return list.filter(
      (s) =>
        s.title?.toLowerCase().includes(q) ||
        s.description?.toLowerCase().includes(q)
    );
  }, [services, search]);

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedServices,
  } = usePagination(filteredServices, 9);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />

      <div className="bg-muted/40 border-b border-border py-12 md:py-16">
        <div className="container mx-auto px-4">
          <BackButton label="Back to Home" className="mb-6" />
          <div className="max-w-2xl">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 font-semibold tracking-wider uppercase text-xs mb-3">
              Centers of Excellence
            </span>
            <h1 className="text-3xl md:text-4xl font-bold text-foreground tracking-tight mb-3">
              Clinical Departments &amp; Specialties
            </h1>
            <p className="text-muted-foreground text-base leading-relaxed">
              Explore all Carenova Hospital departments and medical specialties delivered by board-certified clinicians.
            </p>
          </div>

          <div className="mt-7 max-w-xl bg-card p-1.5 rounded-xl shadow-sm border border-border focus-within:border-primary/40 transition-colors">
            <ClearableSearch
              value={search}
              onChange={setSearch}
              placeholder="Search department or specialty (e.g. Cardiology)..."
              leftIcon={Search}
              className="w-full"
              inputClassName="h-11 bg-transparent border-none focus:bg-transparent shadow-none text-sm font-medium text-foreground"
            />
          </div>
        </div>
      </div>

      <main className="container mx-auto px-4 py-12 flex-1">
        {isLoading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-56 bg-muted rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : paginatedServices.length === 0 ? (
          <div className="py-16 text-center bg-muted/20 rounded-2xl border-2 border-dashed border-border">
            <p className="font-semibold text-muted-foreground">No matching departments found.</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {paginatedServices.map((s, i) => (
              <motion.div
                key={s.id || s._id || i}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.04, 0.25) }}
                className="p-6 md:p-7 rounded-2xl bg-card border border-border shadow-sm hover:shadow-md hover:border-primary/30 transition-all duration-200 flex flex-col group"
              >
                <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-5 group-hover:bg-primary group-hover:text-white transition-colors duration-200">
                  {getServiceIcon(s.icon)}
                </div>
                <h3 className="text-lg font-bold text-foreground mb-2 group-hover:text-primary transition-colors">
                  {s.title}
                </h3>
                <p className="text-muted-foreground mb-5 leading-relaxed text-sm flex-1">
                  {s.description}
                </p>
                <Link
                  to={`/services/${s.id || s._id || i}`}
                  className="inline-flex items-center gap-1.5 text-primary font-semibold text-sm hover:gap-2.5 transition-all"
                >
                  Explore Department <ArrowRight className="h-4 w-4" />
                </Link>
              </motion.div>
            ))}
          </div>
        )}

        {!isLoading && filteredServices.length > 0 && (
          <div className="mt-10">
            <DataPagination
              page={page}
              totalPages={totalPages}
              totalItems={totalItems}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              pageSizeOptions={[9, 18, 27, 45]}
              itemLabel="departments"
              className="rounded-2xl border border-border bg-card"
            />
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
