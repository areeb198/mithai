import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
const { ipcRenderer } = window.require('electron');

function Ingredients() {
  const [ingredients, setIngredients] = useState([]);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', unit: 'kg', current_stock: '', min_stock: '', cost_per_unit: '' });

  useEffect(() => { loadIngredients(); }, []);

  const loadIngredients = async () => {
    const data = await ipcRenderer.invoke('getIngredients');
    setIngredients(data);
  };

  const filtered = ingredients.filter(i => {
    if (search && !i.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', unit: 'kg', current_stock: '', min_stock: '', cost_per_unit: '' });
    setShowModal(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({ name: item.name, unit: item.unit, current_stock: item.current_stock, min_stock: item.min_stock, cost_per_unit: item.cost_per_unit });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.name) { toast.error('Name required'); return; }
    const data = {
      ...form,
      current_stock: parseFloat(form.current_stock) || 0,
      min_stock: parseFloat(form.min_stock) || 0,
      cost_per_unit: parseFloat(form.cost_per_unit) || 0
    };
    if (editing) {
      await ipcRenderer.invoke('updateIngredient', { ...data, id: editing.id });
      toast.success('Updated');
    } else {
      await ipcRenderer.invoke('addIngredient', data);
      toast.success('Added');
    }
    setShowModal(false);
    loadIngredients();
  };

  const handleDelete = async (id) => {
    if (window.confirm('Delete?')) {
      await ipcRenderer.invoke('deleteIngredient', id);
      toast.success('Deleted');
      loadIngredients();
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>Ingredients Management</h1>
        <button className="btn btn-primary" onClick={openAdd}>+ Add Ingredient</button>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon orange">&#129472;</div>
          <div className="stat-info">
            <h4>{ingredients.length}</h4>
            <p>Total Items</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon red">&#9888;</div>
          <div className="stat-info">
            <h4>{ingredients.filter(i => i.current_stock <= i.min_stock).length}</h4>
            <p>Low Stock</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon green">&#128176;</div>
          <div className="stat-info">
            <h4>Rs. {ingredients.reduce((sum, i) => sum + (i.current_stock * i.cost_per_unit), 0).toFixed(0)}</h4>
            <p>Total Stock Value</p>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="search-box" style={{ marginBottom: 15 }}>
          <input type="text" placeholder="Search ingredients..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Unit</th>
                <th>Current Stock</th>
                <th>Min Stock</th>
                <th>Cost/Unit</th>
                <th>Value</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(item => (
                <tr key={item.id}>
                  <td style={{ fontWeight: 600 }}>{item.name}</td>
                  <td>{item.unit}</td>
                  <td>{item.current_stock} {item.unit}</td>
                  <td>{item.min_stock} {item.unit}</td>
                  <td>Rs. {item.cost_per_unit}</td>
                  <td>Rs. {(item.current_stock * item.cost_per_unit).toFixed(0)}</td>
                  <td>
                    <span className={`badge ${item.current_stock <= item.min_stock ? 'badge-cancelled' : 'badge-completed'}`}>
                      {item.current_stock <= item.min_stock ? 'Low Stock' : 'OK'}
                    </span>
                  </td>
                  <td>
                    <button className="btn btn-sm btn-secondary" onClick={() => openEdit(item)}>Edit</button>
                    <button className="btn btn-sm btn-danger" onClick={() => handleDelete(item.id)} style={{ marginLeft: 5 }}>Del</button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan="8" style={{ textAlign: 'center', padding: 30, color: '#999' }}>No ingredients found</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay">
          <div className="modal" style={{ maxWidth: 450 }}>
            <div className="modal-header">
              <h2>{editing ? 'Edit Ingredient' : 'Add Ingredient'}</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>&times;</button>
            </div>
            <div className="form-group">
              <label>Name *</label>
              <input className="form-control" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Sugar, Ghee, Milk" />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Unit</label>
                <select className="form-control" value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value })}>
                  <option value="kg">Kg</option>
                  <option value="gram">Gram</option>
                  <option value="liter">Liter</option>
                  <option value="piece">Piece</option>
                </select>
              </div>
              <div className="form-group">
                <label>Cost per Unit (Rs.)</label>
                <input className="form-control" type="number" step="0.01" value={form.cost_per_unit} onChange={e => setForm({ ...form, cost_per_unit: e.target.value })} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Current Stock</label>
                <input className="form-control" type="number" step="0.1" value={form.current_stock} onChange={e => setForm({ ...form, current_stock: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Minimum Stock</label>
                <input className="form-control" type="number" step="0.1" value={form.min_stock} onChange={e => setForm({ ...form, min_stock: e.target.value })} />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSave}>{editing ? 'Update' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Ingredients;
