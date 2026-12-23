import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import api from "@/services/api";
import { Calendar, ArrowRight, BookOpen } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { StaggerContainer, cardVariants } from "./AnimatedSection";
import { formatDate } from "@/utils/dateUtils";
import SmoothImage from "@/components/ui/SmoothImage";

export default function BlogSection() {
  const navigate = useNavigate();
  const { data: blogs } = useQuery({
    queryKey: ["blogs-public"],
    queryFn: async () => {
      try {
        const response = await api.get("/content/blogs");
        return response.data && response.data.length > 0 ? response.data.slice(0, 3) : [];
      } catch (e) {
        console.error("Failed to fetch blogs:", e);
        return [];
      }
    },
  });

  const items = blogs || [];

  const renderLibraryButton = (extraClass = "") => (
    <Button
      onClick={() => navigate("/blogs")}
      variant="outline"
      className={`text-primary border-primary/35 hover:bg-primary/8 hover:text-primary hover:border-primary/50 rounded-xl px-5 font-semibold gap-2 ${extraClass}`}
    >
      View Health Library <ArrowRight className="h-4 w-4" />
    </Button>
  );

  return (
    <section id="blog" className="py-16 md:py-24 bg-background">
      <div className="container mx-auto px-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 md:mb-12 gap-4">
          <div>
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 font-semibold tracking-wider uppercase text-xs mb-3">
              Health Library
            </span>
            <h2 className="text-3xl md:text-4xl font-bold text-foreground tracking-tight mb-3">
              Medical Articles &amp; Patient Guides
            </h2>
            <div className="h-1 w-14 bg-primary rounded-full" />
          </div>
          {renderLibraryButton("hidden md:inline-flex self-auto")}
        </div>

        <StaggerContainer className="grid md:grid-cols-3 gap-6" stagger={0.08}>
          {items.map((b, i) => (
            <motion.article
              key={b.id || b._id || i}
              variants={cardVariants.fadeUp}
              className="rounded-2xl bg-card shadow-xs hover:shadow-md hover:border-primary/30 overflow-hidden border border-border/80 flex flex-col group transition-all duration-200"
            >
              <Link to={`/blog/${b.id || b._id}`} className="block relative h-52 bg-muted overflow-hidden">
                <SmoothImage
                  src={b.image || "https://images.unsplash.com/photo-1505751172107-19598f4bc1e2?auto=format&fit=crop&q=80&w=600&h=400"}
                  alt={b.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <span className="absolute top-3 left-3 px-2.5 py-1 bg-card/95 backdrop-blur-sm rounded-md text-[11px] font-semibold text-primary shadow-xs border border-border inline-flex items-center gap-1">
                  <BookOpen className="h-3 w-3" /> Medical Guide
                </span>
              </Link>

              <div className="p-6 flex flex-col flex-1">
                <div className="flex items-center justify-between gap-2 mb-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Calendar className="h-3.5 w-3.5 text-primary" />
                    {formatDate(b.created_at || b.createdAt)}
                  </span>
                  <span className="font-semibold truncate">By {b.author || "Medical Staff"}</span>
                </div>

                <Link to={`/blog/${b.id || b._id}`}>
                  <h3 className="text-lg font-bold text-foreground mb-2.5 group-hover:text-primary transition-colors line-clamp-2 leading-snug">
                    {b.title}
                  </h3>
                </Link>

                <p className="text-muted-foreground text-sm mb-5 line-clamp-3 leading-relaxed flex-1">
                  {b.content}
                </p>

                <Link
                  to={`/blog/${b.id || b._id}`}
                  className="inline-flex items-center gap-1.5 text-primary font-semibold text-sm hover:gap-2.5 transition-all"
                >
                  Read Article <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </motion.article>
          ))}
        </StaggerContainer>

        <div className="mt-8 flex justify-center md:hidden">
          {renderLibraryButton()}
        </div>
      </div>
    </section>
  );
}
