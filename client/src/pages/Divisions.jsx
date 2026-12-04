import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/useAuth';
import {
  Users,
  Plus,
  Trash2,
  Check,
  Briefcase,
  ChevronRight,
  UserPlus,
  Pencil
} from 'lucide-react';

export default function Divisions() {
  const { token, isAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState('workers'); // 'workers' | 'divisions'
  const [divisions, setDivisions] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  // New / Edit Division
  const [showAddDiv, setShowAddDiv] = useState(false);
  const [editingDivId, setEditingDivId] = useState(null);
  const [newDivName, setNewDivName] = useState('');
  const [newDivDesc, setNewDivDesc] = useState('');

  // New User
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUser, setNewUser] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    role: 'technician',
    phone: '',
    divisionIds: []
  });

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  };

  const loadData = async () => {
    try {
      const [divRes, userRes] = await Promise.all([
        fetch('/api/divisions', { headers }),
        fetch('/api/auth/users', { headers })
      ]);
      if (divRes.ok) setDivisions(await divRes.json());
      if (userRes.ok) setUsers(await userRes.json());
    } catch (err) {
      console.error('Error loading workers/divisions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token]);

  const handleSaveDivision = async (e) => {
    e.preventDefault();
    if (!newDivName.trim()) return;

    try {
      const url = editingDivId ? `/api/divisions/${editingDivId}` : '/api/divisions';
      const method = editingDivId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers,
        body: JSON.stringify({ name: newDivName.trim(), description: newDivDesc.trim() })
      });

      if (res.ok) {
        setNewDivName('');
        setNewDivDesc('');
        setEditingDivId(null);
        setShowAddDiv(false);
        loadData();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to save division');
      }
    } catch (err) {
      alert('Error saving division: ' + err.message);
    }
  };

  const handleDeleteDivision = async (div) => {
    if (!window.confirm(`Remove division "${div.name}"? Assigned forms and workers will be unlinked.`)) {
      return;
    }
    try {
      const res = await fetch(`/api/divisions/${div.id}`, {
        method: 'DELETE',
        headers
      });
      if (res.ok) {
        loadData();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to delete division');
      }
    } catch (err) {
      alert('Error deleting division: ' + err.message);
    }
  };

  const handleToggleDivisionAssignment = async (userId, divisionId, currentDivisionIds) => {
    const updatedIds = currentDivisionIds.includes(divisionId)
      ? currentDivisionIds.filter((id) => id !== divisionId)
      : [...currentDivisionIds, divisionId];

    try {
      const res = await fetch(`/api/auth/users/${userId}/divisions`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ divisionIds: updatedIds })
      });
      if (res.ok) loadData();
    } catch (err) {
      alert('Error updating division assignments');
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/auth/users', {
        method: 'POST',
        headers,
        body: JSON.stringify(newUser)
      });
      if (res.ok) {
        setShowAddUser(false);
        setNewUser({
          firstName: '',
          lastName: '',
          email: '',
          password: '',
          role: 'technician',
          phone: '',
          divisionIds: []
        });
        loadData();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to create worker');
      }
    } catch (err) {
      alert('Error creating user: ' + err.message);
    }
  };

  return (
    <div className="flex-1 bg-white min-h-full flex flex-col">
      {/* Top Header */}
      <div className="border-b border-slate-200 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
        <div>
          <h1 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Users className="w-5 h-5 text-amber-500" />
            <span>Workers & Divisions</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage field technicians and assign division access.
          </p>
        </div>

        {isAdmin && (
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setShowAddDiv(true)}
              className="inline-flex items-center space-x-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-md text-xs transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Division</span>
            </button>
            <button
              onClick={() => setShowAddUser(true)}
              className="inline-flex items-center space-x-1 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs transition cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add Worker</span>
            </button>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="px-6 border-b border-slate-200 flex space-x-6 text-xs font-semibold">
        <button
          onClick={() => setActiveTab('workers')}
          className={`py-3 border-b-2 transition cursor-pointer ${activeTab === 'workers'
              ? 'border-amber-500 text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
        >
          Workers ({users.length})
        </button>
        <button
          onClick={() => setActiveTab('divisions')}
          className={`py-3 border-b-2 transition cursor-pointer ${activeTab === 'divisions'
              ? 'border-amber-500 text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
        >
          Divisions ({divisions.length})
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 divide-y divide-slate-100">
        {activeTab === 'workers' ? (
          users.map((u) => (
            <div key={u.id} className="px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50 transition">
              <div className="flex items-center space-x-3.5 min-w-0">
                <div className="w-9 h-9 rounded-md bg-slate-100 text-slate-600 flex items-center justify-center font-bold text-xs shrink-0">
                  {u.first_name ? u.first_name[0] : 'W'}
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="text-xs font-bold text-slate-900">{u.first_name} {u.last_name}</h3>
                    <span className={`text-[10px] uppercase font-bold px-1.5 py-0.2 rounded ${u.role === 'admin' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'
                      }`}>
                      {u.role}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">{u.email}</p>
                </div>
              </div>

              {/* Division badges with click to toggle */}
              <div className="flex flex-wrap items-center gap-1.5">
                {divisions.map((div) => {
                  const isAssigned = (u.divisionIds || []).includes(div.id);
                  return (
                    <button
                      key={div.id}
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => handleToggleDivisionAssignment(u.id, div.id, u.divisionIds || [])}
                      className={`px-2 py-0.5 rounded text-[11px] font-medium border transition cursor-pointer ${isAssigned
                          ? 'bg-amber-50 border-amber-300 text-amber-800 font-semibold'
                          : 'bg-white border-slate-200 text-slate-400 hover:border-slate-300 hover:text-slate-600'
                        }`}
                    >
                      {div.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        ) : (
          divisions.map((div) => (
            <div key={div.id} className="px-6 py-3.5 flex items-center justify-between hover:bg-slate-50 transition">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-slate-100 text-slate-600 rounded-md">
                  <Briefcase className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900">{div.name}</h3>
                  <p className="text-xs text-slate-400">{div.description || 'No description'}</p>
                </div>
              </div>

              <div className="flex items-center space-x-3 shrink-0">
                <span className="text-xs text-slate-400">
                  {div.technician_count || 0} Workers Assigned
                </span>
                {isAdmin && (
                  <div className="flex items-center space-x-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingDivId(div.id);
                        setNewDivName(div.name);
                        setNewDivDesc(div.description || '');
                        setShowAddDiv(true);
                      }}
                      className="p-1.5 text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded transition cursor-pointer"
                      title="Edit Division"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDivision(div)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition cursor-pointer"
                      title="Remove Division"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Modal: New / Edit Division */}
      {showAddDiv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-sm p-5 space-y-3 shadow-xl">
            <h3 className="font-bold text-slate-900 text-sm">
              {editingDivId ? 'Edit Division' : 'Add Division'}
            </h3>
            <form onSubmit={handleSaveDivision} className="space-y-3">
              <div>
                <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">Division Name *</label>
                <input
                  type="text"
                  value={newDivName}
                  onChange={(e) => setNewDivName(e.target.value)}
                  placeholder="e.g. Electrical & Instrumentation"
                  required
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-md text-slate-900 text-xs focus:ring-1 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">Description</label>
                <input
                  type="text"
                  value={newDivDesc}
                  onChange={(e) => setNewDivDesc(e.target.value)}
                  placeholder="Scope or trade duties"
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-md text-slate-900 text-xs focus:ring-1 focus:ring-amber-500"
                />
              </div>
              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddDiv(false)}
                  className="px-3 py-1 text-xs text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs cursor-pointer"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: New User */}
      {showAddUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md p-5 space-y-3 shadow-xl">
            <h3 className="font-bold text-slate-900 text-sm">Add Worker / Technician</h3>
            <form onSubmit={handleCreateUser} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">First Name *</label>
                  <input
                    type="text"
                    value={newUser.firstName}
                    onChange={(e) => setNewUser({ ...newUser, firstName: e.target.value })}
                    required
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">Last Name *</label>
                  <input
                    type="text"
                    value={newUser.lastName}
                    onChange={(e) => setNewUser({ ...newUser, lastName: e.target.value })}
                    required
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">Email *</label>
                <input
                  type="email"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  required
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">Password *</label>
                <input
                  type="password"
                  value={newUser.password}
                  onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                  required
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">Role</label>
                <select
                  value={newUser.role}
                  onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                >
                  <option value="technician">Technician</option>
                  <option value="admin">Administrator</option>
                </select>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddUser(false)}
                  className="px-3 py-1 text-xs text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs cursor-pointer"
                >
                  Create Worker
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
