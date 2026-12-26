import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Renders an image with a subtle loading shimmer and smooth opacity fade-in
 * once loaded (instant when already cached by the browser).
 */
export default function SmoothImage({
  src,
  alt = "",
  className = "",
  wrapperClassName = "",
  placeholderClassName = "",
  loading = "lazy",
  decoding = "async",
  fetchPriority = "auto",
  fallback = null,
  ...props
}) {
  const imgRef = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    setErrored(false);
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  if (!src || errored) {
    return fallback;
  }

  return (
    <div className={cn("relative w-full h-full overflow-hidden", wrapperClassName)}>
      {!loaded && (
        <div
          aria-hidden="true"
          className={cn("absolute inset-0 bg-muted animate-pulse", placeholderClassName)}
        />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading={loading}
        decoding={decoding}
        fetchPriority={fetchPriority}
        onLoad={() => setLoaded(true)}
        onError={() => setErrored(true)}
        className={cn(
          loaded ? "opacity-100" : "opacity-0",
          className,
          "transition-opacity duration-300 ease-out"
        )}
        {...props}
      />
    </div>
  );
}
