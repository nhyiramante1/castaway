import { useEffect, useState } from "react";
import { start } from "../game.ts";
import { subscribe, island, visit } from "../store.ts";
export default function Forest() {
  const [state, set] = useState(start);
  useEffect(() => subscribe(set), []);
  const info = island(state, "wood");
  return (
    <button
      data-destination="wood"
      className="place forest"
      disabled={info.disabled}
      data-active={info.active}
      onClick={() => visit("wood")}
      aria-haspopup="dialog"
    >
      <strong>
        🪵 Timber Isle{info.condition} <b>{info.production}</b>
      </strong>
      <small>{info.roster}</small>
    </button>
  );
}
