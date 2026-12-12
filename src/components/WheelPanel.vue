<script setup>
import { computed, ref, onUnmounted } from 'vue'
import { colors } from './wheel'
const props = defineProps({
  items: Array,
  preview: Boolean,
  winner: Number,
  busy: Boolean,
})
const emit = defineEmits(['finish', 'start'])
const step = computed(() => 360 / props.items.length)
const path = computed(() => {
  const a = (step.value * Math.PI) / 360
  const x = 200 * Math.sin(a),
    y = -200 * Math.cos(a)
  return 'M0 0 L' + -x + ' ' + y + ' A200 200 0 0 1 ' + x + ' ' + y + 'Z'
})
const disc = ref(),
  needle = ref()
let angle = 0,
  frame
function spin(index) {
  const end =
    angle + 360 * 6 + ((360 - index * step.value - (angle % 360)) % 360)
  const animation = disc.value.animate(
    [
      { transform: 'rotate(' + angle + 'deg)' },
      { transform: 'rotate(' + end + 'deg)' },
    ],
    { duration: 3000, easing: 'cubic-bezier(.12,.88,.16,1)' },
  )
  let last = 0
  function tick() {
    const progress = animation.effect.getComputedTiming().progress
    const sector = Math.round(((end - angle) * progress) / step.value)
    if (last !== sector) {
      needle.value.animate(
        [{ transform: 'rotate(-12deg)' }, { transform: 'rotate(0deg)' }],
        100,
      )
      last = sector
    }
    frame = requestAnimationFrame(tick)
  }
  tick()
  animation.onfinish = () => {
    cancelAnimationFrame(frame)
    angle = end % 360
    disc.value.style.transform = 'rotate(' + angle + 'deg)'
    emit('finish', index)
  }
}
onUnmounted(() => cancelAnimationFrame(frame))
defineExpose({ spin })
function short(label) {
  const chars = Array.from(label)
  return chars.length > 7 ? chars.slice(0, 6).join('') + '…' : label
}
</script>
<template>
  <div class="dial" :class="{ mini: preview }">
    <svg ref="disc" class="disc" viewBox="-200 -200 400 400" aria-hidden="true">
      <g
        v-for="(item, i) in items"
        :key="i"
        :transform="'rotate(' + i * step + ')'"
      >
        <path
          :d="path"
          :fill="item.color"
          stroke="white"
          :stroke-width="items.length > 50 ? 1 : 2"
        />
        <text
          v-if="items.length <= 40"
          :transform="
            items.length <= 8 && Array.from(item.label).length <= 4
              ? 'translate(0 -124)'
              : 'rotate(-90) translate(120 0)'
          "
          text-anchor="middle"
          dominant-baseline="central"
          :font-size="
            Math.min(
              22,
              Math.floor(420 / items.length),
              132 / Array.from(short(item.label)).length,
            )
          "
          font-weight="700"
          :fill="i % 2 ? '#181d1b' : 'white'"
        >
          {{ short(item.label) }}
        </text>
        <text
          v-else
          y="-165"
          text-anchor="middle"
          :font-size="Math.min(13, 720 / items.length)"
        >
          {{ i + 1 }}
        </text>
      </g>
      <path
        v-if="winner >= 0"
        :transform="'rotate(' + winner * step + ') scale(.986)'"
        :d="path"
        fill="#fff2"
        stroke="#ffdc54"
        stroke-width="4"
      />
    </svg>
    <svg v-if="!preview" ref="needle" class="needle" viewBox="0 0 36 42">
      <path
        d="M18 40L3 10C1.8 7.5 3.6 4 6.5 4H29.5C32.4 4 34.2 7.5 33 10L18 40Z"
        fill="#181D1B"
        stroke="white"
        stroke-width="3"
      />
      <circle cx="18" cy="12" r="4" fill="#FDC425" />
    </svg>
    <button
      v-if="!preview"
      class="hub"
      :disabled="busy"
      aria-label="转动转盘"
      @click="emit('start')"
    >
      {{ busy ? '…' : winner >= 0 ? 'WIN' : 'GO' }}
    </button>
    <span v-else class="hub"></span>
    <div v-if="winner >= 0" class="burst" aria-hidden="true">
      <i
        v-for="n in 36"
        :key="n"
        :style="{
          background: colors[n % 8],
          left: (n % 2 ? 3 : 94) + Math.sin(n) * 5 + '%',
          top: ((n * 13) % 80) + '%',
          animationDelay: n * 9 + 'ms',
        }"
      />
    </div>
  </div>
</template>
<style scoped>
.dial {
  position: relative;
  width: min(400px, 100%);
  aspect-ratio: 1;
  animation: appear 0.12s;
}
.mini {
  width: min(210px, 100%);
  margin: 14px auto;
}
.disc {
  display: block;
  width: 100%;
  border: 4px solid #181d1b;
  border-radius: 50%;
  background: white;
}
.needle {
  position: absolute;
  width: 9%;
  left: 45.5%;
  top: -5%;
  transform-origin: 50% 25%;
}
.dial .hub {
  position: absolute;
  inset: 42%;
  display: grid;
  place-items: center;
  background: white;
  border: 4px solid #181d1b;
  border-radius: 50%;
  font:
    600 17px Fredoka,
    sans-serif;
  color: var(--accent);
  padding: 0;
  height: auto;
}
.mini .hub,
.mini .disc {
  border-width: 2px;
}
.burst {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}
.burst i {
  position: absolute;
  width: 6px;
  height: 12px;
  animation: fall 1.4s both;
}
@keyframes fall {
  from {
    transform: translateY(-50px);
    opacity: 0;
  }
  20% {
    opacity: 1;
  }
  to {
    transform: translateY(110px) rotate(540deg);
    opacity: 0;
  }
}
@keyframes appear {
  from {
    opacity: 0.4;
  }
}
</style>
