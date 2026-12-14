import { upgrades, crew, finished, type Game, type Job } from "./game.ts";
import { select, rateLabel } from "./store.ts";

// Pointer capture keeps the original element as the target, so deliver the
// release to the island under the pointer. Each framework owns its assignment.
export function onCrewDrop(
  node: HTMLElement,
  accept: (index: number) => void,
): () => void {
  function receive(event: Event) {
    const index = (event as CustomEvent<number>).detail;
    if (Number.isInteger(index) && crew[index]) accept(index);
  }
  node.addEventListener("crew-drop", receive);
  return () => node.removeEventListener("crew-drop", receive);
}

// Use pointer events for mouse, pen and touch. A short tap still selects a survivor.
export function enableDrag(state: () => Game): void {
  const map = document.querySelector<HTMLElement>(".map")!;
  const ghost = document.createElement("div");
  ghost.className = "drag-label";
  ghost.hidden = true;
  document.body.append(ghost);
  let active = false;
  function bind(source: HTMLElement, index: number) {
    const resource = source.dataset.resource;
    let skipClick = false;
    source.addEventListener(
      "click",
      (e) => {
        if (skipClick && e.detail) {
          e.stopImmediatePropagation();
          e.preventDefault();
          return;
        }
        if (source.classList.contains("actor")) select(index);
      },
      true,
    );
    source.onpointerdown = (e) => {
      if (active || !e.isPrimary || e.button !== 0 || finished(state())) return;
      active = true;
      skipClick = false;
      source.setPointerCapture(e.pointerId);
      let target: HTMLElement | null = null;
      function move(p: PointerEvent) {
        if (
          !skipClick &&
          Math.hypot(p.clientX - e.clientX, p.clientY - e.clientY) < 7
        )
          return;
        skipClick = true;
        map.classList.add("dragging");
        target?.classList.remove("drop");
        target =
          document
            .elementFromPoint(p.clientX, p.clientY)
            ?.closest<HTMLElement>(".place") ?? null;
        target?.classList.add("drop");
        const job = target?.dataset.destination as Job | undefined;
        ghost.textContent = resource
          ? job
            ? resource === "food" && job !== "wood"
              ? "Use wood here"
              : upgrades[job].name + " · Review cost"
            : "Drop on an island"
          : job
            ? rateLabel(state(), index, job)
            : crew[index].name + " · Drop on an island";
        ghost.hidden = false;
        ghost.style.left =
          Math.max(
            0,
            Math.min(
              innerWidth - ghost.offsetWidth,
              p.clientX - ghost.offsetWidth / 2,
            ),
          ) + "px";
        ghost.style.top = Math.max(0, p.clientY - 65) + "px";
      }
      function end() {
        active = false;
        target?.classList.remove("drop");
        ghost.hidden = true;
        map.classList.remove("dragging");
        source.onpointermove =
          source.onpointerup =
          source.onlostpointercapture =
            null;
        document.removeEventListener("keydown", cancel);
      }
      function cancel(k: KeyboardEvent) {
        if (k.key === "Escape") end();
      }
      document.addEventListener("keydown", cancel);
      source.onpointermove = move;
      source.onlostpointercapture = end;
      source.onpointerup = (p) => {
        if (skipClick) {
          move(p);
          if (target) {
            const destination = target.dataset.destination as Job;
            if (resource)
              window.dispatchEvent(
                new CustomEvent("project", {
                  detail: { job: destination, resource },
                }),
              );
            else
              target.dispatchEvent(
                new CustomEvent("crew-drop", { detail: index }),
              );
          }
        }
        end();
      };
    };
  }
  document.querySelectorAll<HTMLElement>(".person").forEach(bind);
  document.querySelectorAll<HTMLElement>(".supply").forEach(bind);
  document.querySelectorAll<HTMLElement>(".crewPick").forEach(bind);
  document.querySelectorAll<HTMLElement>(".actor").forEach(bind);
}
