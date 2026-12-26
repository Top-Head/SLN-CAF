import type { Driver, DriveStep } from "driver.js";

import type { TourStep } from "./types";

const loadDriver = () => import("driver.js");

export function preloadTour() {
  void loadDriver().catch(() => undefined);
}

function findTarget(target: string): Element | undefined {
  const selector = target.startsWith("#") ? target : `[data-tour="${CSS.escape(target)}"]`;
  return [...document.querySelectorAll(selector)].find((element) => {
    const { width, height } = element.getBoundingClientRect();
    return width > 0 && height > 0 && getComputedStyle(element).visibility !== "hidden";
  });
}

function isTabOpen(tab: string) {
  return document.getElementById(`tab-${tab}`)?.getAttribute("aria-selected") === "true";
}

function toDriveSteps(steps: TourStep[]): DriveStep[] {
  return steps.flatMap(({ target, title, text, tab }) => {
    if (tab && !isTabOpen(tab)) return [];
    if (!target) return [{ popover: { title, description: text } }];
    if (!findTarget(target)) return [];
    return [{ element: () => findTarget(target) as Element, popover: { title, description: text } }];
  });
}

let current: Driver | null = null;
let request = 0;

export function stopTour() {
  request += 1;
  current?.destroy();
  current = null;
}

type TourOptions = {
  onEnd?: () => void;
  /** `nearest` evita deslizar a página quando só se mostram o menu e o cabeçalho. */
  scroll?: ScrollLogicalPosition;
};

export async function startTour(steps: TourStep[], { onEnd, scroll }: TourOptions = {}) {
  stopTour();
  const id = request;
  const { driver } = await loadDriver();
  if (id !== request) return false;

  const driveSteps = toDriveSteps(steps);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const tour = driver({
    steps: driveSteps,
    animate: !reducedMotion,
    smoothScroll: !reducedMotion,
    scrollIntoView: scroll ? { block: scroll } : true,
    skipMissingElement: true,
    disableActiveInteraction: true,
    overlayClickBehavior: "none",
    overlayOpacity: 0.6,
    stagePadding: 6,
    stageRadius: 10,
    popoverClass: "sln-tour",
    showProgress: driveSteps.length > 1,
    progressText: "{{current}} de {{total}}",
    nextBtnText: "Seguinte",
    prevBtnText: "Anterior",
    doneBtnText: "Concluir",
    closeBtnLabel: "Fechar guia",
    onDestroyed: () => {
      if (current === tour) current = null;
      onEnd?.();
    },
  });
  current = tour;
  tour.drive();
  return true;
}
