import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
const { ipcRenderer } = window.require('electron');

function POS() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ name: '', phone: '', address: '', cnic: '', type: 'walkin' });

  useEffect(() => {
    loadProducts();
    loadCustomers();
    loadCategories();
  }, []);

  const loadProducts = async () => {
    try {
      const data = await ipcRenderer.invoke('getActiveProducts');
      setProducts(data || []);
    } catch (err) { console.error('Failed to load products:', err); }
  };

  const loadCategories = async () => {
    try {
      const data = await ipcRenderer.invoke('getCategories');
      setCategories(data || []);
    } catch (err) { console.error('Failed to load categories:', err); }
  };

  const loadCustomers = async () => {
    try {
      const data = await ipcRenderer.invoke('getCustomers');
      setCustomers(data || []);
    } catch (err) { console.error('Failed to load customers:', err); }
  };

  const filteredProducts = products.filter(p => {
    if (catFilter !== 'all') {
      const cat = categories.find(c => c.id === p.category_id);
      if (!cat || cat.type !== catFilter) return false;
    }
    if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const addToCart = (product) => {
    const existing = cart.find(c => c.product_id === product.id);
    if (existing) {
      setCart(cart.map(c => c.product_id === product.id ? { ...c, pieces: c.pieces + 1 } : c));
    } else {
      const tareWeight = Number(product.box_tare_weight) || 0;
      setCart([...cart, {
        product_id: product.id,
        name: product.name,
        weight_kg: 0,
        pieces: 1,
        boxes: 1,
        box_tare_weight: tareWeight,
        unit_price: product.per_piece_price || product.per_kg_price || product.per_box_price || 0,
        price_type: product.per_piece_price ? 'piece' : (product.per_kg_price ? 'kg' : 'box'),
        total_price: product.per_piece_price || product.per_kg_price || product.per_box_price || 0,
        net_weight: 0
      }]);
    }
  };

  const calcNetWeight = (item) => {
    if (item.price_type !== 'kg') return 0;
    const tare = Number(item.box_tare_weight) || 0;
    const boxes = Number(item.boxes) || 0;
    const weight = Number(item.weight_kg) || 0;
    return weight - (boxes * (tare / 1000));
  };

  const updateCartItem = (idx, field, value) => {
    setCart(cart.map((item, i) => {
      if (i !== idx) return item;
      const updated = { ...item, [field]: value };

      if (updated.price_type === 'kg') {
        updated.total_price = (Number(updated.weight_kg) || 0) * (Number(updated.unit_price) || 0);
      } else if (updated.price_type === 'piece') {
        updated.total_price = (Number(updated.pieces) || 0) * (Number(updated.unit_price) || 0);
      } else if (updated.price_type === 'box') {
        const product = products.find(p => p.id === item.product_id);
        updated.total_price = (Number(updated.boxes) || 0) * (product?.per_box_price || Number(updated.unit_price) || 0);
      }
      updated.net_weight = calcNetWeight(updated);
      return updated;
    }));
  };

  const changePriceType = (idx, type) => {
    setCart(cart.map((item, i) => {
      if (i !== idx) return item;
      const product = products.find(p => p.id === item.product_id);
      let unitPrice = 0;
      if (type === 'kg') unitPrice = product?.per_kg_price || 0;
      else if (type === 'piece') unitPrice = product?.per_piece_price || 0;
      else if (type === 'box') unitPrice = product?.per_box_price || 0;

      let total = 0;
      if (type === 'kg') total = (Number(item.weight_kg) || 0) * unitPrice;
      else if (type === 'piece') total = (Number(item.pieces) || 0) * unitPrice;
      else if (type === 'box') total = (Number(item.boxes) || 0) * unitPrice;

      const updated = { ...item, price_type: type, unit_price: unitPrice, total_price: total };
      updated.net_weight = calcNetWeight(updated);
      return updated;
    }));
  };

  const removeFromCart = (idx) => {
    setCart(cart.filter((_, i) => i !== idx));
  };

  const subtotal = cart.reduce((sum, item) => sum + (Number(item.total_price) || 0), 0);
  const total = subtotal - (Number(discount) || 0);

  const handleSale = async () => {
    if (cart.length === 0) { toast.error('Cart is empty'); return; }
    const saleData = {
      customer_id: selectedCustomer,
      sale_type: selectedCustomer ? 'customer' : 'walkin',
      subtotal,
      discount,
      total,
      payment_method: paymentMethod,
      amount_paid: total,
      status: 'completed',
      items: cart.map(item => ({
        product_id: item.product_id,
        weight_kg: Number(item.weight_kg) || 0,
        pieces: Number(item.pieces) || 0,
        boxes: Number(item.boxes) || 0,
        box_tare_weight: Number(item.box_tare_weight) || 0,
        net_weight: calcNetWeight(item),
        unit_price: Number(item.unit_price) || 0,
        total_price: Number(item.total_price) || 0
      }))
    };
    try {
      const saleId = await ipcRenderer.invoke('addSale', saleData);
      if (!saleId) { toast.error('Failed to create sale'); return; }
      toast.success(`Sale #${saleId} completed!`);
      setCart([]);
      setDiscount(0);
      setSelectedCustomer(null);
    } catch (err) {
      toast.error('Sale failed: ' + err.message);
    }
  };

  const handleAddCustomer = async () => {
    if (!newCustomer.name) { toast.error('Name required'); return; }
    try {
      const id = await ipcRenderer.invoke('addCustomer', newCustomer);
      if (!id) { toast.error('Failed to add customer'); return; }
      setSelectedCustomer(id);
      setShowCustomerModal(false);
      setNewCustomer({ name: '', phone: '', address: '', cnic: '', type: 'walkin' });
      loadCustomers();
      toast.success('Customer added');
    } catch (err) {
      toast.error('Failed: ' + err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>POS - Point of Sale</h1>
      </div>

      <div className="pos-layout">
        <div className="pos-items card">
          <div style={{ display: 'flex', gap: 10, marginBottom: 15 }}>
            <input className="form-control" placeholder="Search items..." value={search} onChange={e => setSearch(e.target.value)} style={{ flex: 1 }} />
            <div className="filter-tabs">
              <button className={`filter-tab ${catFilter === 'all' ? 'active' : ''}`} onClick={() => setCatFilter('all')}>All</button>
              <button className={`filter-tab ${catFilter === 'mithai' ? 'active' : ''}`} onClick={() => setCatFilter('mithai')}>Mithai</button>
              <button className={`filter-tab ${catFilter === 'bakery' ? 'active' : ''}`} onClick={() => setCatFilter('bakery')}>Bakery</button>
            </div>
          </div>
          <div className="item-grid">
            {filteredProducts.map(p => (
              <div key={p.id} className="item-card" onClick={() => addToCart(p)}>
                <div className="item-name">{p.name}</div>
                <div className="item-price">
                  {p.per_kg_price > 0 && `Rs.${p.per_kg_price}/kg`}
                  {p.per_piece_price > 0 && ` Rs.${p.per_piece_price}/pc`}
                </div>
                <div className="item-category">{p.category_name}</div>
              </div>
            ))}
            {filteredProducts.length === 0 && (
              <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: 30, color: '#999' }}>No items found</div>
            )}
          </div>
        </div>

        <div className="pos-cart card">
          <div className="card-header">
            <h3>Cart ({cart.length})</h3>
          </div>

          <div style={{ marginBottom: 10 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <select className="form-control" value={selectedCustomer || ''} onChange={e => setSelectedCustomer(e.target.value ? parseInt(e.target.value) : null)} style={{ flex: 1 }}>
                <option value="">Walk-in Customer</option>
                {customers.map(c => <option key={c.id} value={c.id}>{c.name} - {c.phone}</option>)}
              </select>
              <button className="btn btn-sm btn-secondary" onClick={() => setShowCustomerModal(true)}>+</button>
            </div>
          </div>

          <div className="cart-items">
            {cart.length === 0 ? (
              <div className="empty-state" style={{ padding: 30 }}>
                <p>Cart is empty</p>
                <p style={{ fontSize: 12, marginTop: 5 }}>Click items to add</p>
              </div>
            ) : (
              cart.map((item, idx) => (
                <div key={idx} className="cart-item">
                  <div className="cart-item-info">
                    <div className="cart-item-name">{item.name}</div>
                    <div className="cart-item-detail">
                      <select value={item.price_type} onChange={e => changePriceType(idx, e.target.value)} style={{ border: 'none', fontSize: 11, background: 'transparent' }}>
                        {products.find(p => p.id === item.product_id)?.per_kg_price > 0 && <option value="kg">Kg</option>}
                        {products.find(p => p.id === item.product_id)?.per_piece_price > 0 && <option value="piece">Piece</option>}
                        {products.find(p => p.id === item.product_id)?.per_box_price > 0 && <option value="box">Box</option>}
                      </select>
                      {item.price_type === 'kg' && (
                        <span>
                          <input type="number" step="0.1" value={item.weight_kg} onChange={e => updateCartItem(idx, 'weight_kg', parseFloat(e.target.value) || 0)} style={{ width: 60, fontSize: 11, textAlign: 'center' }} /> kg
                        </span>
                      )}
                      {item.price_type === 'piece' && (
                        <span>
                          <input type="number" value={item.pieces} onChange={e => updateCartItem(idx, 'pieces', parseInt(e.target.value) || 0)} style={{ width: 50, fontSize: 11, textAlign: 'center' }} /> pcs
                        </span>
                      )}
                      {item.price_type === 'box' && (
                        <span>
                          <input type="number" value={item.boxes} onChange={e => updateCartItem(idx, 'boxes', parseInt(e.target.value) || 0)} style={{ width: 50, fontSize: 11, textAlign: 'center' }} /> boxes
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="cart-item-actions">
                    <span style={{ fontWeight: 600, fontSize: 13 }}>Rs. {(Number(item.total_price) || 0).toFixed(0)}</span>
                    <button onClick={() => removeFromCart(idx)} style={{ color: '#dc3545' }}>&times;</button>
                  </div>
                </div>
              ))
            )}
          </div>

          {cart.length > 0 && (
            <div className="cart-summary">
              <div className="cart-row">
                <span>Subtotal</span>
                <span>Rs. {subtotal.toFixed(0)}</span>
              </div>
              <div className="cart-row">
                <span>Discount</span>
                <input type="number" value={discount} onChange={e => setDiscount(parseFloat(e.target.value) || 0)} style={{ width: 80, textAlign: 'right', border: '1px solid #ddd', borderRadius: 4, padding: '2px 5px', fontSize: 13 }} />
              </div>
              <div className="cart-row total">
                <span>Total</span>
                <span>Rs. {total.toFixed(0)}</span>
              </div>
              <div className="form-group" style={{ marginTop: 10 }}>
                <select className="form-control" value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}>
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                  <option value="online">Online</option>
                </select>
              </div>
              <button className="btn btn-success" style={{ width: '100%', padding: 12, fontSize: 16 }} onClick={handleSale}>
                Complete Sale - Rs. {total.toFixed(0)}
              </button>
            </div>
          )}
        </div>
      </div>

      {showCustomerModal && (
        <div className="modal-overlay">
          <div className="modal" style={{ maxWidth: 450 }}>
            <div className="modal-header">
              <h2>Add Customer</h2>
              <button className="modal-close" onClick={() => setShowCustomerModal(false)}>&times;</button>
            </div>
            <div className="form-group">
              <label>Name *</label>
              <input className="form-control" value={newCustomer.name} onChange={e => setNewCustomer({ ...newCustomer, name: e.target.value })} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Phone</label>
                <input className="form-control" value={newCustomer.phone} onChange={e => setNewCustomer({ ...newCustomer, phone: e.target.value })} />
              </div>
              <div className="form-group">
                <label>CNIC</label>
                <input className="form-control" value={newCustomer.cnic} onChange={e => setNewCustomer({ ...newCustomer, cnic: e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label>Address</label>
              <input className="form-control" value={newCustomer.address} onChange={e => setNewCustomer({ ...newCustomer, address: e.target.value })} />
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowCustomerModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleAddCustomer}>Add & Select</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default POS;
