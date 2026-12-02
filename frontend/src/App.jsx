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
  const [editingOrder, setEditingOrder] = useState(null)
  const [editCode, setEditCode] = useState('')
  const [editName, setEditName] = useState('')
  const [editChoice, setEditChoice] = useState('')
  const [editNotes, setEditNotes] = useState('')
  const [editMessage, setEditMessage] = useState('')
  const [verifyingEdit, setVerifyingEdit] = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)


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

  function openEditOrder(order) {
    setEditingOrder({ ...order, verified: false, saved: false })
    setEditCode('')
    setEditName('')
    setEditChoice('')
    setEditNotes('')
    setEditMessage('')
  }

  function closeEditOrder() {
    if (verifyingEdit || savingEdit) return
    setEditingOrder(null)
    setEditCode('')
    setEditMessage('')
  }

  async function verifyOrderEdit(e) {
    e.preventDefault()
    setEditMessage('')

    if (!editingOrder || !editCode.trim()) {
      setEditMessage('Enter the private edit code from your order confirmation.')
      return
    }

    setVerifyingEdit(true)
    try {
      const response = await fetch('/api/orders/' + editingOrder.id + '/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ editCode: editCode.trim() })
      })

      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not verify your edit code.')

      setEditName(data.name)
      setEditChoice(data.choice)
      setEditNotes(data.notes || '')
      setEditingOrder(current => current ? { ...current, verified: true } : current)
      setEditMessage('')
    } catch (error) {
      setEditMessage(error.message)
    } finally {
      setVerifyingEdit(false)
    }
  }

  async function saveOrderChanges(e) {
    e.preventDefault()
    setEditMessage('')

    if (!editingOrder || !editCode.trim() || !editName.trim() || !editChoice) {
      setEditMessage('Please enter a name and choose a burrito.')
      return
    }

    setSavingEdit(true)
    try {
      const response = await fetch('/api/orders/' + editingOrder.id, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          editCode: editCode.trim(),
          name: editName.trim(),
          choice: editChoice,
          notes: editNotes.trim()
        })
      })

      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not update order.')

      setOrders(current => current.map(order =>
        order.id === data.id ? { ...order, ...data } : order
      ))
      setEditingOrder(current => current ? { ...current, saved: true } : current)
      setEditCode('')
      setEditMessage('')
    } catch (error) {
      setEditMessage(error.message)
    } finally {
      setSavingEdit(false)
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
      setMessage(`Your burrito order has been saved! Order #${data.id}. YOUR PRIVATE EDIT CODE: ${data.editCode}. Save this code to edit your order later.`)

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

        {editingOrder && (
          <div className="edit-modal-backdrop">
            <section className="edit-modal" role="dialog" aria-modal="true" aria-labelledby="edit-dialog-title">
              <button
                className="edit-close"
                type="button"
                aria-label="Close edit dialog"
                onClick={closeEditOrder}
                disabled={verifyingEdit || savingEdit}
              >
                ×
              </button>

              <span className="eyebrow">CHANGE YOUR ORDER</span>
              <h2 id="edit-dialog-title">
                {editingOrder.saved ? 'Order updated.' : 'Edit your burrito.'}
              </h2>

              {editingOrder.saved ? (
                <>
                  <p>Your guest-list entry has been updated.</p>
                  <button className="submit-button" type="button" onClick={closeEditOrder}>
                    DONE
                  </button>
                </>
              ) : !editingOrder.verified ? (
                <>
                  <p>Order for <strong>{editingOrder.name}</strong> · {editingOrder.choice}</p>
                  <p>Enter the private edit code from your order confirmation.</p>
                  <form onSubmit={verifyOrderEdit}>
                    <div className="field">
                      <label htmlFor="editCode">PRIVATE EDIT CODE</label>
                      <input
                        id="editCode"
                        value={editCode}
                        onChange={e => setEditCode(e.target.value)}
                        placeholder="8-character code"
                        maxLength={8}
                        autoComplete="one-time-code"
                        required
                      />
                    </div>
                    {editMessage && <div className="message" role="status">{editMessage}</div>}
                    <div className="edit-modal-actions">
                      <button className="submit-button" type="submit" disabled={verifyingEdit}>
                        {verifyingEdit ? 'CHECKING CODE...' : 'CONTINUE'}
                      </button>
                      <button className="secondary-button" type="button" onClick={closeEditOrder}>
                        CANCEL
                      </button>
                    </div>
                  </form>
                </>
              ) : (
                <form onSubmit={saveOrderChanges}>
                  <div className="form-fields">
                    <div className="field">
                      <label htmlFor="editName">NAME *</label>
                      <input
                        id="editName"
                        value={editName}
                        onChange={e => setEditName(e.target.value)}
                        maxLength={80}
                        required
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="editChoice">BURRITO *</label>
                      <select id="editChoice" value={editChoice}
                        onChange={e => setEditChoice(e.target.value)} required>
                        <option value="">Choose a burrito</option>
                        {menu.map(item => (
                          <option key={item.name} value={item.name}>{item.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="editNotes">SPECIAL INSTRUCTIONS / ALLERGIES</label>
                      <textarea id="editNotes" value={editNotes}
                        onChange={e => setEditNotes(e.target.value)}
                        placeholder="Optional instructions" rows={3} maxLength={500} />
                    </div>
                  </div>

                  {editMessage && <div className="message" role="status">{editMessage}</div>}

                  <div className="edit-modal-actions">
                    <button className="submit-button" type="submit" disabled={savingEdit}>
                      {savingEdit ? 'SAVING CHANGES...' : 'SAVE CHANGES'}
                    </button>
                    <button className="secondary-button" type="button" onClick={closeEditOrder}>
                      CANCEL
                    </button>
                  </div>
                </form>
              )}
            </section>
          </div>
        )}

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
                  {!Number(order.completed) && Boolean(Number(order.editable)) && (
                    <button className="edit-button" type="button" onClick={() => openEditOrder(order)}>
                      EDIT
                    </button>
                  )}
                  {!Number(order.completed) && !Boolean(Number(order.editable)) && (
                    <span className="edit-unavailable">EDIT UNAVAILABLE</span>
                  )}
                  {adminToken && !Number(order.completed) && (
                    <button type="button" onClick={() => markOrderCompleted(order.id)}>
                      MARK COMPLETED
                    </button>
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
