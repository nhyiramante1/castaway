<script lang="ts">
  import { subscribe, island, visit } from "../store.ts";
  const game = { subscribe };
  const info = $derived(island($game, "raft"));
</script>

<button
  data-destination="raft"
  class="place harbor"
  disabled={info.disabled}
  data-active={info.active}
  onclick={() => visit("raft")}
  aria-haspopup="dialog"
>
  <strong>⚓ Haven Port{info.condition} <b>{info.production}</b></strong><small>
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
  ></div>{/if}
