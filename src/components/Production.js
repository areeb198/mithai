import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
const { ipcRenderer } = window.require('electron');

function Production() {
  const [productions, setProductions] = useState([]);
  const [products, setProducts] = useState([]);
  const [dateFilter, setDateFilter] = useState(new Date().toISOString().split('T')[0]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ product_id: '', date: new Date().toISOString().split('T')[0], quantity_planned: '', quantity_produced: '', ingredients_used: '', status: 'planned', notes: '' });

  useEffect(() => { loadAll(); }, [dateFilter]);

  const loadAll = async () => {
    const [p, prod] = await Promise.all([
      ipcRenderer.invoke('getActiveProducts'),
      ipcRenderer.invoke('getProduction', dateFilter)
    ]);
    setProducts(p);
    setProductions(prod);
  };

  const handleSave = async () => {
    if (!form.product_id) { toast.error('Select product'); return; }
    const data = {
      ...form,
      product_id: parseInt(form.product_id),
      quantity_planned: parseFloat(form.quantity_planned) || 0,
      quantity_produced: parseFloat(form.quantity_produced) || 0
    };
    await ipcRenderer.invoke('addProduction', data);
    toast.success('Production added');
    setShowModal(false);
    setForm({ product_id: '', date: new Date().toISOString().split('T')[0], quantity_planned: '', quantity_produced: '', ingredients_used: '', status: 'planned', notes: '' });
    loadAll();
  };

  const updateStatus = async (id, data) => {
    await ipcRenderer.invoke('updateProduction', { ...data, id });
    toast.success('Updated');
    loadAll();
  };

  const statusColors = { planned: 'badge-pending', 'in-progress': 'badge-confirmed', completed: 'badge-completed' };

  return (
    <div>
      <div className="page-header">
        <h1>Production Management</h1>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <input className="form-control" type="date" value={dateFilter} onChange={e => setDateFilter(e.target.value)} style={{ width: 180 }} />
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>+ Add Production</button>
        </div>
      </div>

      <div className="card">
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Date</th>
                <th>Planned</th>
                <th>Produced</th>
                <th>Status</th>
                <th>Notes</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {productions.map(p => (
                <tr key={p.id}>
                  <td style={{ fontWeight: 600 }}>{p.product_name}</td>
                  <td>{p.date}</td>
                  <td>{p.quantity_planned} kg</td>
                  <td>{p.quantity_produced} kg</td>
                  <td><span className={`badge ${statusColors[p.status]}`}>{p.status}</span></td>
                  <td>{p.notes || '-'}</td>
                  <td>
                    {p.status !== 'completed' && (
                      <button className="btn btn-sm btn-success" onClick={() => updateStatus(p.id, { quantity_produced: p.quantity_produced, ingredients_used: p.ingredients_used, status: 'completed', notes: p.notes })}>Complete</button>
                    )}
                  </td>
                </tr>
              ))}
              {productions.length === 0 && (
                <tr><td colSpan="7" style={{ textAlign: 'center', padding: 30, color: '#999' }}>No production records for this date</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay">
          <div className="modal" style={{ maxWidth: 550 }}>
            <div className="modal-header">
              <h2>Add Production</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>&times;</button>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Product *</label>
                <select className="form-control" value={form.product_id} onChange={e => setForm({ ...form, product_id: e.target.value })}>
                  <option value="">Select Product</option>
                  {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Date</label>
                <input className="form-control" type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} />
              </div>
            </div>
            <div className="form-row-3">
              <div className="form-group">
                <label>Planned (kg)</label>
                <input className="form-control" type="number" step="0.1" value={form.quantity_planned} onChange={e => setForm({ ...form, quantity_planned: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Produced (kg)</label>
                <input className="form-control" type="number" step="0.1" value={form.quantity_produced} onChange={e => setForm({ ...form, quantity_produced: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Status</label>
                <select className="form-control" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                  <option value="planned">Planned</option>
                  <option value="in-progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
            </div>
            <div className="form-group">
              <label>Ingredients Used</label>
              <input className="form-control" value={form.ingredients_used} onChange={e => setForm({ ...form, ingredients_used: e.target.value })} placeholder="Sugar 5kg, Ghee 2kg..." />
            </div>
            <div className="form-group">
              <label>Notes</label>
              <input className="form-control" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSave}>Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Production;
