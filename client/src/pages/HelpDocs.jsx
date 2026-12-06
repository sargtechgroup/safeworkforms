import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Search,
  ChevronDown,
  ChevronRight,
  Printer,
  ExternalLink,
  FileText
} from 'lucide-react';
import { DOC_CATEGORIES } from '../data/helpManualData';

export default function HelpDocs() {
  const [search, setSearch] = useState('');
  const [expandedCats, setExpandedCats] = useState(() =>
    Object.fromEntries(DOC_CATEGORIES.map((c) => [c.id, true]))
  );
  const [activeSubId, setActiveSubId] = useState('sec-1-1');

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return DOC_CATEGORIES;
    return DOC_CATEGORIES.map((cat) => {
      const catMatches =
        cat.title.toLowerCase().includes(q) || cat.summary.toLowerCase().includes(q);
      const matchingSubs = cat.subcategories.filter(
        (sub) =>
          catMatches ||
          sub.title.toLowerCase().includes(q) ||
          sub.overview.toLowerCase().includes(q) ||
          sub.steps.some((s) => s.toLowerCase().includes(q)) ||
          (sub.note && sub.note.toLowerCase().includes(q))
      );
      if (matchingSubs.length === 0) return null;
      return { ...cat, subcategories: matchingSubs };
    }).filter(Boolean);
  }, [search]);

  const scrollToSection = (id) => {
    setActiveSubId(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const toggleCategory = (catId) => {
    setExpandedCats((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  const totalArticles = DOC_CATEGORIES.reduce((sum, c) => sum + c.subcategories.length, 0);

  return (
    <div className="flex-1 bg-white min-h-full flex flex-col">
      {/* Header */}
      <div className="border-b border-slate-200 px-5 sm:px-8 py-5 bg-white flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <BookOpen className="w-4 h-4 text-slate-700" />
            <span>SafetyDocs Enterprise Documentation</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight mt-1">
            Help Center and Operations Manual
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Comprehensive system reference organized by category and procedure ({DOC_CATEGORIES.length} Categories, {totalArticles} Topics).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search documentation..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-md text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-slate-900"
            />
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-md text-xs transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Manual</span>
          </button>
        </div>
      </div>

      {/* Main Layout: Sticky Left Table of Contents + Right Documentation Body */}
      <div className="flex-1 flex flex-col lg:flex-row max-w-7xl w-full mx-auto">
        {/* Sticky Left Table of Contents Navigation */}
        <aside className="lg:w-72 lg:min-w-[18rem] border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/60 p-4 lg:sticky lg:top-0 lg:h-[calc(100vh-4rem)] lg:overflow-y-auto print:hidden">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 pb-2.5 mb-2 border-b border-slate-200">
            Table of Contents
          </div>
          <nav className="space-y-1.5">
            {filteredCategories.map((cat) => {
              const isOpen = expandedCats[cat.id] !== false;
              return (
                <div key={cat.id} className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => toggleCategory(cat.id)}
                    className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded text-left text-xs font-bold text-slate-800 hover:bg-slate-200/60 cursor-pointer"
                  >
                    <span className="truncate">
                      {cat.number}. {cat.title}
                    </span>
                    {isOpen ? (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="pl-3 ml-2 border-l border-slate-200 space-y-0.5 py-0.5">
                      {cat.subcategories.map((sub) => {
                        const active = activeSubId === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => scrollToSection(sub.id)}
                            className={`w-full text-left px-2 py-1.5 rounded text-[11px] leading-snug transition cursor-pointer ${
                              active
                                ? 'bg-slate-900 text-white font-semibold'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                            }`}
                          >
                            <span className="font-mono mr-1.5 opacity-75">{sub.number}</span>
                            <span>{sub.title}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </aside>

        {/* Documentation Content */}
        <div className="flex-1 p-5 sm:p-8 lg:p-10 space-y-10 min-w-0">
          {/* Document-Level Table of Contents Summary Card */}
          {!search.trim() && (
            <section className="border border-slate-200 rounded-lg bg-slate-50/70 p-5 sm:p-6">
              <div className="flex items-center gap-2 pb-3 mb-4 border-b border-slate-200">
                <FileText className="w-4 h-4 text-slate-700" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                  Document Table of Contents
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {DOC_CATEGORIES.map((cat) => (
                  <div key={cat.id} className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => scrollToSection(cat.id)}
                      className="text-xs font-bold text-slate-900 hover:underline text-left cursor-pointer"
                    >
                      Section {cat.number}: {cat.title}
                    </button>
                    <ul className="space-y-1 pl-3 border-l border-slate-300">
                      {cat.subcategories.map((sub) => (
                        <li key={sub.id}>
                          <button
                            type="button"
                            onClick={() => scrollToSection(sub.id)}
                            className="text-xs text-slate-600 hover:text-slate-900 hover:underline text-left cursor-pointer"
                          >
                            <span className="font-mono text-[11px] text-slate-400 mr-1.5">{sub.number}</span>
                            {sub.title}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Categories & Subcategories Articles */}
          {filteredCategories.length === 0 ? (
            <div className="p-10 text-center border border-slate-200 rounded-lg text-xs text-slate-500">
              No documentation topics matched &ldquo;{search}&rdquo;. Try a different keyword.
            </div>
          ) : (
            filteredCategories.map((cat) => (
              <section key={cat.id} id={cat.id} className="space-y-6 scroll-mt-6">
                <div className="border-b-2 border-slate-900 pb-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-slate-500">
                    Category {cat.number}
                  </p>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">
                    {cat.number}. {cat.title}
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">{cat.summary}</p>
                </div>

                <div className="space-y-6">
                  {cat.subcategories.map((sub) => (
                    <article
                      key={sub.id}
                      id={sub.id}
                      className="border border-slate-200 rounded-lg p-5 sm:p-6 bg-white space-y-4 scroll-mt-6"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-100">
                        <div>
                          <h3 className="text-sm sm:text-base font-bold text-slate-900">
                            <span className="font-mono text-slate-500 mr-2">{sub.number}</span>
                            {sub.title}
                          </h3>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                              Applicable Roles:
                            </span>
                            {sub.roles.map((r) => (
                              <span
                                key={r}
                                className="px-2 py-0.5 bg-slate-100 border border-slate-200 rounded text-[10px] font-semibold text-slate-700"
                              >
                                {r}
                              </span>
                            ))}
                          </div>
                        </div>

                        {sub.route && (
                          <Link
                            to={sub.route}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded text-[11px] font-semibold text-slate-700 print:hidden"
                          >
                            <span>Open Module</span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        )}
                      </div>

                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                        {sub.overview}
                      </p>

                      <div className="space-y-2">
                        <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Standard Operating Procedure
                        </h4>
                        <ol className="list-decimal list-outside pl-5 space-y-1.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
                          {sub.steps.map((step, idx) => (
                            <li key={idx}>{step}</li>
                          ))}
                        </ol>
                      </div>

                      {sub.note && (
                        <div className="p-3.5 bg-slate-50 border-l-4 border-slate-700 rounded-r text-xs text-slate-700 leading-relaxed">
                          <span className="font-bold uppercase tracking-wide text-slate-900 mr-1.5">
                            Compliance Note:
                          </span>
                          {sub.note}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
