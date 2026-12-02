import { useEffect, useState } from 'react'
import './App.css'

const menu = [
  {
    name: 'Fried Chicken Burrito',
    emoji: '🌯',
    description: 'Crispy chicken wrapped up for the holidays.'
  },
  {
    name: 'Bulgogi Burrito',
    emoji: '🌯',
    description: 'Savory Korean-style marinated beef.'
  },
  {
    name: 'Gangjung Fried Chicken Burrito',
    emoji: '🌯',
    description: 'Sweet, spicy and crispy Korean fried chicken.'
  },
]

function App() {
  const [orders, setOrders] = useState([])
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [choice, setChoice] = useState('')
  const [notes, setNotes] = useState('')
  const [message, setMessage] = useState('')
  const [loadingOrders, setLoadingOrders] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [adminToken, setAdminToken] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [adminMessage, setAdminMessage] = useState('')

  // Load orders directly from MySQL through the API.
  useEffect(() => {
    let active = true

    async function loadOrders() {
      try {
        const response = await fetch('/api/orders')
        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.error || 'Unable to load orders.')
        }

        if (active) setOrders(data)
      } catch (error) {
        if (active) {
          setMessage(error.message || 'Unable to connect to the order server.')
        }
      } finally {
        if (active) setLoadingOrders(false)
      }
    }

    loadOrders()

    return () => {
      active = false
    }
  }, [])

  async function loginAdmin(e) {
    e.preventDefault()
    setAdminMessage('')

    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: adminPassword })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Admin login failed.')
      }

      setAdminToken(data.token)
      setAdminPassword('')
      setAdminMessage('Admin login successful.')
    } catch (error) {
      setAdminMessage(error.message)
    }
  }

  async function logoutAdmin() {
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` }
      })
    } finally {
      setAdminToken('')
      setAdminMessage('You have logged out.')
    }
  }

  async function exportOrders() {
    setAdminMessage('Preparing your CSV export...')

    try {
      const response = await fetch('/api/admin/export.csv', {
        headers: { Authorization: `Bearer ${adminToken}` }
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Export failed.')
      }

      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')

      link.href = url
      link.download = 'burrito-orders.csv'
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)

      setAdminMessage('Your order list has been downloaded.')
    } catch (error) {
      setAdminMessage(error.message)
    }
  }

  async function markOrderCompleted(id) {
    setAdminMessage('')
    try {
      const response = await fetch(`/api/admin/orders/${id}/complete`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` }
      })

      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not complete order.')

      setOrders(current => current.map(order =>
        order.id === id ? { ...order, completed: 1 } : order
      ))
      setAdminMessage(`Order #${id} marked completed.`)
    } catch (error) {
      setAdminMessage(error.message)
    }
  }

  async function finalizeAllOrders() {
    if (orders.length === 0 || orders.every(order => Number(order.completed))) {
      setAdminMessage('There are no pending orders to finalize.')
      return
    }

    const pendingCount = orders.filter(order => !Number(order.completed)).length
    if (!window.confirm(`Mark all ${pendingCount} pending orders as completed?`)) return

    setAdminMessage('')
    try {
      const response = await fetch('/api/admin/orders/finalize-all', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` }
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not finalize orders.')

      setOrders(current => current.map(order => ({ ...order, completed: 1 })))
      setAdminMessage(`${data.finalized} order${data.finalized === 1 ? '' : 's'} finalized.`)
    } catch (error) {
      setAdminMessage(error.message)
    }
  }

  async function deleteOrder(order) {
    const confirmed = window.confirm(
      `Delete order #${order.id} for ${order.name}? This cannot be undone.`
    )
    if (!confirmed) return

    setAdminMessage('')
    try {
      const response = await fetch(`/api/admin/orders/${order.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` }
      })

      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not delete order.')

      setOrders(current => current.filter(item => item.id !== order.id))
      setAdminMessage(`Order #${order.id} deleted.`)
    } catch (error) {
      setAdminMessage(error.message)
    }
  }

  const counts = menu.map(item => ({
    ...item,
    count: orders.filter(order => order.choice === item.name).length
  }))

  // Submit orders to the backend and save them in MySQL.
  async function submitOrder(e) {
    e.preventDefault()
    setMessage('')

    const first = firstName.trim()
    const last = lastName.trim()
    const fullName = `${first} ${last}`.replace(/\s+/g, ' ').trim()

    if (!first || !last) {
      setMessage('Please enter both your first and last name.')
      return
    }

    if (!choice) {
      setMessage('Please choose a burrito.')
      return
    }

    if (submitting || loadingOrders) return

    setSubmitting(true)

    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: fullName,
          choice,
          notes: notes.trim()
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Could not save your order.')
      }

      // Use the actual order returned by MySQL.
      setOrders(current => [...current, data])

      setFirstName('')
      setLastName('')
      setChoice('')
      setNotes('')
      setMessage(`Your burrito order has been saved! Order #${data.id}.`)

    } catch (error) {
      setMessage(error.message || 'Something went wrong. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="page">
      <header className="topbar">
        <div className="brand">
          <span className="brand-icon">🌯</span>
          <span>HOLIDAY BURRITO PARTY</span>
        </div>
        <span className="event-label">THE HOLIDAY EDITION</span>
      </header>

      <section style={{ maxWidth: '1100px', margin: '0 auto', padding: '12px 24px' }}>
        <details>
          <summary style={{ cursor: 'pointer', fontWeight: 700 }}>ADMIN</summary>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px', padding: '12px 0' }}>
            {adminToken ? (
              <>
                <strong>Admin access enabled</strong>
                <button type="button" className="submit-button" onClick={finalizeAllOrders}>
                  FINALIZE ALL ORDERS
                </button>
                <button type="button" className="submit-button" onClick={exportOrders}>
                  EXPORT ORDERS CSV
                </button>
                <button type="button" onClick={logoutAdmin}>
                  LOG OUT
                </button>
              </>
            ) : (
              <form onSubmit={loginAdmin} style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                <label htmlFor="adminPassword">ADMIN PASSWORD</label>
                <input
                  id="adminPassword"
                  type="password"
                  value={adminPassword}
                  onChange={e => setAdminPassword(e.target.value)}
                  placeholder="Enter admin password"
                  autoComplete="current-password"
                  required
                />
                <button type="submit">ADMIN LOGIN</button>
              </form>
            )}
          </div>
          {adminMessage && <p role="status">{adminMessage}</p>}
        </details>
      </section>

      <section className="hero">
        <div className="hero-content">
          <span className="eyebrow">GOOD FOOD. GOOD PEOPLE. GOOD TIMES.</span>
          <h1>Let's get this<br /><span>burrito party</span> started.</h1>
          <p>Choose your burrito, add your name, and you're on the list. It's that easy.</p>
          <a href="#order" className="hero-button">ORDER YOUR BURRITO ↓</a>
        </div>
        <div className="hero-art">
          <div className="art-circle">🌯</div>
          <span className="art-spark spark-one">🌯</span>
          <span className="art-spark spark-two">🌯</span>
          <span className="art-caption">MADE FOR<br />THE PARTY</span>
        </div>
      </section>

      <section className="content" id="order">
        <div className="section-heading">
          <div>
            <span className="eyebrow">THE MENU</span>
            <h2>Pick your burrito.</h2>
            <p>One burrito per person. Choose your favorite.</p>
          </div>
          <span className="menu-count">03 OPTIONS</span>
        </div>

        <form className="order-card" onSubmit={submitOrder}>
          <div className="menu-grid">
            {menu.map((item, index) => (
              <button
                type="button"
                key={item.name}
                className={`menu-item ${choice === item.name ? 'selected' : ''}`}
                onClick={() => setChoice(item.name)}
              >
                <span className="food-emoji">{item.emoji}</span>
                <span className="food-number">0{index + 1}</span>
                <strong>{item.name}</strong>
                <span className="food-description">{item.description}</span>
                <span className="choose-label">
                  {choice === item.name ? '✓ SELECTED' : 'SELECT BURRITO'}
                </span>
              </button>
            ))}
          </div>

          <div className="form-divider" />

          <div className="form-fields">
            <div className="field">
              <label htmlFor="firstName">FIRST NAME *</label>
              <input
                id="firstName"
                value={firstName}
                onChange={e => setFirstName(e.target.value)}
                placeholder="Enter your first name"
                maxLength={40}
                autoComplete="given-name"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="lastName">LAST NAME *</label>
              <input
                id="lastName"
                value={lastName}
                onChange={e => setLastName(e.target.value)}
                placeholder="Enter your last name"
                maxLength={40}
                autoComplete="family-name"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="notes">SPECIAL INSTRUCTIONS / ALLERGIES</label>
              <textarea
                id="notes"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Anything we should know? (Optional)"
                rows={3}
                maxLength={500}
              />
            </div>
          </div>

          {message && <div className="message" role="status">{message}</div>}

          <button
            className="submit-button"
            type="submit"
            disabled={submitting || loadingOrders}
          >
            {loadingOrders
              ? 'LOADING ORDERS...'
              : submitting
                ? 'SAVING YOUR ORDER...'
                : 'ADD MY ORDER →'}
          </button>

          <p className="form-footnote">ONE PERSON · ONE BURRITO · ONE GREAT PARTY</p>
        </form>

        <section className="roster">
          <div className="section-heading">
            <div>
              <span className="eyebrow">THE GUEST LIST</span>
              <h2>Who's eating?</h2>
              <p>Here's who's already on the burrito list.</p>
            </div>
            <div className="total-count">
              <strong>{orders.length}</strong>
              <span>ORDERS</span>
            </div>
          </div>

          <div className="count-grid">
            {counts.map(item => (
              <div className="count-card" key={item.name}>
                <span>{item.emoji}</span>
                <strong>{item.count}</strong>
                <small>{item.name}</small>
              </div>
            ))}
          </div>

          <div className="roster-list">
            <div className="roster-header">
              <strong>ORDER ROSTER</strong>
              <span>{orders.length} PEOPLE</span>
            </div>

            {loadingOrders ? (
              <p className="empty-state">Loading guest list...</p>
            ) : orders.length === 0 ? (
              <p className="empty-state">No orders yet. Be the first!</p>
            ) : (
              orders.map((order, index) => (
                <div className="roster-row" key={order.id}>
                  <span className="roster-index">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <strong>{order.name}</strong>
                  <span className="roster-choice">{order.choice}</span>
                  <span>{Number(order.completed) ? 'COMPLETED' : 'PENDING'}</span>
                  {order.notes && (
                    <span className="roster-notes">NOTE: {order.notes}</span>
                  )}
                  {adminToken && (
                    <>
                      {!Number(order.completed) && (
                        <button type="button" onClick={() => markOrderCompleted(order.id)}>
                          MARK COMPLETED
                        </button>
                      )}
                      <button className="delete-button" type="button" onClick={() => deleteOrder(order)}>
                        DELETE
                      </button>
                    </>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </section>

      <footer>
        <span>🌯 HOLIDAY BURRITO PARTY</span>
        <span>GOOD FOOD BRINGS US TOGETHER.</span>
      </footer>
    </main>
  )
}

export default App
