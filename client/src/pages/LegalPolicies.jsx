import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ShieldCheck,
  FileText,
  Printer,
  ArrowLeft,
  Lock,
  CheckCircle2,
  Mail
} from 'lucide-react';
import { LEGAL_POLICIES, POLICY_METADATA } from '../data/legalPoliciesData';
import { useAuth } from '../context/useAuth';

export default function LegalPolicies({ defaultPolicyId = null }) {
  const { user } = useAuth();
  const location = useLocation();
  const [activeId, setActiveId] = useState(defaultPolicyId || LEGAL_POLICIES[0].id);

  useEffect(() => {
    if (defaultPolicyId) {
      setActiveId(defaultPolicyId);
      const el = document.getElementById(defaultPolicyId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (location.hash) {
      const hashId = location.hash.replace('#', '');
      if (LEGAL_POLICIES.some((p) => p.id === hashId)) {
        setActiveId(hashId);
        const el = document.getElementById(hashId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }, [defaultPolicyId, location.hash]);

  const scrollToPolicy = (id) => {
    setActiveId(id);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-full bg-slate-50/50">
      {/* Top Corporate Header */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-8 py-5">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-600 mb-1">
              <ShieldCheck className="w-4 h-4" />
              <span>Trust, Privacy &amp; Information Governance Center</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900">
              Privacy Policy, Information Security &amp; Legal Policies
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {POLICY_METADATA.platformName} &bull; Version {POLICY_METADATA.version} &bull; Effective{' '}
              {POLICY_METADATA.effectiveDate} &bull; Last Updated {POLICY_METADATA.lastUpdated}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!user && (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </Link>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Layout: Sticky TOC + Policy Body */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sticky Table of Contents */}
        <aside className="lg:col-span-3 print:hidden">
          <div className="sticky top-6 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wide text-slate-700">
              Policy Directory
            </div>
            <nav className="divide-y divide-slate-100">
              {LEGAL_POLICIES.map((pol) => (
                <button
                  key={pol.id}
                  type="button"
                  onClick={() => scrollToPolicy(pol.id)}
                  className={`w-full text-left px-4 py-3 text-xs transition cursor-pointer flex items-center gap-2 ${
                    activeId === pol.id
                      ? 'bg-amber-50 text-slate-900 font-bold border-l-4 border-amber-500'
                      : 'text-slate-600 hover:bg-slate-50 font-medium'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                  <span>
                    {pol.number}. {pol.shortTitle}
                  </span>
                </button>
              ))}
            </nav>

            <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-2 text-[11px] text-slate-600">
              <div className="font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-emerald-600" />
                <span>Compliance Alignment</span>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                  <span>PIPEDA / Alberta &amp; BC PIPA</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                  <span>SOC 2 Security &amp; Audit Controls</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                  <span>Canadian OHS &amp; COR Retention</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                  <span>Provincial Electronic Signatures</span>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Full Policy Documents */}
        <div className="lg:col-span-9 space-y-6">
          {LEGAL_POLICIES.map((pol) => (
            <section
              key={pol.id}
              id={pol.id}
              className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden scroll-mt-6"
            >
              <div className="px-6 py-4 bg-slate-50 border-b border-slate-200">
                <h2 className="text-lg font-bold text-slate-900">{pol.title}</h2>
                <p className="text-xs text-slate-600 mt-1">{pol.summary}</p>
              </div>

              <div className="p-6 space-y-5">
                {pol.sections.map((sec, idx) => (
                  <div key={idx} className="space-y-2">
                    <h3 className="text-sm font-bold text-slate-900">{sec.heading}</h3>
                    {sec.body &&
                      sec.body.map((para, pIdx) => (
                        <p key={pIdx} className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                          {para}
                        </p>
                      ))}
                    {sec.bullets && (
                      <ul className="space-y-1.5 pl-4">
                        {sec.bullets.map((b, bIdx) => (
                          <li
                            key={bIdx}
                            className="text-xs sm:text-sm text-slate-700 leading-relaxed list-disc"
                          >
                            {b}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}

          {/* Governance Contacts Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Mail className="w-4 h-4 text-amber-600" />
                <span>Privacy &amp; Information Security Contacts</span>
              </div>
              <p className="text-xs text-slate-600">
                Jurisdiction: {POLICY_METADATA.jurisdiction}
              </p>
              <p className="text-xs text-slate-600">
                Privacy Officer: <span className="font-semibold text-slate-900">{POLICY_METADATA.privacyContact}</span> &bull; Security Team:{' '}
                <span className="font-semibold text-slate-900">{POLICY_METADATA.securityContact}</span>
              </p>
            </div>
            <div className="text-xs text-slate-500 shrink-0 text-left sm:text-right space-y-0.5">
              <div>Document Version {POLICY_METADATA.version} ({POLICY_METADATA.lastUpdated})</div>
              <div className="font-semibold text-slate-700">
                &copy; {POLICY_METADATA.copyrightYear} {POLICY_METADATA.copyrightHolder}. All rights reserved.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
