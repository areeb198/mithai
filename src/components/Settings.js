import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
const { ipcRenderer } = window.require('electron');

function Settings() {
  const [settings, setSettings] = useState({
    shop_name: '', shop_address: '', shop_phone: '', shop_logo: '',
    currency: 'PKR', tax_rate: 0, weight_tolerance_grams: 50
  });

  useEffect(() => { loadSettings(); }, []);

  const loadSettings = async () => {
    const data = await ipcRenderer.invoke('getSettings');
    if (data) setSettings(data);
  };

  const handleSave = async () => {
    await ipcRenderer.invoke('updateSettings', settings);
    toast.success('Settings saved!');
  };

  return (
    <div>
      <div className="page-header">
        <h1>Settings</h1>
      </div>

      <div className="card" style={{ maxWidth: 600 }}>
        <div className="card-header">
          <h3>Shop Information</h3>
        </div>

        <div className="form-group">
          <label>Shop Name</label>
          <input className="form-control" value={settings.shop_name} onChange={e => setSettings({ ...settings, shop_name: e.target.value })} />
        </div>

        <div className="form-group">
          <label>Address</label>
          <input className="form-control" value={settings.shop_address || ''} onChange={e => setSettings({ ...settings, shop_address: e.target.value })} />
        </div>

        <div className="form-group">
          <label>Phone</label>
          <input className="form-control" value={settings.shop_phone || ''} onChange={e => setSettings({ ...settings, shop_phone: e.target.value })} />
        </div>

        <div className="card-header" style={{ marginTop: 20 }}>
          <h3>Business Settings</h3>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label>Currency</label>
            <select className="form-control" value={settings.currency} onChange={e => setSettings({ ...settings, currency: e.target.value })}>
              <option value="PKR">PKR - Pakistani Rupee</option>
              <option value="INR">INR - Indian Rupee</option>
              <option value="USD">USD - Dollar</option>
            </select>
          </div>
          <div className="form-group">
            <label>Tax Rate (%)</label>
            <input className="form-control" type="number" step="0.1" value={settings.tax_rate} onChange={e => setSettings({ ...settings, tax_rate: parseFloat(e.target.value) || 0 })} />
          </div>
        </div>

        <div className="form-group">
          <label>Weight Tolerance (grams)</label>
          <input className="form-control" type="number" value={settings.weight_tolerance_grams} onChange={e => setSettings({ ...settings, weight_tolerance_grams: parseInt(e.target.value) || 50 })} />
          <small style={{ color: '#777' }}>Allowed weight variation for boxes (±g)</small>
        </div>

        <div style={{ marginTop: 20 }}>
          <button className="btn btn-primary" onClick={handleSave}>Save Settings</button>
        </div>
      </div>
    </div>
  );
}

export default Settings;
