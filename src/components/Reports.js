import React, { useState, useEffect } from 'react';
const { ipcRenderer } = window.require('electron');

function Reports() {
  const [activeTab, setActiveTab] = useState('daily');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [dailyReport, setDailyReport] = useState({ sales: {}, items: [] });
  const [monthlyReport, setMonthlyReport] = useState({ sales: {}, items: [] });
  const [bookingReport, setBookingReport] = useState([]);
  const [salesList, setSalesList] = useState([]);
  const [selectedSale, setSelectedSale] = useState(null);
  const [showSaleModal, setShowSaleModal] = useState(false);

  useEffect(() => {
    if (activeTab === 'daily') loadDaily();
    else if (activeTab === 'monthly') loadMonthly();
    else if (activeTab === 'bookings') loadBookings();
    else if (activeTab === 'sales') loadSalesList();
  }, [activeTab, date, year, month]);

  const loadDaily = async () => {
    try {
      const data = await ipcRenderer.invoke('getDailySalesReport', date);
      setDailyReport(data || { sales: {}, items: [] });
    } catch (err) { console.error(err); }
  };

  const loadMonthly = async () => {
    try {
      const data = await ipcRenderer.invoke('getMonthlySalesReport', year, month);
      setMonthlyReport(data || { sales: {}, items: [] });
    } catch (err) { console.error(err); }
  };

  const loadBookings = async () => {
    try {
      const data = await ipcRenderer.invoke('getBookingReport');
      setBookingReport(data || []);
    } catch (err) { console.error(err); }
  };

  const loadSalesList = async () => {
    try {
      const data = await ipcRenderer.invoke('getSales', date);
      setSalesList(data || []);
    } catch (err) { console.error(err); }
  };

  const viewSale = async (id) => {
    try {
      const sale = await ipcRenderer.invoke('getSaleById', id);
      if (!sale) return;
      setSelectedSale(sale);
      setShowSaleModal(true);
    } catch (err) { console.error(err); }
  };

  const currentYear = new Date().getFullYear();
  const yearOptions = [];
  for (let y = currentYear - 2; y <= currentYear + 3; y++) yearOptions.push(y);

  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];

  return (
    <div>
      <div className="page-header">
        <h1>Reports</h1>
      </div>

      <div className="filter-tabs" style={{ marginBottom: 20 }}>
        <button className={`filter-tab ${activeTab === 'daily' ? 'active' : ''}`} onClick={() => setActiveTab('daily')}>Daily Sales</button>
        <button className={`filter-tab ${activeTab === 'monthly' ? 'active' : ''}`} onClick={() => setActiveTab('monthly')}>Monthly Sales</button>
        <button className={`filter-tab ${activeTab === 'sales' ? 'active' : ''}`} onClick={() => setActiveTab('sales')}>Sales List</button>
        <button className={`filter-tab ${activeTab === 'bookings' ? 'active' : ''}`} onClick={() => setActiveTab('bookings')}>Bookings</button>
      </div>

      {activeTab === 'daily' && (
        <div>
          <div style={{ marginBottom: 15 }}>
            <input className="form-control" type="date" value={date} onChange={e => setDate(e.target.value)} style={{ width: 200 }} />
          </div>
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon green">&#128176;</div>
              <div className="stat-info">
                <h4>Rs. {dailyReport.sales?.total_sales || 0}</h4>
                <p>Total Sales</p>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon blue">&#128196;</div>
              <div className="stat-info">
                <h4>{dailyReport.sales?.total_bills || 0}</h4>
                <p>Total Bills</p>
              </div>
            </div>
          </div>
          <div className="card">
            <div className="card-header"><h3>Item-wise Sales</h3></div>
            <table>
              <thead>
                <tr><th>Item</th><th style={{ textAlign: 'right' }}>Weight (kg)</th><th style={{ textAlign: 'right' }}>Amount</th></tr>
              </thead>
              <tbody>
                {(dailyReport.items || []).map((item, idx) => (
                  <tr key={idx}>
                    <td style={{ fontWeight: 600 }}>{item.name}</td>
                    <td style={{ textAlign: 'right' }}>{Number(item.total_weight || 0).toFixed(2)}</td>
                    <td style={{ textAlign: 'right', color: '#f39c12', fontWeight: 600 }}>Rs. {Number(item.total_amount || 0).toFixed(0)}</td>
                  </tr>
                ))}
                {(!dailyReport.items || dailyReport.items.length === 0) && (
                  <tr><td colSpan="3" style={{ textAlign: 'center', padding: 20, color: '#999' }}>No data for this date</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'monthly' && (
        <div>
          <div style={{ display: 'flex', gap: 10, marginBottom: 15 }}>
            <select className="form-control" value={month} onChange={e => setMonth(parseInt(e.target.value))} style={{ width: 200 }}>
              {months.map((m, idx) => <option key={idx} value={idx + 1}>{m}</option>)}
            </select>
            <select className="form-control" value={year} onChange={e => setYear(parseInt(e.target.value))} style={{ width: 120 }}>
              {yearOptions.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon green">&#128176;</div>
              <div className="stat-info">
                <h4>Rs. {monthlyReport.sales?.total_sales || 0}</h4>
                <p>Monthly Sales</p>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon blue">&#128196;</div>
              <div className="stat-info">
                <h4>{monthlyReport.sales?.total_bills || 0}</h4>
                <p>Total Bills</p>
              </div>
            </div>
          </div>
          <div className="card">
            <div className="card-header"><h3>Item-wise Monthly Sales</h3></div>
            <table>
              <thead>
                <tr><th>Item</th><th style={{ textAlign: 'right' }}>Weight (kg)</th><th style={{ textAlign: 'right' }}>Amount</th></tr>
              </thead>
              <tbody>
                {(monthlyReport.items || []).map((item, idx) => (
                  <tr key={idx}>
                    <td style={{ fontWeight: 600 }}>{item.name}</td>
                    <td style={{ textAlign: 'right' }}>{Number(item.total_weight || 0).toFixed(2)}</td>
                    <td style={{ textAlign: 'right', color: '#f39c12', fontWeight: 600 }}>Rs. {Number(item.total_amount || 0).toFixed(0)}</td>
                  </tr>
                ))}
                {(!monthlyReport.items || monthlyReport.items.length === 0) && (
                  <tr><td colSpan="3" style={{ textAlign: 'center', padding: 20, color: '#999' }}>No data for this month</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'sales' && (
        <div>
          <div style={{ marginBottom: 15 }}>
            <input className="form-control" type="date" value={date} onChange={e => setDate(e.target.value)} style={{ width: 200 }} />
          </div>
          <div className="card">
            <table>
              <thead>
                <tr><th>ID</th><th>Customer</th><th>Type</th><th>Total</th><th>Paid</th><th>Date</th><th>Action</th></tr>
              </thead>
              <tbody>
                {(salesList || []).map(s => (
                  <tr key={s.id}>
                    <td>#{s.id}</td>
                    <td>{s.customer_name || 'Walk-in'}</td>
                    <td><span className="badge badge-confirmed">{s.sale_type}</span></td>
                    <td style={{ fontWeight: 600 }}>Rs. {s.total}</td>
                    <td>Rs. {s.amount_paid}</td>
                    <td>{s.created_at ? new Date(s.created_at).toLocaleString() : '-'}</td>
                    <td><button className="btn btn-sm btn-secondary" onClick={() => viewSale(s.id)}>View</button></td>
                  </tr>
                ))}
                {(!salesList || salesList.length === 0) && (
                  <tr><td colSpan="7" style={{ textAlign: 'center', padding: 20, color: '#999' }}>No sales for this date</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'bookings' && (
        <div className="card">
          <table>
            <thead>
              <tr><th>ID</th><th>Customer</th><th>Event</th><th>Date</th><th>Total</th><th>Advance</th><th>Status</th></tr>
            </thead>
            <tbody>
              {(bookingReport || []).map(b => (
                <tr key={b.id}>
                  <td>#{b.id}</td>
                  <td>{b.customer_name}</td>
                  <td>{b.event_type}</td>
                  <td>{b.event_date}</td>
                  <td style={{ fontWeight: 600 }}>Rs. {b.total_amount}</td>
                  <td style={{ color: '#28a745' }}>Rs. {b.advance_payment}</td>
                  <td><span className={`badge ${b.status === 'completed' ? 'badge-completed' : b.status === 'confirmed' ? 'badge-confirmed' : b.status === 'cancelled' ? 'badge-cancelled' : 'badge-pending'}`}>{b.status}</span></td>
                </tr>
              ))}
              {(!bookingReport || bookingReport.length === 0) && (
                <tr><td colSpan="7" style={{ textAlign: 'center', padding: 20, color: '#999' }}>No bookings found</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showSaleModal && selectedSale && (
        <div className="modal-overlay">
          <div className="modal" style={{ maxWidth: 550 }}>
            <div className="modal-header">
              <h2>Sale #{selectedSale.id}</h2>
              <button className="modal-close" onClick={() => setShowSaleModal(false)}>&times;</button>
            </div>
            <div style={{ marginBottom: 15 }}>
              <p><strong>Customer:</strong> {selectedSale.customer_name || 'Walk-in'}</p>
              <p><strong>Phone:</strong> {selectedSale.customer_phone || '-'}</p>
              <p><strong>Type:</strong> {selectedSale.sale_type}</p>
              <p><strong>Payment:</strong> {selectedSale.payment_method}</p>
              <p><strong>Date:</strong> {selectedSale.created_at ? new Date(selectedSale.created_at).toLocaleString() : '-'}</p>
            </div>
            {selectedSale.items && selectedSale.items.length > 0 && (
              <table style={{ marginBottom: 15 }}>
                <thead>
                  <tr><th>Item</th><th>Weight</th><th>Pieces</th><th>Boxes</th><th>Price</th><th>Total</th></tr>
                </thead>
                <tbody>
                  {selectedSale.items.map((item, idx) => (
                    <tr key={idx}>
                      <td>{item.product_name}</td>
                      <td>{item.weight_kg || 0} kg</td>
                      <td>{item.pieces || 0}</td>
                      <td>{item.boxes || 0}</td>
                      <td>Rs. {item.unit_price}</td>
                      <td>Rs. {item.total_price}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div style={{ padding: 15, background: '#f8f9fa', borderRadius: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}><span>Subtotal:</span><strong>Rs. {selectedSale.subtotal}</strong></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}><span>Discount:</span><strong>- Rs. {selectedSale.discount}</strong></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}><span>Total:</span><strong style={{ color: '#f39c12' }}>Rs. {selectedSale.total}</strong></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Amount Paid:</span><strong style={{ color: '#28a745' }}>Rs. {selectedSale.amount_paid}</strong></div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowSaleModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Reports;
