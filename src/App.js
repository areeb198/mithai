import React from 'react';
import { HashRouter as Router, Routes, Route, NavLink } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import './App.css';

import Dashboard from './components/Dashboard';
import Products from './components/Products';
import POS from './components/POS';
import Bookings from './components/Bookings';
import Customers from './components/Customers';
import Production from './components/Production';
import Ingredients from './components/Ingredients';
import Reports from './components/Reports';
import Settings from './components/Settings';

function App() {
  return (
    <Router>
      <div className="app">
        <nav className="sidebar">
          <div className="sidebar-header">
            <h2>&#127856; Mithai Shop</h2>
            <span className="subtitle">Management System</span>
          </div>
          <div className="nav-links">
            <NavLink to="/" end>
              <span className="icon">&#127968;</span> Dashboard
            </NavLink>
            <NavLink to="/pos">
              <span className="icon">&#128179;</span> POS / Sale
            </NavLink>
            <NavLink to="/products">
              <span className="icon">&#127854;</span> Products
            </NavLink>
            <NavLink to="/bookings">
              <span className="icon">&#128197;</span> Bookings
            </NavLink>
            <NavLink to="/customers">
              <span className="icon">&#128100;</span> Customers
            </NavLink>
            <NavLink to="/production">
              <span className="icon">&#127859;</span> Production
            </NavLink>
            <NavLink to="/ingredients">
              <span className="icon">&#129472;</span> Ingredients
            </NavLink>
            <NavLink to="/reports">
              <span className="icon">&#128202;</span> Reports
            </NavLink>
            <NavLink to="/settings">
              <span className="icon">&#9881;</span> Settings
            </NavLink>
          </div>
          <div className="sidebar-footer">
            <span>v1.0.0</span>
          </div>
        </nav>
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/pos" element={<POS />} />
            <Route path="/products" element={<Products />} />
            <Route path="/bookings" element={<Bookings />} />
            <Route path="/customers" element={<Customers />} />
            <Route path="/production" element={<Production />} />
            <Route path="/ingredients" element={<Ingredients />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/settings" element={<Settings />} />
          </Routes>
        </main>
      </div>
      <ToastContainer position="top-right" autoClose={3000} />
    </Router>
  );
}

export default App;
