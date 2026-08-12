import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
const { ipcRenderer } = window.require('electron');

function Customers() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', phone: '', address: '', cnic: '', type: 'walkin' });

  useEffect(() => { loadCustomers(); }, []);

  const loadCustomers = async () => {
    const data = await ipcRenderer.invoke('getCustomers');
    setCustomers(data);
  };

  const filtered = customers.filter(c => {
    if (search && !c.name.toLowerCase().includes(search.toLowerCase()) && !c.phone?.includes(search)) return false;
    return true;
  });

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', phone: '', address: '', cnic: '', type: 'walkin' });
    setShowModal(true);
  };

  const openEdit = (c) => {
    setEditing(c);
    setForm({ name: c.name, phone: c.phone || '', address: c.address || '', cnic: c.cnic || '', type: c.type || 'walkin' });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.name) { toast.error('Name required'); return; }
    if (editing) {
      await ipcRenderer.invoke('updateCustomer', { ...form, id: editing.id });
      toast.success('Customer updated');
    } else {
      await ipcRenderer.invoke('addCustomer', form);
      toast.success('Customer added');
    }
    setShowModal(false);
    loadCustomers();
  };

  const handleDelete = async (id) => {
    if (window.confirm('Delete this customer?')) {
      const result = await ipcRenderer.invoke('deleteCustomer', id);
      if (result && result.error) { toast.error(result.error); return; }
      toast.success('Customer deleted');
      loadCustomers();
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>Customers</h1>
        <button className="btn btn-primary" onClick={openAdd}>+ Add Customer</button>
      </div>

      <div className="card">
        <div className="search-box" style={{ marginBottom: 15 }}>
          <input type="text" placeholder="Search by name or phone..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Phone</th>
                <th>Address</th>
                <th>CNIC</th>
                <th>Type</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(c => (
                <tr key={c.id}>
                  <td style={{ fontWeight: 600 }}>{c.name}</td>
                  <td>{c.phone || '-'}</td>
                  <td>{c.address || '-'}</td>
                  <td>{c.cnic || '-'}</td>
                  <td><span className="badge badge-confirmed">{c.type}</span></td>
                  <td>
                    <button className="btn btn-sm btn-secondary" onClick={() => openEdit(c)}>Edit</button>
                    <button className="btn btn-sm btn-danger" onClick={() => handleDelete(c.id)} style={{ marginLeft: 5 }}>Del</button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan="6" style={{ textAlign: 'center', padding: 30, color: '#999' }}>No customers found</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay">
          <div className="modal" style={{ maxWidth: 500 }}>
            <div className="modal-header">
              <h2>{editing ? 'Edit Customer' : 'Add Customer'}</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>&times;</button>
            </div>
            <div className="form-group">
              <label>Name *</label>
              <input className="form-control" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Phone</label>
                <input className="form-control" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div className="form-group">
                <label>CNIC</label>
                <input className="form-control" value={form.cnic} onChange={e => setForm({ ...form, cnic: e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label>Address</label>
              <input className="form-control" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Type</label>
              <select className="form-control" value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
                <option value="walkin">Walk-in</option>
                <option value="regular">Regular</option>
                <option value="wholesale">Wholesale</option>
              </select>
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

export default Customers;
