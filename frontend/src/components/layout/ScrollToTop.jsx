import { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

const HEADER_OFFSET = 84;

const ScrollToTop = () => {
  const { pathname, hash, key } = useLocation();
  const navType = useNavigationType();

  useEffect(() => {
    if (hash) {
      const targetId = hash.replace(/^#/, "");
      let rafId = 0;
      let attempts = 0;

      const tryScrollToHash = () => {
        const element = document.getElementById(targetId);
        if (element) {
          const y = element.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET;
          window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
          return;
        }
        attempts += 1;
        if (attempts < 90) {
          rafId = requestAnimationFrame(tryScrollToHash);
        }
      };

      rafId = requestAnimationFrame(tryScrollToHash);
      return () => cancelAnimationFrame(rafId);
    }

    if (navType === "PUSH" || navType === "REPLACE") {
      window.scrollTo(0, 0);
      return;
    }

    if (navType === "POP") {
      try {
        const savedPosition = sessionStorage.getItem(`scroll-${key}`);
        if (savedPosition !== null) {
          const targetY = parseInt(savedPosition, 10) || 0;
          requestAnimationFrame(() => {
            window.scrollTo(0, targetY);
          });
        }
      } catch {
        // Ignore storage read errors
      }
    }
  }, [pathname, hash, key, navType]);

  useEffect(() => {
    let timeoutId = null;

    const handleScroll = () => {
      if (timeoutId) return;
      timeoutId = setTimeout(() => {
        timeoutId = null;
        try {
          sessionStorage.setItem(`scroll-${key}`, String(Math.round(window.scrollY)));
        } catch {
          // Ignore quota / privacy mode errors
        }
      }, 150);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll, { passive: true });
      if (timeoutId) {
        clearTimeout(timeoutId);
        try {
          sessionStorage.setItem(`scroll-${key}`, String(Math.round(window.scrollY)));
        } catch {
          // Ignore
        }
      }
    };
  }, [key]);

  return null;
};

export default ScrollToTop;
