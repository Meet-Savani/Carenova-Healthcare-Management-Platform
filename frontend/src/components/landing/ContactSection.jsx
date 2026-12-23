import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { PhoneCall, Mail, MapPin, Send, ExternalLink, Navigation, Loader2, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import api from "@/services/api";
import { AnimatedSectionHeader } from "./AnimatedSection";

export default function ContactSection() {
  const [sending, setSending] = useState(false);
  const [formData, setFormData] = useState({ name: "", email: "", subject: "", message: "" });
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState(false);
  const [mapRetryKey, setMapRetryKey] = useState(0);

  useEffect(() => {
    if (mapLoaded || mapError) return;
    const timer = setTimeout(() => {
      setMapError(true);
    }, 10000);
    return () => clearTimeout(timer);
  }, [mapLoaded, mapError, mapRetryKey]);

  const handleRetryMap = () => {
    setMapError(false);
    setMapLoaded(false);
    setMapRetryKey((k) => k + 1);
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      await api.post("/contact", formData);
      toast.success("Message submitted! Our patient relations team will get back to you soon.");
      setFormData({ name: "", email: "", subject: "", message: "" });
    } catch (error) {
      console.error("Error sending message:", error);
      const errMsg =
        error?.response?.data?.message || "Could not submit your message. Please try again later.";
      toast.error(errMsg);
    } finally {
      setSending(false);
    }
  };

  return (
    <section id="contact" className="py-16 md:py-24 bg-background border-t border-border">
      <div className="container mx-auto px-4 max-w-6xl">
        <AnimatedSectionHeader
          badge="Campus &amp; Helpdesk"
          title="Contact Carenova Hospital"
          description="Reach our patient relations desk for consultation inquiries, second opinions, or campus directions."
        />

        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Left column - Campus info & map */}
          <div className="lg:col-span-6 space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-card border border-border flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <PhoneCall className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-foreground">24/7 Helpline</h4>
                  <p className="text-xs text-muted-foreground mt-0.5">+91 98765 43210</p>
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">Emergency: 108</p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-card border border-border flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-secondary/10 text-secondary flex items-center justify-center shrink-0">
                  <Mail className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-sm text-foreground">Patient Support</h4>
                  <p className="text-xs text-muted-foreground mt-0.5 break-words">support@carenova.com</p>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-card border border-border flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <MapPin className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-sm text-foreground">Main Hospital Campus</h4>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Ring Road, Near Majura Gate, Surat, Gujarat - 395002
                  </p>
                </div>
              </div>
              <a
                href="https://maps.google.com/?q=Ring+Road,+Near+Majura+Gate,+Surat,+Gujarat+395002"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border bg-muted/40 hover:bg-primary/8 hover:text-primary hover:border-primary/35 text-xs font-semibold text-foreground transition-all shrink-0 whitespace-nowrap"
              >
                <Navigation className="h-3.5 w-3.5 text-primary" />
                Directions
                <ExternalLink className="h-3 w-3 opacity-70" />
              </a>
            </div>

            <div className="rounded-2xl overflow-hidden border border-border shadow-sm bg-muted h-64 sm:h-72 relative">
              {!mapLoaded && !mapError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground z-10 pointer-events-none bg-muted">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                  <span className="text-xs font-medium">Loading hospital map...</span>
                </div>
              )}

              {mapError ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center bg-muted/80 z-20">
                  <MapPin className="h-7 w-7 text-primary" />
                  <div>
                    <p className="text-sm font-semibold text-foreground">Map preview could not load on this connection</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Ring Road, Near Majura Gate, Surat, Gujarat - 395002
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleRetryMap}
                      className="h-8 rounded-lg text-xs gap-1.5"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Retry Map
                    </Button>
                    <a
                      href="https://maps.google.com/?q=Ring+Road,+Near+Majura+Gate,+Surat,+Gujarat+395002"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 transition-colors"
                    >
                      <Navigation className="h-3.5 w-3.5" /> Open in Google Maps
                    </a>
                  </div>
                </div>
              ) : (
                <iframe
                  key={mapRetryKey}
                  title="Carenova Hospital — Ring Road, Near Majura Gate, Surat"
                  src="https://maps.google.com/maps?q=Ring%20Road%2C%20Near%20Majura%20Gate%2C%20Surat%2C%20Gujarat%20395002&t=m&z=15&output=embed"
                  className={`absolute inset-0 w-full h-full border-0 block transition-opacity duration-300 ${
                    mapLoaded ? "opacity-100" : "opacity-0"
                  }`}
                  allowFullScreen
                  loading="eager"
                  referrerPolicy="no-referrer-when-downgrade"
                  onLoad={() => setMapLoaded(true)}
                  onError={() => setMapError(true)}
                />
              )}
            </div>
          </div>

          {/* Right column - Inquiry form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-6 space-y-4 bg-card p-6 md:p-8 rounded-2xl shadow-sm border border-border"
          >
            <div className="mb-2">
              <h3 className="text-lg font-bold text-foreground">Send an Inquiry</h3>
              <p className="text-xs text-muted-foreground">Our helpdesk typically responds within a few business hours.</p>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="contact-name" className="text-xs font-semibold">Full Name</Label>
                <Input id="contact-name" name="name" value={formData.name} onChange={handleChange} placeholder="Enter your full name" required className="rounded-xl" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contact-email" className="text-xs font-semibold">Email Address</Label>
                <Input id="contact-email" name="email" type="email" value={formData.email} onChange={handleChange} placeholder="Enter your email address" required className="rounded-xl" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contact-subject" className="text-xs font-semibold">Subject / Department</Label>
              <Input id="contact-subject" name="subject" value={formData.subject} onChange={handleChange} placeholder="e.g. Cardiology Consultation Inquiry" required className="rounded-xl" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contact-message" className="text-xs font-semibold">Message</Label>
              <Textarea id="contact-message" name="message" value={formData.message} onChange={handleChange} placeholder="How can our clinical desk help you?" rows={4} required className="rounded-xl" />
            </div>
            <Button type="submit" className="w-full h-11 rounded-xl font-semibold gap-2 cursor-pointer" disabled={sending}>
              {sending ? "Sending..." : (
                <>
                  <Send className="h-4 w-4" /> Submit Inquiry
                </>
              )}
            </Button>
          </form>
        </div>
      </div>
    </section>
  );
}
