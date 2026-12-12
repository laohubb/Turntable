<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { sectors, draw } from '../components/wheel'
import WheelPanel from '../components/WheelPanel.vue'
import OptionList from '../components/OptionList.vue'
import './turntable.scss'

const id = () => crypto.randomUUID?.() || Date.now() + '-' + Math.random()
const presetKey = 'turntable:presets:v1'
const yesNo = { name: '是/否', options: ['是', '否', '是', '否'] }
function defaultWheels(binary = yesNo) {
  return [
    { name: '今天吃什么', options: ['火锅', '盖饭', '面条', '饺子', '烧烤'] },
    binary,
    { name: '喝点什么', options: ['咖啡', '奶茶', '果汁', '气泡水', '白开水'] },
    { name: '周末去哪', options: ['公园', '电影院', '博物馆', '书店', '市集'] },
    { name: '做什么运动', options: ['散步', '慢跑', '骑行', '跳绳', '瑜伽'] },
    { name: '随机数字', options: Array.from({ length: 10 }, (_, i) => String(i + 1)) },
  ].map((c) => ({ ...c, id: c.id || id() }))
}
const warning = ref('')
const categories = ref([])
const active = ref()
const current = computed(() =>
  categories.value.find((c) => c.id === active.value),
)
let readable = false
function persist() {
  if (!readable) return
  try {
    localStorage.setItem('options', JSON.stringify(categories.value))
    localStorage.setItem('currentSelection', current.value?.name || '')
    localStorage.setItem(presetKey, '1')
    warning.value = ''
  } catch {
    warning.value = '浏览器无法保存修改，刷新后可能丢失。'
  }
}
try {
  const saved = JSON.parse(localStorage.getItem('options') ?? 'null')
  if (saved === null) {
    categories.value = defaultWheels()
  } else if (
    !Array.isArray(saved) ||
    saved.some(
      (c) =>
        typeof c.name !== 'string' ||
        !Array.isArray(c.options) ||
        c.options.some((o) => typeof o !== 'string'),
    )
  ) {
    throw Error()
  } else {
    // 旧版首次访问会自动保存「是/否」。仅补一次，避免恢复用户后来删除的分类。
    const legacyDefault =
      saved.length === 1 &&
      saved[0].name === yesNo.name &&
      JSON.stringify(saved[0].options) === JSON.stringify(yesNo.options)
    categories.value =
      (!saved.length || legacyDefault) && !localStorage.getItem(presetKey)
        ? defaultWheels(saved[0])
        : saved.map((c) => ({ ...c, id: c.id || id() }))
  }
  const selected = localStorage.getItem('currentSelection')
  active.value = (
    categories.value.find((c) => c.name === selected) || categories.value[0]
  )?.id
  readable = true
  persist()
} catch {
  warning.value = '无法读取本地数据，已进入临时模式，不会覆盖原数据。'
  categories.value = defaultWheels()
  active.value = categories.value[0].id
}
const wheel = ref(),
  manager = ref(),
  editor = ref(),
  confirmDialog = ref()
const busy = ref(false),
  winner = ref(-1),
  query = ref(''),
  pending = ref()
const items = computed(() => sectors(current.value?.options || []))
const valid = (n) => n >= 2 && n <= 100
const quick = computed(() => {
  const list = categories.value.slice(0, 4)
  if (current.value && !list.includes(current.value)) list[3] = current.value
  return list
})
const matches = computed(() =>
  categories.value.filter((c) =>
    c.name.toLowerCase().includes(query.value.trim().toLowerCase()),
  ),
)
function select(c) {
  active.value = c?.id
  winner.value = -1
  manager.value.close()
  persist()
}
function restore() {
  categories.value = defaultWheels()
  select(categories.value[0])
}
function manage() {
  query.value = ''
  manager.value.showModal()
}
function spin() {
  if (busy.value || !wheel.value || !valid(items.value.length)) return
  busy.value = true
  winner.value = -1
  wheel.value.spin(draw(items.value))
}
function finish(index) {
  busy.value = false
  winner.value = index
}
const draft = ref({}),
  attempted = ref(false)
const lines = computed(() =>
  (draft.value.text || '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean),
)
const preview = computed(() =>
  valid(lines.value.length) ? sectors(lines.value) : [],
)
const nameError = computed(() => {
  const name = draft.value.name?.trim()
  if (!name) return '请输入分类名称'
  if (
    categories.value.some(
      (c) => c.id !== draft.value.id && c.name.trim() === name,
    )
  )
    return '已存在同名分类「' + name + '」，请更换其他名称'
  return ''
})
function edit(c) {
  attempted.value = false
  draft.value = c
    ? { id: c.id, name: c.name, original: c.name, text: c.options.join('\n') }
    : { name: '', text: '选项1\n选项2' }
  editor.value.showModal()
}
function save() {
  attempted.value = true
  if (nameError.value || !preview.value.length) return
  const c = {
    id: draft.value.id || id(),
    name: draft.value.name.trim(),
    options: lines.value,
  }
  editor.value.close()
  if (draft.value.id) {
    const i = categories.value.findIndex((x) => x.id === c.id)
    categories.value[i] = c
    if (c.id === active.value) winner.value = -1
    persist()
  } else {
    categories.value.push(c)
    select(c)
  }
}
function ask(c) {
  pending.value = c
  confirmDialog.value.showModal()
}
function remove() {
  const target = pending.value
  categories.value = categories.value.filter((c) => c.id !== target.id)
  confirmDialog.value.close()
  editor.value.close()
  if (target.id === active.value)
    select(
      categories.value.find((c) => valid(c.options.length)) ||
        categories.value[0],
    )
  else persist()
}
function releasePointerFocus(event) {
  if (event.detail > 0) event.target.closest('button')?.blur()
}
function shortcut(e) {
  if (
    e.code !== 'Space' ||
    e.altKey ||
    e.metaKey ||
    e.ctrlKey ||
    document.querySelector('dialog[open]') ||
    e.target.closest('button,input,textarea,[contenteditable]')
  )
    return
  e.preventDefault()
  if (!e.repeat) spin()
}
function preventZoom(e) {
  if (e.type === 'gesturestart' || e.touches.length > 1) e.preventDefault()
}
onMounted(() => {
  window.addEventListener('keydown', shortcut)
  for (const type of ['gesturestart', 'touchmove'])
    document.addEventListener(type, preventZoom, { passive: false })
})
onUnmounted(() => {
  window.removeEventListener('keydown', shortcut)
  for (const type of ['gesturestart', 'touchmove'])
    document.removeEventListener(type, preventZoom)
})
</script>
<template>
  <div class="studio">
    <header @click.capture="releasePointerFocus">
      <div class="bar">
        <h1 class="brand" aria-label="TurnTable 在线随机转盘">
          <img src="/spinner.svg" alt="" />TurnTable<small class="desktop"
            >随机转盘</small
          >
        </h1>
        <nav>
          <button
            v-for="c in quick"
            :key="c.id"
            :disabled="busy"
            :class="{ primary: c.id === active }"
            :title="c.name"
            @click="select(c)"
          >
            <span>{{ c.name }}</span>
          </button>
        </nav>
        <div class="actions">
          <button class="pill" :disabled="busy" @click="manage">
            <i aria-hidden="true" class="mdi mdi-tune desktop"></i
            ><span class="desktop"
              >{{ categories.length > 4 ? '更多 · ' : '' }}管理分类 ({{
                categories.length
              }})</span
            ><span class="mobile">{{ current?.name || '管理分类' }}</span
            ><i aria-hidden="true" class="mobile mdi mdi-chevron-down"></i>
          </button>
          <button
            class="primary"
            :disabled="busy"
            aria-label="新建转盘"
            @click="edit()"
          >
            <i aria-hidden="true" class="mdi mdi-plus"></i
            ><span class="desktop">新建转盘</span>
          </button>
        </div>
      </div>
    </header>
    <p v-if="warning" role="alert">{{ warning }}</p>
    <main v-if="current" class="stage">
      <div
        class="mobile card between banner"
        :class="{ won: winner >= 0 }"
        aria-live="polite"
      >
        <div>
          <small>{{
            winner >= 0
              ? '抽取结果 · ' + items[winner].percent + '%'
              : (busy ? '正在抽取' : '准备就绪') +
                ' · ' +
                items.length +
                ' 个选项'
          }}</small>
          <h2>
            {{
              winner >= 0
                ? items[winner].label
                : busy
                  ? '转盘旋转中…'
                  : '点击下方按钮开始抽取'
            }}
          </h2>
        </div>
        <button
          :disabled="busy"
          aria-label="编辑当前转盘"
          @click="edit(current)"
        >
          <i aria-hidden="true" class="mdi mdi-pencil-outline"></i>
        </button>
      </div>
      <section class="play">
        <div class="scene desktop">
          <b></b>当前场景：<strong>{{ current.name }}</strong>
        </div>
        <WheelPanel
          v-if="valid(items.length)"
          :key="JSON.stringify(current)"
          ref="wheel"
          :items="items"
          :winner="winner"
          :busy="busy"
          @start="spin"
          @finish="finish"
        />
        <p v-else role="alert">请编辑此转盘，保留 2–100 个选项。</p>
        <div>
          <button
            class="primary spin"
            :disabled="busy || !valid(items.length)"
            @click="spin"
          >
            <i
              aria-hidden="true"
              class="mdi"
              :class="
                busy
                  ? 'mdi-loading mdi-spin'
                  : winner >= 0
                    ? 'mdi-refresh'
                    : 'mdi-play'
              "
            ></i
            >{{ busy ? '抽取中…' : winner >= 0 ? '再抽一次' : '开始抽取' }}
          </button>
          <small class="desktop">点击按钮或按空格键（Space）立即开始</small>
        </div>
      </section>
      <aside>
        <article class="card result desktop" v-if="winner >= 0" role="status">
          <div class="between">
            <h2>
              <i aria-hidden="true" class="mdi mdi-party-popper"></i>
              最终抽取结果
            </h2>
            <mark>已选中</mark>
          </div>
          <div class="winner">{{ items[winner].label }}</div>
          <p>
            来自「{{ current.name }}」· 扇区中奖概率
            {{ items[winner].percent }}%
          </p>
          <div class="actions">
            <button class="primary" @click="spin">
              <i aria-hidden="true" class="mdi mdi-refresh"></i>再抽一次</button
            ><button @click="manage">
              <i aria-hidden="true" class="mdi mdi-swap-horizontal"></i>切换分类
            </button>
          </div>
        </article>
        <article class="card">
          <div class="between">
            <div>
              <h2>{{ winner >= 0 ? '概率分配明细' : '当前转盘选项' }}</h2>
              <small>重复选项独立占区，可提升出现概率</small>
            </div>
            <code>{{ items.length }} 项</code>
          </div>
          <OptionList
            v-if="valid(items.length)"
            :items="items"
            :winner="winner"
          />
          <footer class="between">
            <small>数据仅保存在当前浏览器</small
            ><button :disabled="busy" @click="edit(current)">
              <i aria-hidden="true" class="mdi mdi-pencil-outline"></i
              >编辑此转盘
            </button>
          </footer>
        </article>
      </aside>
    </main>
    <section v-else class="card empty">
      <i aria-hidden="true" class="mdi mdi-dice-multiple-outline"></i>
      <h2>还没有转盘</h2>
      <p>创建一个分类，或者恢复默认转盘开始抽取。</p>
      <button class="primary" @click="edit()">＋ 新建我的转盘</button
      ><button @click="restore">恢复默认分类</button>
    </section>

    <dialog
      ref="manager"
      class="manager"
      aria-label="全部分类管理"
      @click.self="manager.close()"
    >
      <section>
        <div class="between">
          <h2>全部分类管理</h2>
          <button aria-label="返回转盘" @click="manager.close()">
            <i aria-hidden="true" class="mdi mdi-close"></i>
          </button>
        </div>
        <div class="actions">
          <input
            v-model="query"
            type="search"
            placeholder="搜索分类名称"
            aria-label="搜索分类名称"
          /><button class="primary" @click="edit()">＋ 新建转盘</button>
        </div>
        <small>共保存 {{ categories.length }} 个决策分类</small>
        <p v-if="!matches.length">
          {{ categories.length ? '没有匹配的分类' : '还没有转盘' }}
        </p>
        <div
          v-for="c in matches"
          :key="c.id"
          class="entry"
          :class="{ chosen: c.id === active }"
        >
          <div>
            <strong>{{ c.name }}</strong>
            <em v-if="c.id === active">使用中</em
            ><small>{{ c.options.join(' · ') }}</small>
          </div>
          <div class="actions">
            <code>{{ c.options.length }} 项</code
            ><button v-if="c.id !== active" @click="select(c)">切换</button
            ><button @click="edit(c)">编辑</button
            ><button class="danger" @click="ask(c)">删除</button>
          </div>
        </div>
      </section>
    </dialog>

    <dialog
      ref="editor"
      aria-label="转盘编辑器"
      @close="draft = {}"
      @click.self="editor.close()"
    >
      <form @submit.prevent="save">
        <div class="between">
          <h2>{{ draft.id ? '编辑转盘 · ' + draft.original : '新建转盘' }}</h2>
          <button type="button" aria-label="关闭" @click="editor.close()">
            <i aria-hidden="true" class="mdi mdi-close"></i>
          </button>
        </div>
        <div class="columns">
          <div>
            <label
              >分类名称<input
                v-model="draft.name"
                placeholder="例如，今天吃什么"
            /></label>
            <p role="alert" v-if="nameError && (attempted || draft.name)">
              {{ nameError }}
            </p>
            <small v-else>唯一名称，用于在顶部切换栏快速识别</small>
            <label
              >选项列表（每行一项）<textarea
                rows="8"
                v-model="draft.text"
              ></textarea>
            </label>
            <p role="alert" v-if="!preview.length">
              当前有 {{ lines.length }} 个有效选项，每个分类需 2–100 项
            </p>
            <small v-else>{{ lines.length }} 个有效选项 · 最多 100 项</small>
            <small>支持粘贴多行文本 · 自动忽略空行 · 允许重复项</small>
          </div>
          <section class="preview">
            <strong>实时转盘预览</strong>
            <template v-if="preview.length"
              ><WheelPanel preview :items="preview" /><OptionList
                :items="preview"
            /></template>
            <p v-else>请填写 2–100 个有效选项后预览</p>
          </section>
        </div>
        <footer class="actions">
          <button
            v-if="draft.id"
            type="button"
            class="danger"
            @click="ask(categories.find((c) => c.id === draft.id))"
          >
            删除此分类</button
          ><button type="button" @click="editor.close()">取消编辑</button
          ><button class="primary">
            {{ draft.id ? '保存修改' : '保存转盘' }}
          </button>
        </footer>
      </form>
    </dialog>

    <dialog ref="confirmDialog" class="confirm" aria-label="确认删除分类">
      <section v-if="pending">
        <h2>删除「{{ pending.name }}」？</h2>
        <p>
          该分类及其
          {{ pending.options.length }} 个选项将从当前浏览器永久移除。{{
            pending.id === active
              ? categories.length > 1
                ? '将自动切换到其他分类。'
                : '删除后将没有可用转盘。'
              : ''
          }}
        </p>
        <div class="actions">
          <button autofocus @click="confirmDialog.close()">保留分类</button
          ><button class="red" @click="remove">确认删除</button>
        </div>
      </section>
    </dialog>
  </div>
</template>
