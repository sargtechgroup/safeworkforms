import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import {
  FileText,
  Plus,
  ChevronRight,
  Search,
  Filter,
  CheckCircle2,
  Pencil
} from 'lucide-react';

export default function FormsList({ activeDivision }) {
  const { token, isAdmin, canViewAudits } = useAuth();
  const canManageForms = isAdmin || canViewAudits;
  const [forms, setForms] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [selectedDivision, setSelectedDivision] = useState(activeDivision ? String(activeDivision.id) : 'all');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (activeDivision) {
      setSelectedDivision(String(activeDivision.id));
    } else {
      setSelectedDivision('all');
    }
  }, [activeDivision]);

  useEffect(() => {
    async function loadForms() {
      try {
        const headers = { Authorization: `Bearer ${token}` };
        const [fRes, dRes] = await Promise.all([
          fetch('/api/forms', { headers }),
          fetch('/api/divisions', { headers })
        ]);
        if (fRes.ok) setForms(await fRes.json());
        if (dRes.ok) setDivisions(await dRes.json());
      } catch (err) {
        console.error('Error loading forms:', err);
      } finally {
        setLoading(false);
      }
    }
    loadForms();
  }, [token]);

  const filteredForms = forms.filter((f) => {
    const matchesDiv = selectedDivision === 'all' || String(f.division_id) === String(selectedDivision);
    const matchesSearch = !searchTerm.trim() || f.title?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesDiv && matchesSearch;
  });

  return (
    <div className="flex-1 bg-white min-h-full flex flex-col">
      {/* Top Action Bar */}
      <div className="border-b border-slate-200 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white">
        <div>
          <h1 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <FileText className="w-5 h-5 text-amber-500" />
            <span>Safety Forms</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Select a safety document or inspection checklist to fill and sign.
          </p>
        </div>

        {canManageForms && (
          <Link
            to="/form-builder"
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs transition"
          >
            <Plus className="w-4 h-4" />
            <span>Create / Convert PDF or Word</span>
          </Link>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="px-6 py-3 border-b border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50/50">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search forms..."
            className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-900 focus:outline-none focus:border-amber-500"
          />
        </div>

        {/* Division Filter Pills */}
        <div className="flex items-center space-x-1 overflow-x-auto w-full sm:w-auto">
          <button
            onClick={() => setSelectedDivision('all')}
            className={`px-2.5 py-1 text-xs rounded-md font-medium transition cursor-pointer ${selectedDivision === 'all'
                ? 'bg-slate-900 text-white font-bold'
                : 'text-slate-600 hover:bg-slate-200/60'
              }`}
          >
            All
          </button>
          {divisions.map((d) => (
            <button
              key={d.id}
              onClick={() => setSelectedDivision(String(d.id))}
              className={`px-2.5 py-1 text-xs rounded-md font-medium whitespace-nowrap transition cursor-pointer ${selectedDivision === String(d.id)
                  ? 'bg-slate-900 text-white font-bold'
                  : 'text-slate-600 hover:bg-slate-200/60'
                }`}
            >
              {d.name}
            </button>
          ))}
        </div>
      </div>

      {/* Forms Flat List */}
      <div className="flex-1 divide-y divide-slate-100">
        {filteredForms.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-sm">
            No safety forms found matching the selected filter.
          </div>
        ) : (
          filteredForms.map((form) => {
            let fieldCount = 0;
            try {
              fieldCount = JSON.parse(form.fields_json || '[]').length;
            } catch (e) { }

            return (
              <div
                key={form.id}
                className="flex items-center justify-between px-4 sm:px-6 py-4 hover:bg-slate-50 transition group gap-2"
              >
                <Link
                  to={`/forms/${form.id}/sign`}
                  className="flex items-center space-x-3 min-w-0 pr-2 flex-1 cursor-pointer"
                >
                  <div className="p-2 bg-slate-100 text-slate-500 group-hover:text-amber-600 group-hover:bg-amber-50 rounded-md transition shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-sm font-semibold text-slate-900 truncate group-hover:text-amber-700 transition">
                        {form.title}
                      </h3>
                      <span className="text-[10px] font-medium px-2 py-0.5 bg-slate-100 text-slate-600 rounded whitespace-nowrap">
                        {form.division_name || 'General'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                      {form.description || `${fieldCount} verification items • Digital touch signature required`}
                    </p>
                  </div>
                </Link>

                <div className="flex items-center space-x-3 shrink-0">
                  <div className="hidden sm:flex items-center space-x-1 text-xs text-slate-400">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    <span>{form.total_submissions || 0} Signed</span>
                  </div>
                  {canManageForms && (
                    <Link
                      to={`/form-builder/${form.id}`}
                      className="inline-flex items-center space-x-1 px-2.5 py-1 bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-amber-900 border border-slate-200 hover:border-amber-300 rounded text-xs font-semibold transition"
                      title="Edit Form Template"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Edit</span>
                    </Link>
                  )}
                  <Link to={`/forms/${form.id}/sign`}>
                    <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-slate-600 group-hover:translate-x-0.5 transition" />
                  </Link>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
