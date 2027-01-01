"use client";

import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/overlay";
import { IDLE_MINUTES, idleState, markAction, readLastAction } from "@/lib/idle";

const ACTIONS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"] as const;

/** Warns, then signs out a session left alone. `onIdle` runs once. */
export function IdleGuard({ onIdle, onLogout }: { onIdle: () => void; onLogout: () => void }) {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const warning = useRef(false);
  const idle = useRef(onIdle);
  useEffect(() => {
    idle.current = onIdle;
  });

  useEffect(() => {
    let over = false;
    const check = () => {
      if (over) return;
      const now = idleState(readLastAction() ?? Date.now(), Date.now());
      warning.current = now.state === "warning";
      setSecondsLeft(now.state === "warning" ? now.secondsLeft : null);
      if (now.state === "idle") {
        over = true;
        idle.current();
      }
    };
    const onAction = () => {
      // Checked first: the gesture that wakes a sleeping computer must not reopen the session.
      check();
      // Once the question is asked, only its buttons answer it.
      if (!over && !warning.current) markAction();
    };
    const start = window.setTimeout(onAction, 0);
    const timer = window.setInterval(check, 1000);
    document.addEventListener("visibilitychange", check);
    for (const name of ACTIONS) window.addEventListener(name, onAction, { passive: true, capture: true });
    return () => {
      window.clearTimeout(start);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      for (const name of ACTIONS) window.removeEventListener(name, onAction, { capture: true });
    };
  }, []);

  const stay = () => {
    markAction();
    warning.current = false;
    setSecondsLeft(null);
  };

  return (
    <Dialog
      open={secondsLeft !== null}
      onClose={stay}
      title="Vous êtes toujours là ?"
      description={`Aucune activité depuis ${IDLE_MINUTES - 1} minutes. Sans réponse, AKIBA vous déconnecte.`}
      className="sm:max-w-md"
      footer={
        <>
          <Button variant="outline" onClick={onLogout}>
            Se déconnecter
          </Button>
          <Button data-autofocus onClick={stay}>
            Rester connecté
          </Button>
        </>
      }
    >
      <p>
        Déconnexion dans{" "}
        <strong role="timer" className="tabular font-semibold">
          {secondsLeft ?? 0} s
        </strong>
        . Une saisie non confirmée sera perdue.
      </p>
    </Dialog>
  );
}
