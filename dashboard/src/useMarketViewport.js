import { useEffect } from "react";

// Safari resizes the visual viewport for the keyboard while fixed elements can
// remain anchored to the layout viewport. Chromium can resize both viewports.
export function useMarketViewport() {
  useEffect(() => {
    const root = document.documentElement;
    const viewport = window.visualViewport;
    if (!viewport) return;
    let fullHeight = window.innerHeight;
    let lastWidth = window.innerWidth;
    let frame;
    function measure() {
      frame = undefined;
      const editing = document.activeElement?.matches(
        "textarea,input:not([type]),input:is([type=text],[type=search],[type=number],[type=tel],[type=email],[type=password],[type=url]),[contenteditable=true]",
      );
      if (lastWidth !== window.innerWidth || !editing) fullHeight = window.innerHeight;
      lastWidth = window.innerWidth;
      if (viewport.scale !== 1) return;
      const keyboard = editing && Math.max(fullHeight, window.innerHeight) - viewport.height > 100;
      root.toggleAttribute("data-market-keyboard", Boolean(keyboard));
      root.style.setProperty("--market-visible-height", viewport.height + "px");
      root.style.setProperty("--market-visible-top", viewport.offsetTop + "px");
    }
    function schedule() {
      if (frame === undefined) frame = requestAnimationFrame(measure);
    }
    measure();
    viewport.addEventListener("resize", schedule);
    viewport.addEventListener("scroll", schedule);
    window.addEventListener("resize", schedule);
    document.addEventListener("focusin", schedule);
    document.addEventListener("focusout", schedule);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", schedule);
      viewport.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("focusin", schedule);
      document.removeEventListener("focusout", schedule);
      root.removeAttribute("data-market-keyboard");
      root.style.removeProperty("--market-visible-height");
      root.style.removeProperty("--market-visible-top");
    };
  }, []);
}
