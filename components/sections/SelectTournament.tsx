"use client";

import { Label, Mark } from "@/components/ui/Label";
import { scrollToId } from "../layout/SmoothScroll";

export const SELECT_EVENT = "escaque:torneo";

/** Lleva al formulario de inscripción con el torneo ya elegido. */
export function SelectTournament({ slug, children, subtle }: { slug: string; children: string; subtle?: boolean }) {
  return (
    <a
      href="#inscripcion"
      className={subtle ? "btn-ghost" : "btn-primary"}
      onClick={(e) => {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent(SELECT_EVENT, { detail: slug }));
        history.pushState(null, "", "#inscripcion");
        scrollToId("inscripcion");
      }}
    >
      <Mark />
      <Label>{children}</Label>
    </a>
  );
}
