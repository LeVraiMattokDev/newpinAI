"use client";

import { useEffect, useRef } from "react";

/** Focus the first field on desktop-class layouts only; touch screens would pop the keyboard and hide the page. */
export function useAutoFocus<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (window.matchMedia("(min-width: 1024px) and (pointer: fine)").matches) ref.current?.focus();
  }, []);
  return ref;
}
