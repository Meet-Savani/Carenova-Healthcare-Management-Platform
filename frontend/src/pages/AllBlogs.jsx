import { useQuery } from "@tanstack/react-query";
import api from "@/services/api";
import { Calendar, ArrowRight, BookOpen, Heart, MessageSquare } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { motion } from "framer-motion";
import BackButton from "@/components/ui/BackButton";
import BlogFilterBar, { sortBlogs } from "@/components/blogs/BlogFilterBar";
import DataPagination from "@/components/ui/DataPagination";
import { usePagination } from "@/hooks/usePagination";
import { formatDate } from "@/utils/dateUtils";
import SmoothImage from "@/components/ui/SmoothImage";

export default function AllBlogs() {
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("newest");

  const { data: blogs, isLoading } = useQuery({
    queryKey: ["all-blogs-public"],
    queryFn: async () => {
      const response = await api.get("/content/blogs");
      return response.data || [];
    },
  });

  const filteredBlogs = sortBlogs(
    (blogs || []).filter((b) => {
      const q = search.toLowerCase();
      return (
        !q ||
        b.title.toLowerCase().includes(q) ||
        b.content.toLowerCase().includes(q) ||
        (b.author || "").toLowerCase().includes(q)
      );
    }),
    sortBy
  );

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedBlogs,
  } = usePagination(filteredBlogs, 10);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />

      <div className="bg-muted/40 border-b border-border py-12 md:py-16">
        <div className="container mx-auto px-4">
          <BackButton label="Back to Home" className="mb-6" />
          <div className="max-w-2xl mb-7">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 font-semibold tracking-wider uppercase text-xs mb-3">
              Carenova Health Library
            </span>
            <h1 className="text-3xl md:text-4xl font-bold text-foreground tracking-tight mb-3">
              Patient Guides &amp; Clinical Insights
            </h1>
            <p className="text-muted-foreground text-base leading-relaxed">
              Evidence-based wellness articles, preventive care guidance, and treatment updates authored by our medical team.
            </p>
          </div>

          <div className="max-w-3xl">
            <BlogFilterBar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder="Search health articles by topic, keyword, or author..."
              sortBy={sortBy}
              onSortChange={setSortBy}
            />
          </div>
        </div>
      </div>

      <main className="container mx-auto px-4 py-12 flex-1">
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-96 bg-muted rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {paginatedBlogs.map((b, i) => (
              <motion.article
                key={b._id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.05, 0.25) }}
                className="group flex flex-col h-full bg-card rounded-2xl border border-border/80 shadow-xs hover:shadow-md hover:border-primary/30 overflow-hidden transition-all duration-200"
              >
                <Link to={`/blog/${b._id}`} className="block h-52 bg-muted overflow-hidden border-b border-border/60">
                  <SmoothImage
                    src={b.image || "https://images.unsplash.com/photo-1576091160550-217359f42f8c?w=800"}
                    alt={b.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </Link>

                <div className="p-6 flex flex-col flex-1">
                  <div className="flex items-center justify-between gap-2 mb-3 text-xs">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="w-5 h-5 rounded-full bg-primary/10 text-primary font-bold text-[10px] flex items-center justify-center shrink-0">
                        {(b.author || "M").charAt(0).toUpperCase()}
                      </span>
                      <span className="font-semibold text-foreground truncate">
                        {b.author || "Medical Staff"}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 font-medium text-muted-foreground shrink-0">
                      <Calendar className="w-3.5 h-3.5" />
                      {formatDate(b.publishedAt || b.createdAt)}
                    </span>
                  </div>

                  <Link to={`/blog/${b._id}`}>
                    <h3 className="text-lg font-bold text-foreground leading-snug mb-2.5 group-hover:text-primary transition-colors line-clamp-2 min-h-[3rem]">
                      {b.title}
                    </h3>
                  </Link>

                  <p className="text-muted-foreground text-sm line-clamp-3 mb-5 leading-relaxed flex-1">
                    {b.content}
                  </p>

                  <div className="pt-3 border-t border-border/60 flex items-center justify-between gap-2 mt-auto">
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Heart className="w-3.5 h-3.5 text-rose-500" /> {b.likesCount || 0}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageSquare className="w-3.5 h-3.5" /> {b.commentsEnabled === false ? "Off" : b.commentsCount || 0}
                      </span>
                    </div>

                    <Link
                      to={`/blog/${b._id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:gap-2 transition-all"
                    >
                      Read Full Article <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        )}

        {!isLoading && filteredBlogs?.length > 0 && (
          <DataPagination
            page={page}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[10, 25, 50, 100]}
            itemLabel="articles"
            className="mt-8 rounded-2xl border border-border bg-card"
          />
        )}

        {!isLoading && filteredBlogs?.length === 0 && (
          <div className="text-center py-24 bg-card rounded-2xl border border-border">
            <BookOpen className="w-12 h-12 mx-auto mb-3 text-muted-foreground/40" />
            <p className="text-base font-bold text-foreground">No Articles Found</p>
            <p className="text-sm text-muted-foreground mt-1">Try searching with a different health topic.</p>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
