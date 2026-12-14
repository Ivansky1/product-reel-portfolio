'use strict'
const examples = [
  ['S-101', 'mia@example.com', 'KIT-01', '2026-12-10T09:10:00Z', 1900],
  ['S-102', 'leo@example.com', 'PACK-02', '2026-12-10T11:04:00Z', 3400],
  ['S-103', 'mia@example.com', 'PACK-02', '2026-12-11T13:22:00Z', 3400],
  ['S-104', 'ava@example.com', 'KIT-01', '2026-12-12T15:40:00Z', 1900]
].map(([sale_id, email, product_id, sale_timestamp, price]) =>
  ({ sale_id, email, product_id, sale_timestamp, price, currency: 'usd', refunded: false }))

function ledger() {
  const rows = new Map()
  const orders = new Map()
  function reset() {
    rows.clear()
    orders.clear()
    for (const sale of examples.slice(0, 3)) orders.set(sale.sale_id, { ...sale })
  }
  function sync() {
    let created = 0, updated = 0, unchanged = 0
    for (const [id, sale] of orders) {
      const current = rows.get(id)
      if (!current) created++
      else if (Object.keys(sale).some(k => current[k] !== sale[k])) updated++
      else { unchanged++; continue }
      rows.set(id, { ...sale })
    }
    return { created, updated, unchanged }
  }
  function refund() {
    const sale = orders.get('S-102')
    sale.refunded = true
    if (rows.has(sale.sale_id)) rows.set(sale.sale_id, { ...sale })
  }
  function miss() { orders.set('S-104', { ...examples[3] }) }
  function total() {
    return [...rows.values()].reduce((sum, s) => sum + (s.refunded ? 0 : s.price), 0)
  }
  reset()
  return { rows, orders, reset, sync, refund, miss, total }
}

if (typeof document === 'undefined') module.exports = ledger
else {
  const el = id => document.getElementById(id)
  const state = ledger()
  const money = n => new Intl.NumberFormat('en-US', {style:'currency',currency:'USD'}).format(n / 100)
  const titles = Array.from(document.querySelectorAll('th'), th => th.textContent)
  const cells = s => [s.sale_id, s.email, s.product_id, s.sale_timestamp.slice(0,16).replace('T',' '),
                       money(s.price), s.refunded ? 'Refunded' : 'Paid']
  function paint(message) {
    const gap = state.orders.size - state.rows.size
    el('status').textContent = message
    el('summary').replaceChildren()
    for (const text of [state.rows.size+' rows', gap ? gap+' missing' : 'All IDs matched', money(state.total())+' after refunds']) {
      const item = document.createElement('span')
      item.textContent = text
      el('summary').append(item)
    }
    el('rows').replaceChildren()
    for (const s of state.rows.values()) {
      const tr = el('rows').insertRow()
      cells(s).forEach((value,i) => {
        const td = tr.insertCell()
        td.dataset.title = titles[i]
        if (i !== 5) { td.textContent = value; return }
        const badge = document.createElement('span')
        badge.textContent = value
        if (s.refunded) badge.className = 'refund'
        td.append(badge)
      })
    }
    el('source').textContent = JSON.stringify([...state.orders.values()],null,2)
    el('miss').disabled = state.orders.has('S-104')
    el('refund').disabled = state.orders.get('S-102').refunded
  }
  function start() {
    state.reset()
    state.sync()
    paint('3 sales imported for 2 customers. Try “Replay import” to check for duplicates.')
  }
  function sync() {
    const result = state.sync()
    paint(result.created+' created, '+result.updated+' updated, '+result.unchanged+' unchanged. All sale IDs match.')
  }
  el('sync').onclick = sync
  el('repair').onclick = sync
  el('miss').onclick = () => { state.miss(); paint('S-104 reached the store but missed the ledger. Choose “Reconcile” to recover it.') }
  el('refund').onclick = () => { state.refund(); paint('S-102 now shows a full refund. The original amount is preserved and $34.00 is excluded from the total.') }
  el('clear').onclick = start
  el('csv').onclick = () => {
    const data = [titles,...Array.from(state.rows.values(), cells)]
    const csv = data.map(row => row.map(s => '"' + s.replaceAll('"','""') + '"').join(',')).join('\r\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], {type:'text/csv;charset=utf-8'}))
    a.download = 'sample-sales.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href),1000)
  }
  start()
}
