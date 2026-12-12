export const colors = [
  '#10B981',
  '#FBBF24',
  '#F97316',
  '#38BDF8',
  '#FB7185',
  '#84CC16',
  '#14B8A6',
  '#F59E0B',
]
export function sectors(options) {
  const n = options.length
  return options.map((label, i) => ({
    label,
    color: colors[i % colors.length],
    percent: Math.floor(100 / n) + Number(i < 100 % n),
  }))
}
export function draw(items) {
  let ticket = Math.floor(Math.random() * 100)
  return items.findIndex((item) => (ticket -= item.percent) < 0)
}
