import { motion } from "framer-motion";

/**
 * Reusable clinical section header with staggered scroll-triggered reveal.
 */
export function AnimatedSectionHeader({ badge, title, description, align = "center", children }) {
  const container = {
    hidden: {},
    visible: {
      transition: { staggerChildren: 0.06, delayChildren: 0.02 },
    },
  };

  const fadeUp = {
    hidden: { opacity: 0, y: 14 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: "easeOut" } },
  };

  return (
    <motion.div
      variants={container}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.08 }}
      className={`mb-12 ${align === "center" ? "text-center max-w-2xl mx-auto" : "text-left max-w-2xl"}`}
    >
      {badge && (
        <motion.span
          variants={fadeUp}
          className="inline-flex items-center px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 font-semibold tracking-wider uppercase text-xs mb-3"
        >
          {badge}
        </motion.span>
      )}
      {title && (
        <motion.h2
          variants={fadeUp}
          className="text-3xl md:text-4xl font-bold text-foreground tracking-tight mb-3"
        >
          {title}
        </motion.h2>
      )}
      <motion.div
        variants={fadeUp}
        className={`h-1 w-14 bg-primary rounded-full mb-4 ${align === "center" ? "mx-auto" : ""}`}
      />
      {description && (
        <motion.p variants={fadeUp} className="text-muted-foreground text-base md:text-lg leading-relaxed">
          {description}
        </motion.p>
      )}
      {children}
    </motion.div>
  );
}

/**
 * Stagger container for card grids - children animate in sequence.
 */
export function StaggerContainer({ children, className = "", stagger = 0.05, delay = 0 }) {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.04 }}
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: stagger, delayChildren: delay } },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Common card animation variants */
export const cardVariants = {
  fadeUp: {
    hidden: { opacity: 0, y: 14 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: "easeOut" } },
  },
  fadeLeft: {
    hidden: { opacity: 0, x: -16 },
    visible: { opacity: 1, x: 0, transition: { duration: 0.3, ease: "easeOut" } },
  },
  fadeRight: {
    hidden: { opacity: 0, x: 16 },
    visible: { opacity: 1, x: 0, transition: { duration: 0.3, ease: "easeOut" } },
  },
  scaleUp: {
    hidden: { opacity: 0, scale: 0.96 },
    visible: { opacity: 1, scale: 1, transition: { duration: 0.3, ease: "easeOut" } },
  },
  tiltIn: {
    hidden: { opacity: 0, y: 14 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: "easeOut" } },
  },
};
