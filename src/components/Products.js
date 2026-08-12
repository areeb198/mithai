import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
const { ipcRenderer } = window.require('electron');

function Products() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [showCatModal, setShowCatModal] = useState(false);
  const [newCat, setNewCat] = useState({ name: '', type: 'mithai' });
  const [form, setForm] = useState({
    name: '', category_id: '', per_kg_price: '', per_piece_price: '', per_box_price: '',
    box_size_kg: '1', box_tare_weight: '0', shelf_life_hours: '24', ingredients: '', min_order_qty: '1', is_active: 1
  });

  useEffect(() => {
    loadProducts();
    loadCategories();
  }, []);

  const loadProducts = async () => {
    const data = await ipcRenderer.invoke('getProducts');
    setProducts(data);
  };

  const loadCategories = async () => {
    const data = await ipcRenderer.invoke('getCategories');
    setCategories(data);
  };

  const filteredProducts = products.filter(p => {
    if (filter !== 'all') {
      const cat = categories.find(c => c.id === p.category_id);
      if (!cat || cat.type !== filter) return false;
    }
    if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const openAdd = () => {
    setEditingProduct(null);
    setForm({ name: '', category_id: '', per_kg_price: '', per_piece_price: '', per_box_price: '', box_size_kg: '1', box_tare_weight: '0', shelf_life_hours: '24', ingredients: '', min_order_qty: '1', is_active: 1 });
    setShowModal(true);
  };

  const openEdit = (p) => {
    setEditingProduct(p);
    setForm({
      name: p.name, category_id: p.category_id || '', per_kg_price: p.per_kg_price || '',
      per_piece_price: p.per_piece_price || '', per_box_price: p.per_box_price || '',
      box_size_kg: p.box_size_kg || '1', box_tare_weight: p.box_tare_weight || '0',
      shelf_life_hours: p.shelf_life_hours || '24', ingredients: p.ingredients || '',
      min_order_qty: p.min_order_qty || '1', is_active: p.is_active
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.name) { toast.error('Product name required'); return; }
    const data = {
      ...form,
      category_id: form.category_id ? parseInt(form.category_id) : null,
      per_kg_price: parseFloat(form.per_kg_price) || 0,
      per_piece_price: parseFloat(form.per_piece_price) || 0,
      per_box_price: parseFloat(form.per_box_price) || 0,
      box_size_kg: parseFloat(form.box_size_kg) || 1,
      box_tare_weight: parseFloat(form.box_tare_weight) || 0,
      shelf_life_hours: parseInt(form.shelf_life_hours) || 24,
      min_order_qty: parseInt(form.min_order_qty) || 1
    };
    if (editingProduct) {
      await ipcRenderer.invoke('updateProduct', { ...data, id: editingProduct.id });
      toast.success('Product updated');
    } else {
      await ipcRenderer.invoke('addProduct', data);
      toast.success('Product added');
    }
    setShowModal(false);
    loadProducts();
  };

  const handleDelete = async (id) => {
    if (window.confirm('Delete this product?')) {
      const result = await ipcRenderer.invoke('deleteProduct', id);
      if (result && result.error) { toast.error(result.error); return; }
      toast.success('Product deleted');
      loadProducts();
    }
  };

  const handleDeleteCategory = async (id) => {
    if (window.confirm('Delete this category?')) {
      const result = await ipcRenderer.invoke('deleteCategory', id);
      if (result && result.error) { toast.error(result.error); return; }
      toast.success('Category deleted');
      loadCategories();
    }
  };

  const handleAddCategory = async () => {
    if (!newCat.name) { toast.error('Category name required'); return; }
    await ipcRenderer.invoke('addCategory', newCat);
    toast.success('Category added');
    setNewCat({ name: '', type: 'mithai' });
    setShowCatModal(false);
    loadCategories();
  };

  return (
    <div>
      <div className="page-header">
        <h1>Products</h1>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-secondary" onClick={() => setShowCatModal(true)}>+ Category</button>
          <button className="btn btn-primary" onClick={openAdd}>+ Add Product</button>
        </div>
      </div>

      <div className="card">
        <div style={{ display: 'flex', gap: 15, marginBottom: 15 }}>
          <div className="search-box" style={{ flex: 1 }}>
            <input type="text" placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <div className="filter-tabs">
            <button className={`filter-tab ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>All</button>
            <button className={`filter-tab ${filter === 'mithai' ? 'active' : ''}`} onClick={() => setFilter('mithai')}>Mithai</button>
            <button className={`filter-tab ${filter === 'bakery' ? 'active' : ''}`} onClick={() => setFilter('bakery')}>Bakery</button>
          </div>
        </div>

        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Category</th>
                <th>Per Kg</th>
                <th>Per Piece</th>
                <th>Per Box</th>
                <th>Box Tare</th>
                <th>Shelf Life</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map(p => (
                <tr key={p.id}>
                  <td style={{ fontWeight: 600 }}>{p.name}</td>
                  <td><span className="badge badge-confirmed">{p.category_name || '-'}</span></td>
                  <td>Rs. {p.per_kg_price}</td>
                  <td>Rs. {p.per_piece_price}</td>
                  <td>Rs. {p.per_box_price}</td>
                  <td>{p.box_tare_weight}g</td>
                  <td>{p.shelf_life_hours}h</td>
                  <td><span className={`badge ${p.is_active ? 'badge-completed' : 'badge-cancelled'}`}>{p.is_active ? 'Active' : 'Inactive'}</span></td>
                  <td>
                    <button className="btn btn-sm btn-secondary" onClick={() => openEdit(p)}>Edit</button>
                    <button className="btn btn-sm btn-danger" onClick={() => handleDelete(p.id)} style={{ marginLeft: 5 }}>Del</button>
                  </td>
                </tr>
              ))}
              {filteredProducts.length === 0 && (
                <tr><td colSpan="9" style={{ textAlign: 'center', padding: 30, color: '#999' }}>No products found</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h2>{editingProduct ? 'Edit Product' : 'Add Product'}</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>&times;</button>
            </div>
            <div className="form-group">
              <label>Product Name *</label>
              <input className="form-control" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Barfi, Gulab Jamun" />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Category</label>
                <select className="form-control" value={form.category_id} onChange={e => setForm({ ...form, category_id: e.target.value })}>
                  <option value="">Select Category</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name} ({c.type})</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Min Order Qty</label>
                <input className="form-control" type="number" value={form.min_order_qty} onChange={e => setForm({ ...form, min_order_qty: e.target.value })} />
              </div>
            </div>
            <div className="form-row-3">
              <div className="form-group">
                <label>Per Kg Price (Rs.)</label>
                <input className="form-control" type="number" value={form.per_kg_price} onChange={e => setForm({ ...form, per_kg_price: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Per Piece Price (Rs.)</label>
                <input className="form-control" type="number" value={form.per_piece_price} onChange={e => setForm({ ...form, per_piece_price: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Per Box Price (Rs.)</label>
                <input className="form-control" type="number" value={form.per_box_price} onChange={e => setForm({ ...form, per_box_price: e.target.value })} />
              </div>
            </div>
            <div className="form-row-3">
              <div className="form-group">
                <label>Box Size (Kg)</label>
                <input className="form-control" type="number" step="0.1" value={form.box_size_kg} onChange={e => setForm({ ...form, box_size_kg: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Box Tare Weight (Grams)</label>
                <input className="form-control" type="number" value={form.box_tare_weight} onChange={e => setForm({ ...form, box_tare_weight: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Shelf Life (Hours)</label>
                <input className="form-control" type="number" value={form.shelf_life_hours} onChange={e => setForm({ ...form, shelf_life_hours: e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label>Ingredients</label>
              <input className="form-control" value={form.ingredients} onChange={e => setForm({ ...form, ingredients: e.target.value })} placeholder="Sugar, Ghee, Milk..." />
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSave}>{editingProduct ? 'Update' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}

      {showCatModal && (
        <div className="modal-overlay">
          <div className="modal" style={{ maxWidth: 400 }}>
            <div className="modal-header">
              <h2>Add Category</h2>
              <button className="modal-close" onClick={() => setShowCatModal(false)}>&times;</button>
            </div>
            <div className="form-group">
              <label>Category Name *</label>
              <input className="form-control" value={newCat.name} onChange={e => setNewCat({ ...newCat, name: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Type</label>
              <select className="form-control" value={newCat.type} onChange={e => setNewCat({ ...newCat, type: e.target.value })}>
                <option value="mithai">Mithai</option>
                <option value="bakery">Bakery</option>
              </select>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowCatModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleAddCategory}>Add</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Products;
