"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

const POLL_MS = 5000;

export default function PendingPreviewRefresh() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const refreshing = useRef(false);
  useEffect(() => {
    if (!pending) refreshing.current = false;
  }, [pending]);

  useEffect(() => {
    let timer: number | undefined;
    function stop() {
      if (timer !== undefined) window.clearTimeout(timer);
      timer = undefined;
    }
    function canRead() {
      return document.visibilityState === "visible" && navigator.onLine;
    }
    function schedule() {
      stop();
      if (canRead()) timer = window.setTimeout(check, POLL_MS);
    }
    function check() {
      if (canRead() && !refreshing.current) {
        refreshing.current = true;
        startTransition(() => router.refresh());
      }
      schedule();
    }
    function onVisibility() {
      if (canRead()) check();
      else stop();
    }
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) check();
    }
    schedule();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", check);
    window.addEventListener("offline", stop);
    window.addEventListener("pagehide", stop);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", check);
      window.removeEventListener("offline", stop);
      window.removeEventListener("pagehide", stop);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [router, startTransition]);
  return null;
}
