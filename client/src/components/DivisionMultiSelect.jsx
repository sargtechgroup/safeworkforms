import React from 'react';
import { Globe, Check } from 'lucide-react';

/**
 * Multi-division picker supporting:
 *  - All Divisions (value = [])
 *  - One or multiple specific divisions (value = [id1, id2, ...])
 */
export default function DivisionMultiSelect({
  divisions = [],
  value = [],
  onChange,
  label = 'Assigned Divisions'
}) {
  const selectedIds = Array.isArray(value) ? value.map(Number) : [];
  const isAll = selectedIds.length === 0;

  const toggleDivision = (divId) => {
    const idNum = Number(divId);
    if (selectedIds.includes(idNum)) {
      onChange(selectedIds.filter((id) => id !== idNum));
    } else {
      onChange([...selectedIds, idNum]);
    }
  };

  return (
    <div className="space-y-1.5">
      {label && (
        <label className="block text-[11px] font-bold text-slate-600 uppercase">
          {label}
        </label>
      )}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => onChange([])}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border transition cursor-pointer ${
            isAll
              ? 'bg-amber-500 border-amber-500 text-slate-950 shadow-2xs'
              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Globe className="w-3 h-3" />
          <span>All Divisions</span>
        </button>

        {divisions.map((div) => {
          const active = selectedIds.includes(Number(div.id));
          return (
            <button
              key={div.id}
              type="button"
              onClick={() => toggleDivision(div.id)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border transition cursor-pointer ${
                active
                  ? 'bg-blue-600 border-blue-600 text-white shadow-2xs'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {active && <Check className="w-3 h-3" />}
              <span>{div.name}</span>
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-slate-400">
        {isAll
          ? 'Visible in all divisions.'
          : `Assigned to ${selectedIds.length} ${selectedIds.length === 1 ? 'division' : 'divisions'}. Click "All Divisions" to share everywhere.`}
      </p>
    </div>
  );
}
