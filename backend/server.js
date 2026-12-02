import express from 'express'
import mysql from 'mysql2/promise'
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto'

const app = express()
const PORT = 3000

app.use(express.json())

const adminSessions = new Map()
const SESSION_DURATION = 8 * 60 * 60 * 1000

function requireAdmin(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '')
  const expiresAt = adminSessions.get(token)

  if (!token || !expiresAt || expiresAt < Date.now()) {
    return res.status(401).json({ error: 'Admin login required.' })
  }
  next()
}

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'mysql',
  user: process.env.DB_USER || 'burrito',
  password: process.env.DB_PASSWORD,
  allowPublicKeyRetrieval: true,
  database: process.env.DB_NAME || 'burrito_party',
  waitForConnections: true,
  connectionLimit: 10
})

const menu = [
  'Fried Chicken Burrito',
  'Bulgogi Burrito',
  'Gangjung Fried Chicken Burrito'
]

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1')
    res.json({ status: 'ok', database: 'connected' })
  } catch (error) {
    res.status(503).json({ status: 'error', database: 'unavailable' })
  }
})

app.get('/api/orders', async (req, res) => {
  try {
    const [orders] = await pool.query(
      'SELECT id, name, choice, notes, completed, edit_code_hash IS NOT NULL AS editable FROM orders ORDER BY id ASC'
    )
    res.json(orders)
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: 'Could not retrieve orders.' })
  }
})

app.post('/api/orders', async (req, res) => {
  const name = String(req.body.name || '').trim().toUpperCase()
  const choice = String(req.body.choice || '').trim()
  const notes = String(req.body.notes || '').trim()

  if (!name || name.length > 80 || !menu.includes(choice) || notes.length > 500) {
    return res.status(400).json({ error: 'Please provide a valid name, burrito choice, and notes.' })
  }

  const editCode = randomBytes(4).toString('hex')
  const editCodeHash = createHash('sha256').update(editCode).digest('hex')

  try {
    const [result] = await pool.query(
      'INSERT INTO orders (name, choice, notes, edit_code_hash) VALUES (?, ?, ?, ?)',
      [name, choice, notes, editCodeHash]
    )

    res.status(201).json({
      id: result.insertId,
      name,
      choice,
      notes,
      completed: false,
      editable: true,
      editCode
    })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'An order already exists under that name. Please contact the organizer if you need a change.'
      })
    }

    console.error(error)
    res.status(500).json({ error: 'Could not save your order.' })
  }
})


app.post('/api/orders/:id/verify', async (req, res) => {
  const id = Number(req.params.id)
  const editCode = String(req.body.editCode || '').trim()

  if (!Number.isInteger(id) || id < 1 || !editCode) {
    return res.status(400).json({ error: 'Please provide a valid order and edit code.' })
  }

  try {
    const [rows] = await pool.query(
      'SELECT id, name, choice, notes, edit_code_hash, completed FROM orders WHERE id = ?',
      [id]
    )

    if (!rows.length) {
      return res.status(404).json({ error: 'Order not found.' })
    }

    const order = rows[0]

    if (order.completed) {
      return res.status(403).json({ error: 'This order is completed and can no longer be edited.' })
    }

    if (!order.edit_code_hash) {
      return res.status(403).json({ error: 'This older order has no edit code. Please contact the organizer.' })
    }

    const suppliedHash = createHash('sha256').update(editCode).digest()
    const storedHash = Buffer.from(order.edit_code_hash, 'hex')

    if (suppliedHash.length !== storedHash.length ||
        !timingSafeEqual(suppliedHash, storedHash)) {
      return res.status(401).json({ error: 'Incorrect edit code.' })
    }

    res.json({
      id: order.id,
      name: order.name,
      choice: order.choice,
      notes: order.notes,
      completed: Boolean(order.completed)
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: 'Could not verify your edit code.' })
  }
})


app.put('/api/orders/:id', async (req, res) => {
  const id = Number(req.params.id)
  const editCode = String(req.body.editCode || '').trim()
  const name = String(req.body.name || '').trim().toUpperCase()
  const choice = String(req.body.choice || '').trim()
  const notes = String(req.body.notes || '').trim()

  if (!Number.isInteger(id) || id < 1 || !editCode ||
      !name || name.length > 80 || !menu.includes(choice) ||
      notes.length > 500) {
    return res.status(400).json({ error: 'Please provide valid order details and edit code.' })
  }

  try {
    const [rows] = await pool.query(
      'SELECT id, edit_code_hash, completed FROM orders WHERE id = ?',
      [id]
    )

    if (!rows.length) {
      return res.status(404).json({ error: 'Order not found.' })
    }

    const order = rows[0]

    if (order.completed) {
      return res.status(403).json({ error: 'This order is completed and can no longer be edited.' })
    }

    if (!order.edit_code_hash) {
      return res.status(403).json({ error: 'This older order has no edit code. Please contact the organizer.' })
    }

    const suppliedHash = createHash('sha256').update(editCode).digest()
    const storedHash = Buffer.from(order.edit_code_hash, 'hex')

    if (suppliedHash.length !== storedHash.length ||
        !timingSafeEqual(suppliedHash, storedHash)) {
      return res.status(401).json({ error: 'Incorrect edit code.' })
    }

    const [result] = await pool.query(
      'UPDATE orders SET name = ?, choice = ?, notes = ? WHERE id = ? AND completed = 0',
      [name, choice, notes, id]
    )

    if (!result.affectedRows) {
      return res.status(403).json({ error: 'This order is completed and can no longer be edited.' })
    }

    res.json({ id, name, choice, notes, completed: false, editable: true })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Another order already uses that name.' })
    }
    console.error(error)
    res.status(500).json({ error: 'Could not update your order.' })
  }
})


app.post('/api/admin/login', (req, res) => {
  const supplied = String(req.body.password || '')
  const expected = process.env.ADMIN_PASSWORD || ''

  if (!expected) {
    return res.status(503).json({ error: 'Admin password is not configured.' })
  }

  const a = Buffer.from(supplied)
  const b = Buffer.from(expected)

  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return res.status(401).json({ error: 'Incorrect admin password.' })
  }

  const token = randomBytes(32).toString('hex')
  adminSessions.set(token, Date.now() + SESSION_DURATION)
  res.json({ token, expiresIn: SESSION_DURATION })
})

app.post('/api/admin/logout', requireAdmin, (req, res) => {
  const token = req.headers.authorization.replace(/^Bearer\s+/i, '')
  adminSessions.delete(token)
  res.json({ success: true })
})


app.post('/api/admin/orders/:id/complete', requireAdmin, async (req, res) => {
  const id = Number(req.params.id)

  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ error: 'Invalid order ID.' })
  }

  try {
    const [result] = await pool.query(
      'UPDATE orders SET completed = 1 WHERE id = ?',
      [id]
    )

    if (!result.affectedRows) {
      const [rows] = await pool.query('SELECT id FROM orders WHERE id = ?', [id])
      if (!rows.length) return res.status(404).json({ error: 'Order not found.' })
    }

    res.json({ success: true, id, completed: true })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: 'Could not complete order.' })
  }
})

app.get('/api/admin/export.csv', requireAdmin, async (req, res) => {
  try {
    const [orders] = await pool.query(
      'SELECT id, name, choice, notes, completed FROM orders ORDER BY id ASC'
    )

    const escapeCsv = value =>
      '"' + String(value ?? '').replace(/"/g, '""') + '"'

    const rows = [
      ['Order ID', 'Name', 'Burrito', 'Special Instructions'],
      ...orders.map(order => [order.id, order.name, order.choice, order.notes])
    ]

    const csv = rows.map(row => row.map(escapeCsv).join(',')).join('\r\n')

    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', 'attachment; filename="burrito-orders.csv"')
    res.send('\uFEFF' + csv)
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: 'Could not export orders.' })
  }
})

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Holiday Burrito API listening on port ${PORT}`)
})
