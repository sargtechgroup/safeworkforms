import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MessageSquare,
  X,
  Send,
  BookOpen,
  ExternalLink,
  RotateCcw,
  ShieldCheck
} from 'lucide-react';
import { queryOperationsManual } from '../data/helpManualData';

const SUGGESTED_QUESTIONS = [
  'How do I generate a safety training certificate?',
  'How does worker ticket approval work?',
  'How do I create a Pre-Use Equipment QR form?',
  'How do I verify SOC 2 audit logs?',
  'How do I edit folder permissions in Resources?'
];

const INITIAL_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  text: 'Hello, I am Safety Andrew. I can answer questions using the SafetyDocs Help Center and Operations Manual. Ask me about forms, certifications, LMS training, equipment inspections, permits, vendors, or SOC 2 compliance.'
};

export default function SafetyAndrew() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const endRef = useRef(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open]);

  const answerQuestion = (questionText) => {
    const trimmed = String(questionText || '').trim();
    if (!trimmed) return;

    const userMsg = { id: `u_${Date.now()}`, role: 'user', text: trimmed };
    const matches = queryOperationsManual(trimmed, 3);

    let replyMsg;
    if (matches.length === 0) {
      replyMsg = {
        id: `a_${Date.now() + 1}`,
        role: 'assistant',
        text: 'I did not find a direct match in the Operations Manual for that question. Try asking about Forms, Editable Images, Resources, WHMIS/SDS, CAPA, Incidents, Permits/LOTO, Equipment QR, Site Muster, Worker Profiles, Certifications, Training LMS, Vendors, Metrics, or SOC 2.',
        manualLink: '/help'
      };
    } else {
      const primary = matches[0];
      const related = matches.slice(1).map((m) => ({
        number: m.section.number,
        title: m.section.title,
        id: m.section.id
      }));

      replyMsg = {
        id: `a_${Date.now() + 1}`,
        role: 'assistant',
        sectionNumber: primary.section.number,
        sectionTitle: primary.section.title,
        categoryTitle: `${primary.category.number}. ${primary.category.title}`,
        roles: primary.section.roles,
        overview: primary.section.overview,
        steps: primary.section.steps,
        note: primary.section.note || null,
        route: primary.section.route || null,
        sectionId: primary.section.id,
        related
      };
    }

    setMessages((prev) => [...prev, userMsg, replyMsg]);
    setInput('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    answerQuestion(input);
  };

  const handleOpenManualSection = (sectionId) => {
    setOpen(false);
    navigate('/help');
    setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 150);
  };

  return (
    <div className="fixed bottom-16 md:bottom-5 right-4 md:right-5 z-50 print:hidden">
      {/* Launcher Button */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-full shadow-lg border border-slate-700 transition cursor-pointer"
          title="Ask Safety Andrew"
        >
          <ShieldCheck className="w-4 h-4 text-amber-400" />
          <span>Safety Andrew</span>
        </button>
      )}

      {/* Assistant Panel */}
      {open && (
        <div className="w-[calc(100vw-2rem)] sm:w-[400px] h-[540px] max-h-[80vh] bg-white border border-slate-300 rounded-xl shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-xs font-bold tracking-wide truncate">Safety Andrew</h2>
                <p className="text-[10px] text-slate-300 truncate">
                  Operations Manual and Compliance Assistant
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setMessages([INITIAL_MESSAGE])}
                title="Reset conversation"
                className="p-1.5 text-slate-300 hover:text-white rounded cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Close Safety Andrew"
                className="p-1.5 text-slate-300 hover:text-white rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-slate-50/70">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                {msg.role === 'user' ? (
                  <div className="max-w-[85%] px-3 py-2 rounded-lg bg-slate-900 text-white text-xs leading-relaxed">
                    {msg.text}
                  </div>
                ) : msg.sectionTitle ? (
                  <div className="w-full bg-white border border-slate-200 rounded-lg p-3.5 space-y-2.5 shadow-2xs text-xs">
                    <div className="border-b border-slate-100 pb-2">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Manual Reference {msg.sectionNumber}
                      </p>
                      <h3 className="text-xs font-bold text-slate-900 mt-0.5">{msg.sectionTitle}</h3>
                    </div>

                    <p className="text-slate-700 leading-relaxed">{msg.overview}</p>

                    <div className="space-y-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Procedure
                      </p>
                      <ol className="list-decimal list-outside pl-4 space-y-1 text-slate-700 leading-relaxed">
                        {msg.steps.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ol>
                    </div>

                    {msg.note && (
                      <div className="p-2.5 bg-slate-50 border-l-2 border-slate-700 text-[11px] text-slate-700">
                        <strong className="text-slate-900">Note: </strong>
                        {msg.note}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                      {msg.route && (
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            navigate(msg.route);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded text-[11px] cursor-pointer"
                        >
                          <span>Open Module</span>
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleOpenManualSection(msg.sectionId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded text-[11px] cursor-pointer"
                      >
                        <BookOpen className="w-3 h-3" />
                        <span>View in Manual</span>
                      </button>
                    </div>

                    {msg.related && msg.related.length > 0 && (
                      <div className="pt-1.5 space-y-1">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Related Topics
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {msg.related.map((rel) => (
                            <button
                              key={rel.id}
                              type="button"
                              onClick={() => answerQuestion(rel.title)}
                              className="px-2 py-0.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded text-[10px] font-semibold text-slate-700 cursor-pointer text-left"
                            >
                              {rel.number} {rel.title}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="max-w-[92%] bg-white border border-slate-200 rounded-lg p-3 text-xs text-slate-700 leading-relaxed space-y-2 shadow-2xs">
                    <p>{msg.text}</p>
                    {msg.manualLink && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          navigate(msg.manualLink);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded text-[11px] cursor-pointer"
                      >
                        <BookOpen className="w-3 h-3" />
                        <span>Open Operations Manual</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}

            {/* Suggested Quick Prompts on Initial Load */}
            {messages.length === 1 && (
              <div className="space-y-1.5 pt-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Common Questions
                </p>
                <div className="flex flex-col gap-1.5">
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => answerQuestion(q)}
                      className="text-left px-3 py-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 transition cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div ref={endRef} />
          </div>

          {/* Input Bar */}
          <form onSubmit={handleSubmit} className="p-2.5 bg-white border-t border-slate-200 flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Safety Andrew a question..."
              className="flex-1 px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-slate-900"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              className="p-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white rounded-lg cursor-pointer"
              title="Send"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
