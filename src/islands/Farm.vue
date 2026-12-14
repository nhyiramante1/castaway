<script setup lang="ts">
import { computed, onUnmounted, shallowRef } from "vue";
import { start } from "../game.ts";
import { subscribe, island, visit } from "../store.ts";
const state = shallowRef(start());
onUnmounted(subscribe((next) => (state.value = next)));
const info = computed(() => island(state.value, "food"));
</script>
<template>
  <button
    data-destination="food"
    class="place farm"
    :disabled="info.disabled"
    :data-active="info.active"
    @click="visit('food')"
    aria-haspopup="dialog"
  >
    <strong
      >🌽 Harvest Isle{{ info.condition }} <b>{{ info.production }}</b></strong
    ><small>{{ info.roster }}</small>
  </button>
</template>
