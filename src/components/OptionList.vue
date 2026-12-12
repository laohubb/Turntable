<script setup>
defineProps({ items: Array, winner: Number })
</script>
<template>
  <ol class="odds">
    <li v-for="(item, i) in items" :key="i" :class="{ hit: i === winner }">
      <i :style="{ background: item.color }"></i>
      <span>{{ items.length > 40 ? i + 1 + '. ' : '' }}{{ item.label }}</span>
      <code>{{ item.percent }}%</code>
    </li>
  </ol>
</template>
