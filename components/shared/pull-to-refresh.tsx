"use client";

import { useEffect, useRef, useState } from "react";

import { network, syncEngine } from "@/lib/offline";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";

const THRESHOLD = 72;
const MAX_PULL = 120;
const RESISTANCE = 0.5;
const SYNC_TIMEOUT_MS = 6000;

type Phase = "idle" | "pulling" | "ready" | "refreshing";

function blockedByScroll(target: EventTarget | null) {
  let node = target instanceof Element ? target : null;
  while (node && node !== document.body) {
    if (node.closest("[role=dialog], [data-radix-popper-content-wrapper], [data-no-pull-refresh], .driver-overlay")) return true;
    const style = getComputedStyle(node);
    if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight && node.scrollTop > 0) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

async function refresh() {
  if (!network.isOnline()) {
    notify.warning("Sem ligação. A mostrar os dados guardados neste dispositivo.");
    return false;
  }
  await Promise.race([
    syncEngine.sync({ pullAll: true }),
    new Promise((resolve) => setTimeout(resolve, SYNC_TIMEOUT_MS)),
  ]);
  window.location.reload();
  return true;
}

export function PullToRefresh() {
  const [enabled, setEnabled] = useState(false);
  const [distance, setDistance] = useState(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const gesture = useRef<{ startX: number; startY: number; active: boolean; decided: boolean } | null>(null);
  const phaseRef = useRef<Phase>("idle");
  const distanceRef = useRef(0);

  useEffect(() => {
    const query = window.matchMedia("(pointer: coarse) and (max-width: 1279px)");
    const update = () => setEnabled(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const root = document.documentElement;
    root.classList.add("pull-refresh-enabled");

    const setPull = (value: number, next: Phase) => {
      distanceRef.current = value;
      phaseRef.current = next;
      setDistance(value);
      setPhase(next);
    };

    const onStart = (event: TouchEvent) => {
      if (phaseRef.current === "refreshing" || event.touches.length !== 1) return;
      if (window.scrollY > 0 || blockedByScroll(event.target)) {
        gesture.current = null;
        return;
      }
      const touch = event.touches[0];
      gesture.current = { startX: touch.clientX, startY: touch.clientY, active: false, decided: false };
    };

    const onMove = (event: TouchEvent) => {
      const current = gesture.current;
      if (!current || phaseRef.current === "refreshing") return;
      const touch = event.touches[0];
      const dx = touch.clientX - current.startX;
      const dy = touch.clientY - current.startY;

      if (!current.decided) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        current.decided = true;
        current.active = dy > 0 && Math.abs(dy) > Math.abs(dx) && window.scrollY <= 0;
        if (!current.active) {
          gesture.current = null;
          return;
        }
      }

      if (!current.active) return;
      if (dy <= 0) {
        setPull(0, "idle");
        return;
      }
      event.preventDefault();
      const pulled = Math.min(MAX_PULL, dy * RESISTANCE);
      setPull(pulled, pulled >= THRESHOLD ? "ready" : "pulling");
    };

    const onEnd = () => {
      const current = gesture.current;
      gesture.current = null;
      if (!current?.active || phaseRef.current === "refreshing") return;

      if (phaseRef.current !== "ready") {
        setPull(0, "idle");
        return;
      }

      if (navigator.vibrate) navigator.vibrate(10);
      setPull(THRESHOLD * 0.75, "refreshing");
      void refresh().then((reloading) => {
        if (!reloading) setPull(0, "idle");
      });
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd, { passive: true });
    window.addEventListener("touchcancel", onEnd, { passive: true });
    return () => {
      root.classList.remove("pull-refresh-enabled");
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [enabled]);

  if (!enabled) return null;

  const progress = Math.min(1, distance / THRESHOLD);
  const visible = phase !== "idle";
  const dragging = phase === "pulling" || phase === "ready";

  return (
    <div
      aria-hidden={!visible}
      className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center"
      style={{
        transform: `translateY(${distance - 48}px)`,
        transition: dragging ? "none" : "transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)",
      }}
    >
      <div
        role="status"
        aria-live="polite"
        className={cn(
          "mt-2 flex size-11 items-center justify-center rounded-full border bg-card shadow-[0_6px_20px_rgb(0_0_0/0.14)] transition-[opacity,transform,color] duration-150",
          phase === "ready" || phase === "refreshing" ? "text-primary" : "text-muted-foreground",
          phase === "ready" && "scale-110",
        )}
        style={{ opacity: visible ? Math.max(0.25, progress) : 0 }}
      >
        <svg
          viewBox="0 0 24 24"
          className={cn("size-6", phase === "refreshing" && "animate-spin")}
          style={phase === "refreshing" ? undefined : { transform: `rotate(${progress * 270}deg)` }}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.4}
          strokeLinecap="round"
        >
          <circle cx="12" cy="12" r="9" className="opacity-15" />
          <circle
            cx="12"
            cy="12"
            r="9"
            pathLength={100}
            strokeDasharray={phase === "refreshing" ? "28 100" : `${Math.max(4, progress * 80)} 100`}
            transform="rotate(-90 12 12)"
          />
        </svg>
        <span className="sr-only">
          {phase === "refreshing"
            ? "A atualizar a página"
            : phase === "ready"
              ? "Solte para atualizar"
              : phase === "pulling"
                ? "Puxe para atualizar"
                : ""}
        </span>
      </div>
    </div>
  );
}
