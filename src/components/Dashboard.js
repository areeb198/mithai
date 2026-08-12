import React, { useState, useEffect } from 'react';
const { ipcRenderer } = window.require('electron');

function Dashboard() {
  const [stats, setStats] = useState({ todaySales: 0, todayBills: 0, pendingBookings: 0, monthSales: 0, lowStock: 0, topItems: [] });

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    const data = await ipcRenderer.invoke('getDashboardStats');
    setStats(data);
  };

  const formatCurrency = (amount) => `Rs. ${Number(amount).toLocaleString()}`;

  return (
    <div>
      <div className="page-header">
        <h1>Dashboard</h1>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon green">&#128176;</div>
          <div className="stat-info">
            <h4>{formatCurrency(stats.todaySales)}</h4>
            <p>Today's Sales</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon blue">&#128196;</div>
          <div className="stat-info">
            <h4>{stats.todayBills}</h4>
            <p>Today's Bills</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon orange">&#128197;</div>
          <div className="stat-info">
            <h4>{stats.pendingBookings}</h4>
            <p>Pending Bookings</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon purple">&#128200;</div>
          <div className="stat-info">
            <h4>{formatCurrency(stats.monthSales)}</h4>
            <p>Monthly Sales</p>
          </div>
        </div>
        {stats.lowStock > 0 && (
          <div className="stat-card">
            <div className="stat-icon red">&#9888;</div>
            <div className="stat-info">
              <h4>{stats.lowStock}</h4>
              <p>Low Stock Items</p>
            </div>
          </div>
        )}
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3>Today's Top Items</h3>
          </div>
          {stats.topItems && stats.topItems.length > 0 ? (
            <table>
              <thead>
                <tr>
                  <th>Item</th>
                  <th style={{ textAlign: 'right' }}>Sales</th>
                </tr>
              </thead>
              <tbody>
                {stats.topItems.map((item, idx) => (
                  <tr key={idx}>
                    <td>{item.name}</td>
                    <td style={{ textAlign: 'right', fontWeight: 600, color: '#f39c12' }}>{formatCurrency(item.total_amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="empty-state">
              <p>No sales today yet</p>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3>Quick Actions</h3>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <a href="#/pos" className="btn btn-primary" style={{ justifyContent: 'center', padding: 20, fontSize: 14 }}>&#128179; New Sale</a>
            <a href="#/bookings" className="btn btn-success" style={{ justifyContent: 'center', padding: 20, fontSize: 14 }}>&#128197; New Booking</a>
            <a href="#/products" className="btn btn-secondary" style={{ justifyContent: 'center', padding: 20, fontSize: 14 }}>&#127854; Products</a>
            <a href="#/reports" className="btn btn-secondary" style={{ justifyContent: 'center', padding: 20, fontSize: 14 }}>&#128202; Reports</a>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
