import { cn } from "@/lib/utils";

/**
 * Crisp scalable vector Carenova Hospital brand mark matching the circular
 * teal emblem + white rounded medical cross + turquoise center dot + wordmark.
 */
export default function BrandLogo({
  iconOnly = false,
  onDark = false,
  className = "h-9 w-auto",
}) {
  if (iconOnly) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 104 104"
        fill="none"
        role="img"
        aria-label="Carenova Hospital"
        className={cn("h-8 w-8 shrink-0 select-none", className)}
      >
        <circle cx="52" cy="52" r="46" fill="#146D69" />
        <rect x="39" y="22" width="26" height="60" rx="7" fill="#FFFFFF" />
        <rect x="22" y="39" width="60" height="26" rx="7" fill="#FFFFFF" />
        <circle cx="52" cy="52" r="6.2" fill="#2ED9C3" />
      </svg>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 360 108"
      fill="none"
      role="img"
      aria-label="Carenova Hospital"
      className={cn("h-9 w-auto shrink-0 select-none", className)}
    >
      <circle cx="52" cy="54" r="46" fill="#146D69" />
      <rect x="39" y="24" width="26" height="60" rx="7" fill="#FFFFFF" />
      <rect x="22" y="41" width="60" height="26" rx="7" fill="#FFFFFF" />
      <circle cx="52" cy="54" r="6.2" fill="#2ED9C3" />
      <text
        x="118"
        y="61"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontSize="48"
        letterSpacing="-0.5"
      >
        <tspan
          fontWeight="400"
          className={onDark ? "fill-white" : "fill-[#1A3D3F] dark:fill-slate-100"}
        >
          Care
        </tspan>
        <tspan
          fontStyle="italic"
          fontWeight="400"
          className={onDark ? "fill-[#5EEAD4]" : "fill-[#146D69] dark:fill-[#5EEAD4]"}
        >
          nova
        </tspan>
      </text>
      <text
        x="120"
        y="88"
        fontFamily="Inter, 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
        fontSize="14.5"
        fontWeight="600"
        letterSpacing="2.4"
        className={onDark ? "fill-[#5EEAD4]" : "fill-[#146D69] dark:fill-[#5EEAD4]"}
      >
        HOSPITAL
      </text>
    </svg>
  );
}

