<script lang="ts">
  import { onCrewDrop } from "../drag.ts";
  import { assign, subscribe, island, visit } from "../store.ts";
  import { crew } from "../game.ts";
  function acceptBuilder(button: HTMLButtonElement) {
    return { destroy: onCrewDrop(button, (index) => assign("raft", index)) };
  }
  const game = { subscribe };
  const info = $derived(island($game, "raft"));
</script>

<button
  use:acceptBuilder
  data-destination="raft"
  class="place harbor"
  disabled={info.disabled}
  data-active={info.active}
  onclick={() => visit("raft")}
  aria-haspopup="dialog"
>
  <strong>
    ⚓ Port Gellhorn{info.condition} <b>{info.production}</b>
  </strong><small>
    {info.roster}
  </small>
</button>{#if info.built > 0}<div
    class="boat"
    data-stage={info.built < 9
      ? 1
      : info.built < 20
        ? 2
        : info.built < 32
          ? 3
          : 4}
    aria-hidden="true"
  >
    {#if $game.phase === "won"}{#each crew as person, index}<i
          class="passenger"
          data-face={index}
          style:--seat={index}
        ></i>{/each}{/if}
  </div>{/if}
