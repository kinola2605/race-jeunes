"use client";
import { useEffect, useSyncExternalStore } from "react";

/**
 * Spec 018 (FR-1826) — repère « du nouveau » : la dernière version vue est gardée dans le navigateur
 * (localStorage), jamais en base ni dans un cookie. Un appareil qui n'a encore rien vu adopte la version
 * en cours sans afficher de repère.
 */
const KEY = "race:nouveautes-vue";
const EVENT = "race:nouveautes";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

function readSeen(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function writeSeen(version: string) {
  try {
    window.localStorage.setItem(KEY, version);
    window.dispatchEvent(new Event(EVENT));
  } catch {
    // stockage indisponible (navigation privée) : pas de repère, la page reste accessible
  }
}

/** Point affiché tant que la version installée n'a pas été vue sur cet appareil. */
export function NewsDot({ version }: { version: string }) {
  const seen = useSyncExternalStore(subscribe, readSeen, () => version);
  useEffect(() => {
    if (readSeen() === null) writeSeen(version);
  }, [version]);
  if (seen === null || seen === version) return null;
  return (
    <span className="news-dot">
      <span className="sr-only">(nouveautés à découvrir)</span>
    </span>
  );
}

/** Posé sur la page « Nouveautés » : la version installée est désormais vue. */
export function MarkNewsSeen({ version }: { version: string }) {
  useEffect(() => writeSeen(version), [version]);
  return null;
}
