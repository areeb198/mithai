import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
const { ipcRenderer } = window.require('electron');

const EVENT_TYPES = [
  { value: 'eid', label: 'Eid Booking' },
  { value: 'shadi_mehndi', label: 'Shadi - Mehndi' },
  { value: 'shadi_baraat', label: 'Shadi - Baraat' },
  { value: 'shadi_walima', label: 'Shadi - Walima' },
  { value: 'mehfil', label: 'Mehfil / Party' },
  { value: 'corporate', label: 'Corporate Order' },
  { value: 'custom', label: 'Custom Order' }
];

const STATUS_COLORS = { pending: 'badge-pending', confirmed: 'badge-confirmed', completed: 'badge-completed', cancelled: 'badge-cancelled' };

function Bookings() {
  const [bookings, setBookings] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [showModal, setShowModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [form, setForm] = useState({
    customer_id: '', event_type: 'eid', event_date: '', event_time: '',
    delivery_time: '', special_instructions: '', advance_payment: 0, total_amount: 0
  });
  const [bookingItems, setBookingItems] = useState([]);

  useEffect(() => { loadAll(); }, [statusFilter]);

  const loadAll = async () => {
    const [b, c, p] = await Promise.all([
      ipcRenderer.invoke('getBookings', statusFilter),
      ipcRenderer.invoke('getCustomers'),
      ipcRenderer.invoke('getActiveProducts')
    ]);
    setBookings(b);
    setCustomers(c);
    setProducts(p);
  };

  const openAdd = () => {
    setForm({ customer_id: '', event_type: 'eid', event_date: '', event_time: '', delivery_time: '', special_instructions: '', advance_payment: 0, total_amount: 0 });
    setBookingItems([]);
    setShowModal(true);
  };

  const addBookingItem = () => {
    setBookingItems([...bookingItems, { product_id: '', quantity_kg: 0, quantity_pieces: 0, quantity_boxes: 0, unit_price: 0, total_price: 0 }]);
  };

  const updateBookingItem = (idx, field, value) => {
    setBookingItems(bookingItems.map((item, i) => {
      if (i !== idx) return item;
      const updated = { ...item, [field]: value };
      const product = products.find(p => p.id === parseInt(updated.product_id));
      if (product) {
        updated.unit_price = product.per_kg_price || product.per_piece_price || 0;
        if (updated.quantity_kg > 0) updated.total_price = updated.quantity_kg * updated.unit_price;
        else if (updated.quantity_pieces > 0) updated.total_price = updated.quantity_pieces * updated.unit_price;
      }
      return updated;
    }));
  };

  const removeBookingItem = (idx) => {
    setBookingItems(bookingItems.filter((_, i) => i !== idx));
  };

  const totalAmount = bookingItems.reduce((sum, item) => sum + item.total_price, 0);

  const handleSave = async () => {
    if (!form.customer_id) { toast.error('Select customer'); return; }
    if (!form.event_date) { toast.error('Event date required'); return; }
    if (bookingItems.length === 0) { toast.error('Add at least one item'); return; }

    const data = {
      ...form,
      customer_id: parseInt(form.customer_id),
      total_amount: totalAmount,
      advance_payment: parseFloat(form.advance_payment) || 0,
      items_summary: bookingItems.map(i => {
        const p = products.find(pr => pr.id === parseInt(i.product_id));
        return p ? p.name : '';
      }).join(', '),
      total_quantity: `${bookingItems.reduce((s, i) => s + i.quantity_kg, 0)} kg`,
      items: bookingItems.filter(i => i.product_id).map(i => ({
        product_id: parseInt(i.product_id),
        quantity_kg: parseFloat(i.quantity_kg) || 0,
        quantity_pieces: parseInt(i.quantity_pieces) || 0,
        quantity_boxes: parseInt(i.quantity_boxes) || 0,
        unit_price: parseFloat(i.unit_price) || 0,
        total_price: parseFloat(i.total_price) || 0
      }))
    };
    await ipcRenderer.invoke('addBooking', data);
    toast.success('Booking created!');
    setShowModal(false);
    loadAll();
  };

  const viewBooking = async (id) => {
    const booking = await ipcRenderer.invoke('getBookingById', id);
    setSelectedBooking(booking);
    setShowDetailModal(true);
  };

  const updateStatus = async (id, status) => {
    await ipcRenderer.invoke('updateBookingStatus', id, status);
    toast.success(`Booking ${status}`);
    loadAll();
    setShowDetailModal(false);
  };

  const addPayment = async (id) => {
    const amount = prompt('Enter payment amount:');
    if (amount && parseFloat(amount) > 0) {
      await ipcRenderer.invoke('updateBookingPayment', id, parseFloat(amount));
      toast.success('Payment recorded');
      viewBooking(id);
      loadAll();
    }
  };

  const deleteBooking = async (id) => {
    if (window.confirm('Delete this booking?')) {
      await ipcRenderer.invoke('deleteBooking', id);
      toast.success('Booking deleted');
      setShowDetailModal(false);
      loadAll();
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>Festive Advance Bookings</h1>
        <button className="btn btn-primary" onClick={openAdd}>+ New Booking</button>
      </div>

      <div className="card">
        <div className="filter-tabs" style={{ marginBottom: 15 }}>
          {['all', 'pending', 'confirmed', 'completed', 'cancelled'].map(s => (
            <button key={s} className={`filter-tab ${statusFilter === s ? 'active' : ''}`} onClick={() => setStatusFilter(s)}>
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Customer</th>
                <th>Event</th>
                <th>Event Date</th>
                <th>Items</th>
                <th>Total</th>
                <th>Advance</th>
                <th>Balance</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map(b => (
                <tr key={b.id}>
                  <td>#{b.id}</td>
                  <td style={{ fontWeight: 600 }}>{b.customer_name || 'Walk-in'}</td>
                  <td>{EVENT_TYPES.find(e => e.value === b.event_type)?.label || b.event_type}</td>
                  <td>{b.event_date}</td>
                  <td style={{ maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.items_summary}</td>
                  <td style={{ fontWeight: 600 }}>Rs. {b.total_amount}</td>
                  <td style={{ color: '#28a745' }}>Rs. {b.advance_payment}</td>
                  <td style={{ color: '#dc3545' }}>Rs. {b.total_amount - b.advance_payment}</td>
                  <td><span className={`badge ${STATUS_COLORS[b.status]}`}>{b.status}</span></td>
                  <td>
                    <button className="btn btn-sm btn-secondary" onClick={() => viewBooking(b.id)}>View</button>
                  </td>
                </tr>
              ))}
              {bookings.length === 0 && (
                <tr><td colSpan="10" style={{ textAlign: 'center', padding: 30, color: '#999' }}>No bookings found</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay">
          <div className="modal" style={{ maxWidth: 700 }}>
            <div className="modal-header">
              <h2>New Booking</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>&times;</button>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Customer *</label>
                <select className="form-control" value={form.customer_id} onChange={e => setForm({ ...form, customer_id: e.target.value })}>
                  <option value="">Select Customer</option>
                  {customers.map(c => <option key={c.id} value={c.id}>{c.name} - {c.phone}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Event Type *</label>
                <select className="form-control" value={form.event_type} onChange={e => setForm({ ...form, event_type: e.target.value })}>
                  {EVENT_TYPES.map(e => <option key={e.value} value={e.value}>{e.label}</option>)}
                </select>
              </div>
            </div>

            <div className="form-row-3">
              <div className="form-group">
                <label>Event Date *</label>
                <input className="form-control" type="date" value={form.event_date} onChange={e => setForm({ ...form, event_date: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Event Time</label>
                <input className="form-control" type="time" value={form.event_time} onChange={e => setForm({ ...form, event_time: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Delivery Time</label>
                <input className="form-control" type="time" value={form.delivery_time} onChange={e => setForm({ ...form, delivery_time: e.target.value })} />
              </div>
            </div>

            <div className="card" style={{ padding: 15, marginBottom: 15 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <h3 style={{ fontSize: 14 }}>Items</h3>
                <button className="btn btn-sm btn-primary" onClick={addBookingItem}>+ Add Item</button>
              </div>
              {bookingItems.map((item, idx) => (
                <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr 1fr auto', gap: 8, marginBottom: 8, alignItems: 'end' }}>
                  <div>
                    <label style={{ fontSize: 11 }}>Product</label>
                    <select className="form-control" value={item.product_id} onChange={e => updateBookingItem(idx, 'product_id', e.target.value)}>
                      <option value="">Select</option>
                      {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: 11 }}>Kg</label>
                    <input className="form-control" type="number" step="0.1" value={item.quantity_kg} onChange={e => updateBookingItem(idx, 'quantity_kg', parseFloat(e.target.value) || 0)} />
                  </div>
                  <div>
                    <label style={{ fontSize: 11 }}>Pieces</label>
                    <input className="form-control" type="number" value={item.quantity_pieces} onChange={e => updateBookingItem(idx, 'quantity_pieces', parseInt(e.target.value) || 0)} />
                  </div>
                  <div>
                    <label style={{ fontSize: 11 }}>Boxes</label>
                    <input className="form-control" type="number" value={item.quantity_boxes} onChange={e => updateBookingItem(idx, 'quantity_boxes', parseInt(e.target.value) || 0)} />
                  </div>
                  <div>
                    <label style={{ fontSize: 11 }}>Unit Price</label>
                    <input className="form-control" type="number" value={item.unit_price} onChange={e => updateBookingItem(idx, 'unit_price', parseFloat(e.target.value) || 0)} />
                  </div>
                  <div>
                    <label style={{ fontSize: 11 }}>Total</label>
                    <input className="form-control" value={(Number(item.total_price) || 0).toFixed(0)} readOnly />
                  </div>
                  <button className="btn btn-sm btn-danger" onClick={() => removeBookingItem(idx)}>&times;</button>
                </div>
              ))}
              {bookingItems.length > 0 && (
                <div style={{ textAlign: 'right', fontWeight: 700, fontSize: 16, color: '#f39c12', marginTop: 10 }}>
                  Total: Rs. {totalAmount.toFixed(0)}
                </div>
              )}
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Advance Payment (Rs.)</label>
                <input className="form-control" type="number" value={form.advance_payment} onChange={e => setForm({ ...form, advance_payment: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Special Instructions</label>
                <input className="form-control" value={form.special_instructions} onChange={e => setForm({ ...form, special_instructions: e.target.value })} placeholder="Special instructions..." />
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSave}>Create Booking</button>
            </div>
          </div>
        </div>
      )}

      {showDetailModal && selectedBooking && (
        <div className="modal-overlay">
          <div className="modal" style={{ maxWidth: 600 }}>
            <div className="modal-header">
              <h2>Booking #{selectedBooking.id}</h2>
              <button className="modal-close" onClick={() => setShowDetailModal(false)}>&times;</button>
            </div>
            <div style={{ marginBottom: 15 }}>
              <p><strong>Customer:</strong> {selectedBooking.customer_name}</p>
              <p><strong>Phone:</strong> {selectedBooking.customer_phone}</p>
              <p><strong>Event:</strong> {EVENT_TYPES.find(e => e.value === selectedBooking.event_type)?.label}</p>
              <p><strong>Date:</strong> {selectedBooking.event_date}</p>
              <p><strong>Time:</strong> {selectedBooking.event_time || '-'}</p>
              <p><strong>Delivery:</strong> {selectedBooking.delivery_time || '-'}</p>
              {selectedBooking.special_instructions && <p><strong>Notes:</strong> {selectedBooking.special_instructions}</p>}
            </div>

            {selectedBooking.items && selectedBooking.items.length > 0 && (
              <table style={{ marginBottom: 15 }}>
                <thead>
                  <tr><th>Item</th><th>Kg</th><th>Pieces</th><th>Price</th><th>Total</th></tr>
                </thead>
                <tbody>
                  {selectedBooking.items.map((item, idx) => (
                    <tr key={idx}>
                      <td>{item.product_name}</td>
                      <td>{item.quantity_kg}</td>
                      <td>{item.quantity_pieces}</td>
                      <td>Rs. {item.unit_price}</td>
                      <td>Rs. {item.total_price}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div style={{ padding: 15, background: '#f8f9fa', borderRadius: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}><span>Total Amount:</span><strong>Rs. {selectedBooking.total_amount}</strong></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}><span>Advance Paid:</span><strong style={{ color: '#28a745' }}>Rs. {selectedBooking.advance_payment}</strong></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Balance:</span><strong style={{ color: '#dc3545' }}>Rs. {selectedBooking.total_amount - selectedBooking.advance_payment}</strong></div>
            </div>

            <div className="modal-footer">
              <button className="btn btn-danger btn-sm" onClick={() => deleteBooking(selectedBooking.id)}>Delete</button>
              <div style={{ flex: 1 }} />
              {selectedBooking.status === 'pending' && (
                <>
                  <button className="btn btn-success btn-sm" onClick={() => updateStatus(selectedBooking.id, 'confirmed')}>Confirm</button>
                  <button className="btn btn-primary btn-sm" onClick={() => addPayment(selectedBooking.id)}>Add Payment</button>
                </>
              )}
              {selectedBooking.status === 'confirmed' && (
                <button className="btn btn-success btn-sm" onClick={() => updateStatus(selectedBooking.id, 'completed')}>Complete</button>
              )}
              {selectedBooking.status !== 'cancelled' && selectedBooking.status !== 'completed' && (
                <button className="btn btn-secondary btn-sm" onClick={() => updateStatus(selectedBooking.id, 'cancelled')}>Cancel</button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Bookings;
