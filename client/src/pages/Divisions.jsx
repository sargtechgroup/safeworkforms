import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import {
  Users,
  Plus,
  Trash2,
  Check,
  Briefcase,
  ChevronRight,
  UserPlus,
  Pencil,
  GripVertical,
  Search,
  Layers,
  X,
  QrCode
} from 'lucide-react';

export default function Divisions() {
  const { token, isAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState(isAdmin ? 'assign' : 'workers'); // 'assign' | 'workers' | 'divisions'
  const [divisions, setDivisions] = useState([]);
  const [groups, setGroups] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Drag & Drop Assign Board state
  const [empSearch, setEmpSearch] = useState('');
  const [empFilter, setEmpFilter] = useState('all'); // 'all' | 'unassigned'
  const [selectedDivFilter, setSelectedDivFilter] = useState('all');
  const [draggingUserId, setDraggingUserId] = useState(null);
  const [dragOverTarget, setDragOverTarget] = useState(null); // 'div:<id>' | 'group:<id>' | null
  const [toastMsg, setToastMsg] = useState('');

  // New / Edit Group modal
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState(null);
  const [groupDivId, setGroupDivId] = useState('');
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [savingGroup, setSavingGroup] = useState(false);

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
      const [divRes, userRes, groupRes] = await Promise.all([
        fetch('/api/divisions', { headers }),
        fetch('/api/auth/users', { headers }),
        fetch('/api/divisions/groups', { headers })
      ]);
      if (divRes.ok) setDivisions(await divRes.json());
      if (userRes.ok) setUsers(await userRes.json());
      if (groupRes.ok) setGroups(await groupRes.json());
    } catch (err) {
      console.error('Error loading workers/divisions:', err);
    } finally {
      setLoading(false);
    }
  };

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2500);
  };

  const handleAssignUserToDivision = async (userId, divisionId) => {
    try {
      const res = await fetch(`/api/divisions/${divisionId}/members`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ userId: Number(userId) })
      });
      if (res.ok) {
        const u = users.find((x) => Number(x.id) === Number(userId));
        const d = divisions.find((x) => Number(x.id) === Number(divisionId));
        showToast(`Assigned ${u ? `${u.first_name} ${u.last_name}` : 'employee'} to ${d?.name || 'division'}`);
        await loadData();
      }
    } catch (err) {
      alert('Failed to assign employee: ' + err.message);
    }
  };

  const handleRemoveUserFromDivision = async (userId, divisionId) => {
    try {
      const res = await fetch(`/api/divisions/${divisionId}/members/${userId}`, {
        method: 'DELETE',
        headers
      });
      if (res.ok) {
        await loadData();
      }
    } catch (err) {
      alert('Failed to remove employee: ' + err.message);
    }
  };

  const handleAssignUserToGroup = async (userId, groupId) => {
    try {
      const res = await fetch(`/api/divisions/groups/${groupId}/members`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ userId: Number(userId) })
      });
      if (res.ok) {
        const u = users.find((x) => Number(x.id) === Number(userId));
        const g = groups.find((x) => Number(x.id) === Number(groupId));
        showToast(`Added ${u ? `${u.first_name} ${u.last_name}` : 'employee'} to ${g?.name || 'group'}`);
        await loadData();
      }
    } catch (err) {
      alert('Failed to assign employee to group: ' + err.message);
    }
  };

  const handleRemoveUserFromGroup = async (userId, groupId) => {
    try {
      const res = await fetch(`/api/divisions/groups/${groupId}/members/${userId}`, {
        method: 'DELETE',
        headers
      });
      if (res.ok) {
        await loadData();
      }
    } catch (err) {
      alert('Failed to remove employee from group: ' + err.message);
    }
  };

  const openCreateGroupModal = (divId) => {
    setEditingGroupId(null);
    setGroupDivId(divId ? String(divId) : (divisions[0]?.id ? String(divisions[0].id) : ''));
    setGroupName('');
    setGroupDesc('');
    setShowGroupModal(true);
  };

  const openEditGroupModal = (grp) => {
    setEditingGroupId(grp.id);
    setGroupDivId(String(grp.division_id));
    setGroupName(grp.name || '');
    setGroupDesc(grp.description || '');
    setShowGroupModal(true);
  };

  const handleSaveGroup = async (e) => {
    e.preventDefault();
    if (!groupName.trim() || !groupDivId) return;
    setSavingGroup(true);
    try {
      const url = editingGroupId
        ? `/api/divisions/groups/${editingGroupId}`
        : `/api/divisions/${groupDivId}/groups`;
      const method = editingGroupId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers,
        body: JSON.stringify({
          name: groupName.trim(),
          description: groupDesc.trim(),
          divisionId: Number(groupDivId)
        })
      });
      if (res.ok) {
        setShowGroupModal(false);
        setEditingGroupId(null);
        setGroupName('');
        setGroupDesc('');
        await loadData();
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Failed to save group');
      }
    } catch (err) {
      alert('Error saving group: ' + err.message);
    } finally {
      setSavingGroup(false);
    }
  };

  const handleDeleteGroup = async (grp) => {
    if (!window.confirm(`Delete group "${grp.name}"? Employees will stay assigned to the division.`)) {
      return;
    }
    try {
      const res = await fetch(`/api/divisions/groups/${grp.id}`, {
        method: 'DELETE',
        headers
      });
      if (res.ok) await loadData();
    } catch (err) {
      alert('Error deleting group: ' + err.message);
    }
  };

  const handleDragStartEmployee = (e, userId) => {
    if (!isAdmin) return;
    setDraggingUserId(Number(userId));
    e.dataTransfer.setData('text/plain', String(userId));
    e.dataTransfer.effectAllowed = 'copyMove';
  };

  const handleDragEndEmployee = () => {
    setDraggingUserId(null);
    setDragOverTarget(null);
  };

  const handleDropOnDivision = (e, divisionId) => {
    e.preventDefault();
    e.stopPropagation();
    const userId = Number(e.dataTransfer.getData('text/plain') || draggingUserId);
    setDragOverTarget(null);
    setDraggingUserId(null);
    if (userId) handleAssignUserToDivision(userId, divisionId);
  };

  const handleDropOnGroup = (e, groupId) => {
    e.preventDefault();
    e.stopPropagation();
    const userId = Number(e.dataTransfer.getData('text/plain') || draggingUserId);
    setDragOverTarget(null);
    setDraggingUserId(null);
    if (userId) handleAssignUserToGroup(userId, groupId);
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
      <div className="px-6 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
        <div className="flex space-x-6">
          <button
            onClick={() => setActiveTab('assign')}
            className={`py-3 border-b-2 transition cursor-pointer inline-flex items-center gap-1.5 ${
              activeTab === 'assign'
                ? 'border-amber-500 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Assign Board &amp; Groups</span>
          </button>
          <button
            onClick={() => setActiveTab('workers')}
            className={`py-3 border-b-2 transition cursor-pointer ${
              activeTab === 'workers'
                ? 'border-amber-500 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Workers ({users.length})
          </button>
          <button
            onClick={() => setActiveTab('divisions')}
            className={`py-3 border-b-2 transition cursor-pointer ${
              activeTab === 'divisions'
                ? 'border-amber-500 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Divisions ({divisions.length})
          </button>
        </div>

        {toastMsg && (
          <div className="my-1.5 px-2.5 py-1 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded text-[11px] font-semibold flex items-center gap-1.5">
            <Check className="w-3 h-3 text-emerald-600" />
            <span>{toastMsg}</span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 divide-y divide-slate-100">
        {activeTab === 'assign' ? (
          <div className="p-4 sm:p-6 bg-slate-50/50 min-h-full">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left: Draggable Employee Pool */}
              <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden lg:sticky lg:top-4">
                <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                      Employees ({users.length})
                    </h2>
                    <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setEmpFilter('all')}
                        className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                          empFilter === 'all' ? 'bg-slate-800 text-white' : 'text-slate-500'
                        }`}
                      >
                        All
                      </button>
                      <button
                        type="button"
                        onClick={() => setEmpFilter('unassigned')}
                        className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                          empFilter === 'unassigned' ? 'bg-slate-800 text-white' : 'text-slate-500'
                        }`}
                      >
                        Unassigned
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {isAdmin
                      ? 'Drag any employee onto a Division or Group card on the right to assign them.'
                      : 'View division and group assignments.'}
                  </p>
                  <div className="relative mt-2.5">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
                    <input
                      type="text"
                      value={empSearch}
                      onChange={(e) => setEmpSearch(e.target.value)}
                      placeholder="Search employees..."
                      className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-md text-xs focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                <div className="divide-y divide-slate-100 max-h-[65vh] overflow-y-auto">
                  {users
                    .filter((u) => {
                      if (empFilter === 'unassigned' && (u.divisionIds || []).length > 0) return false;
                      if (!empSearch.trim()) return true;
                      const q = empSearch.toLowerCase();
                      return (
                        `${u.first_name || ''} ${u.last_name || ''}`.toLowerCase().includes(q) ||
                        (u.email || '').toLowerCase().includes(q)
                      );
                    })
                    .map((u) => {
                      const assignedDivCount = (u.divisionIds || []).length;
                      return (
                        <div
                          key={u.id}
                          draggable={isAdmin}
                          onDragStart={(e) => handleDragStartEmployee(e, u.id)}
                          onDragEnd={handleDragEndEmployee}
                          className={`px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white hover:bg-amber-50/40 transition select-none ${
                            isAdmin ? 'cursor-grab active:cursor-grabbing' : ''
                          } ${draggingUserId === Number(u.id) ? 'opacity-45 bg-amber-50' : ''}`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {isAdmin && <GripVertical className="w-4 h-4 text-slate-300 shrink-0" />}
                            <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-xs shrink-0">
                              {(u.first_name?.[0] || '') + (u.last_name?.[0] || '') || 'W'}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold text-slate-900 truncate">
                                  {u.first_name} {u.last_name}
                                </span>
                                <span
                                  className={`text-[9px] uppercase font-bold px-1.5 py-0.2 rounded ${
                                    u.role === 'admin'
                                      ? 'bg-amber-100 text-amber-800'
                                      : u.role === 'safety'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {u.role}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400 truncate">{u.email}</p>
                            </div>
                          </div>
                          <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded shrink-0">
                            {assignedDivCount} div
                          </span>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Right: Divisions & Groups Drop Zones */}
              <div className="lg:col-span-8 space-y-4">
                {/* Division Filter Pills */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedDivFilter('all')}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition cursor-pointer ${
                        selectedDivFilter === 'all'
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      All Divisions ({divisions.length})
                    </button>
                    {divisions.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setSelectedDivFilter(String(d.id))}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition cursor-pointer ${
                          String(selectedDivFilter) === String(d.id)
                            ? 'bg-amber-500 border-amber-500 text-slate-950'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {d.name}
                      </button>
                    ))}
                  </div>
                </div>

                {divisions.length === 0 ? (
                  <div className="p-10 text-center bg-white border border-slate-200 rounded-xl text-xs text-slate-400">
                    No divisions yet. Click &ldquo;New Division&rdquo; above to get started.
                  </div>
                ) : (
                  divisions
                    .filter((d) => selectedDivFilter === 'all' || String(d.id) === String(selectedDivFilter))
                    .map((div) => {
                      const divUsers = users.filter((u) => (u.divisionIds || []).includes(div.id));
                      const divGroups = groups.filter((g) => Number(g.division_id) === Number(div.id));
                      const isDivDragOver = dragOverTarget === `div:${div.id}`;

                      return (
                        <div
                          key={div.id}
                          className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden"
                        >
                          {/* Division Header */}
                          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <div className="p-1.5 bg-amber-100 text-amber-700 rounded-md">
                                <Briefcase className="w-4 h-4" />
                              </div>
                              <div>
                                <h3 className="text-sm font-bold text-slate-900">{div.name}</h3>
                                <p className="text-[11px] text-slate-500">
                                  {divUsers.length} {divUsers.length === 1 ? 'employee' : 'employees'} • {divGroups.length}{' '}
                                  {divGroups.length === 1 ? 'group' : 'groups'}
                                </p>
                              </div>
                            </div>

                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => openCreateGroupModal(div.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 rounded-md text-xs font-bold transition cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Add Group</span>
                              </button>
                            )}
                          </div>

                          <div className="p-4 space-y-4">
                            {/* Direct Division Drop Zone */}
                            <div
                              onDragOver={(e) => {
                                if (!isAdmin) return;
                                e.preventDefault();
                                setDragOverTarget(`div:${div.id}`);
                              }}
                              onDragLeave={() => {
                                if (dragOverTarget === `div:${div.id}`) setDragOverTarget(null);
                              }}
                              onDrop={(e) => handleDropOnDivision(e, div.id)}
                              className={`p-3 rounded-lg border-2 border-dashed transition ${
                                isDivDragOver
                                  ? 'border-amber-500 bg-amber-50/70'
                                  : draggingUserId
                                    ? 'border-amber-300 bg-amber-50/20'
                                    : 'border-slate-200 bg-slate-50/50'
                              }`}
                            >
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                                  Assigned Employees in {div.name}
                                </span>
                                {isAdmin && (
                                  <span className="text-[10px] text-slate-400">
                                    Drop employee here to assign to division
                                  </span>
                                )}
                              </div>

                              {divUsers.length === 0 ? (
                                <div className="py-3 text-center text-xs text-slate-400">
                                  Drag &amp; drop employees here to assign them to {div.name}
                                </div>
                              ) : (
                                <div className="flex flex-wrap gap-1.5">
                                  {divUsers.map((u) => (
                                    <div
                                      key={u.id}
                                      draggable={isAdmin}
                                      onDragStart={(e) => handleDragStartEmployee(e, u.id)}
                                      onDragEnd={handleDragEndEmployee}
                                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-800 shadow-2xs ${
                                        isAdmin ? 'cursor-grab active:cursor-grabbing hover:border-amber-400' : ''
                                      }`}
                                    >
                                      {isAdmin && <GripVertical className="w-3 h-3 text-slate-300" />}
                                      <span>
                                        {u.first_name} {u.last_name}
                                      </span>
                                      {isAdmin && (
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveUserFromDivision(u.id, div.id)}
                                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                                          title={`Remove from ${div.name}`}
                                        >
                                          <X className="w-3 h-3" />
                                        </button>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Groups Inside This Division */}
                            <div>
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                                  Groups / Crews in {div.name}
                                </span>
                              </div>

                              {divGroups.length === 0 ? (
                                <p className="text-xs text-slate-400 italic">
                                  No groups in {div.name} yet. Click &ldquo;+ Add Group&rdquo; to create crews or teams.
                                </p>
                              ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                  {divGroups.map((grp) => {
                                    const grpMembers = users.filter((u) => (grp.memberIds || []).includes(Number(u.id)));
                                    const isGrpDragOver = dragOverTarget === `group:${grp.id}`;

                                    return (
                                      <div
                                        key={grp.id}
                                        onDragOver={(e) => {
                                          if (!isAdmin) return;
                                          e.preventDefault();
                                          e.stopPropagation();
                                          setDragOverTarget(`group:${grp.id}`);
                                        }}
                                        onDragLeave={() => {
                                          if (dragOverTarget === `group:${grp.id}`) setDragOverTarget(null);
                                        }}
                                        onDrop={(e) => handleDropOnGroup(e, grp.id)}
                                        className={`p-3 rounded-lg border-2 transition ${
                                          isGrpDragOver
                                            ? 'border-blue-500 bg-blue-50/70 border-dashed'
                                            : draggingUserId
                                              ? 'border-blue-200 bg-blue-50/20 border-dashed'
                                              : 'border-slate-200 bg-white'
                                        }`}
                                      >
                                        <div className="flex items-start justify-between gap-2 mb-2">
                                          <div className="min-w-0">
                                            <h4 className="text-xs font-bold text-slate-900 truncate flex items-center gap-1.5">
                                              <Layers className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                              <span>{grp.name}</span>
                                              <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.2 rounded">
                                                {grpMembers.length}
                                              </span>
                                            </h4>
                                            {grp.description && (
                                              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                                                {grp.description}
                                              </p>
                                            )}
                                          </div>
                                          {isAdmin && (
                                            <div className="flex items-center gap-0.5 shrink-0">
                                              <button
                                                type="button"
                                                onClick={() => openEditGroupModal(grp)}
                                                className="p-1 text-slate-400 hover:text-blue-600 rounded cursor-pointer"
                                                title="Edit group"
                                              >
                                                <Pencil className="w-3 h-3" />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => handleDeleteGroup(grp)}
                                                className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                                                title="Delete group"
                                              >
                                                <Trash2 className="w-3 h-3" />
                                              </button>
                                            </div>
                                          )}
                                        </div>

                                        {grpMembers.length === 0 ? (
                                          <div className="py-3 text-center text-[11px] text-slate-400 border border-dashed border-slate-200 rounded">
                                            Drop employees here
                                          </div>
                                        ) : (
                                          <div className="flex flex-wrap gap-1.5">
                                            {grpMembers.map((m) => (
                                              <span
                                                key={m.id}
                                                draggable={isAdmin}
                                                onDragStart={(e) => handleDragStartEmployee(e, m.id)}
                                                onDragEnd={handleDragEndEmployee}
                                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[11px] font-semibold text-blue-900"
                                              >
                                                <span>
                                                  {m.first_name} {m.last_name}
                                                </span>
                                                {isAdmin && (
                                                  <button
                                                    type="button"
                                                    onClick={() => handleRemoveUserFromGroup(m.id, grp.id)}
                                                    className="text-blue-400 hover:text-rose-600 cursor-pointer"
                                                    title={`Remove from ${grp.name}`}
                                                  >
                                                    <X className="w-3 h-3" />
                                                  </button>
                                                )}
                                              </span>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                )}
              </div>
            </div>
          </div>
        ) : activeTab === 'workers' ? (
          users.map((u) => (
            <div key={u.id} className="px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50 transition">
              <div className="flex items-center space-x-3.5 min-w-0">
                <div className="w-9 h-9 rounded-md bg-slate-100 text-slate-600 flex items-center justify-center font-bold text-xs shrink-0">
                  {u.first_name ? u.first_name[0] : 'W'}
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <Link
                      to={`/workers/${u.id}`}
                      className="text-xs font-bold text-slate-900 hover:text-amber-600 transition"
                    >
                      {u.first_name} {u.last_name}
                    </Link>
                    <span className={`text-[10px] uppercase font-bold px-1.5 py-0.2 rounded ${u.role === 'admin' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'
                      }`}>
                      {u.role}
                    </span>
                    <Link
                      to={`/workers/${u.id}`}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[10px] font-bold"
                      title="View worker profile, certifications & client QR code"
                    >
                      <QrCode className="w-3 h-3" />
                      <span>Profile &amp; QR</span>
                    </Link>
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

      {/* Modal: New / Edit Group */}
      {showGroupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-sm p-5 space-y-3 shadow-xl">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Layers className="w-4 h-4 text-blue-600" />
              <span>{editingGroupId ? 'Edit Group' : 'Create Division Group'}</span>
            </h3>
            <form onSubmit={handleSaveGroup} className="space-y-3">
              <div>
                <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">
                  Division *
                </label>
                <select
                  value={groupDivId}
                  onChange={(e) => setGroupDivId(e.target.value)}
                  required
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-md text-slate-900 text-xs"
                >
                  {divisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">
                  Group / Crew Name *
                </label>
                <input
                  type="text"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="e.g. Crew A, Night Shift, Rigging Team"
                  required
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-md text-slate-900 text-xs focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs uppercase font-semibold text-slate-600 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={groupDesc}
                  onChange={(e) => setGroupDesc(e.target.value)}
                  placeholder="Optional crew or shift notes"
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-md text-slate-900 text-xs focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowGroupModal(false)}
                  className="px-3 py-1 text-xs text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingGroup}
                  className="px-4 py-1 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-md text-xs cursor-pointer"
                >
                  {savingGroup ? 'Saving...' : 'Save Group'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
                  <option value="technician">Field Technician / Worker</option>
                  <option value="safety">Safety Officer</option>
                  <option value="division_manager">Division Manager (Division-Scoped)</option>
                  <option value="client_auditor">Read-Only Client Auditor</option>
                  <option value="admin">Corporate Administrator</option>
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
