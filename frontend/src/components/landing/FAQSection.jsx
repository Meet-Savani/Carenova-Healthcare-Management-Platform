import { useQuery } from "@tanstack/react-query";
import api from "@/services/api";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { HelpCircle, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";

export default function FAQSection() {
  const { data: faq } = useQuery({
    queryKey: ["faq"],
    queryFn: async () => {
      try {
        const response = await api.get("/content/faq");
        return response.data && response.data.length > 0 ? response.data : [];
      } catch (e) {
        console.error("Failed to fetch FAQ:", e);
        return [];
      }
    },
  });

  const items = faq || [];

  const scrollToContact = () => {
    const el = document.getElementById("contact");
    if (el) {
      const y = el.getBoundingClientRect().top + window.pageYOffset - 80;
      window.scrollTo({ top: y, behavior: "smooth" });
    }
  };

  return (
    <section id="faq" className="py-16 md:py-24 bg-muted/40 border-t border-border">
      <div className="container mx-auto px-4 max-w-5xl">
        <div className="grid md:grid-cols-12 gap-10 items-start">
          <div className="md:col-span-4">
            <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-primary/10 text-primary mb-4">
              <HelpCircle className="h-5 w-5" />
            </div>
            <h2 className="text-3xl font-bold text-foreground tracking-tight mb-3">
              Frequently Asked Questions
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed mb-5">
              Quick answers on outpatient appointments, diagnostic reports, emergency admission, and billing.
            </p>
            <button
              type="button"
              onClick={scrollToContact}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              Contact Patient Helpdesk <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="md:col-span-8 w-full">
            <Accordion type="single" collapsible className="space-y-3">
              {items.map((f, i) => (
                <motion.div
                  key={f.id || f._id || i}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: Math.min(i * 0.05, 0.2), duration: 0.35 }}
                >
                  <AccordionItem
                    value={String(f.id || f._id || i)}
                    className="bg-card rounded-xl border border-border px-5 data-[state=open]:border-primary/40 data-[state=open]:shadow-sm transition-all"
                  >
                    <AccordionTrigger className="text-base font-bold text-foreground hover:no-underline py-4 text-left">
                      {f.question}
                    </AccordionTrigger>
                    <AccordionContent className="text-muted-foreground leading-relaxed pb-4 text-sm text-left">
                      {f.answer}
                    </AccordionContent>
                  </AccordionItem>
                </motion.div>
              ))}
            </Accordion>
          </div>
        </div>
      </div>
    </section>
  );
}
