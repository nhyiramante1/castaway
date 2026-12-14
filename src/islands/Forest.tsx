import { useEffect, useState } from "react";
import { start } from "../game.ts";
import { onCrewDrop } from "../drag.ts";
import { assign, subscribe, island, visit } from "../store.ts";
function acceptLogger(button: HTMLButtonElement | null) {
  if (button) return onCrewDrop(button, (index) => assign("wood", index));
}
export default function Forest() {
  const [state, set] = useState(start);
  useEffect(() => subscribe(set), []);
  const info = island(state, "wood");
  return (
    <button
      ref={acceptLogger}
      data-destination="wood"
      className="place forest"
      disabled={info.disabled}
      data-active={info.active}
      onClick={() => visit("wood")}
      aria-haspopup="dialog"
    >
      <strong>
        🪵 Timberland{info.condition} <b>{info.production}</b>
      </strong>
      <small>{info.roster}</small>
    </button>
  );
}
