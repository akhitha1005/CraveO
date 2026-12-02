import { Bot, MessageSquare, RotateCcw, Send, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../services/api.ts';
import type { ChatMessage } from '../shared/types.ts';

const SUGGESTED_QUESTIONS = [
  'What can I order under ₹200?',
  'Show me vegetarian food',
  'Which restaurant has the highest rating?',
  'Where is my latest order?',
  'What payment methods & coupons are available?',
];

export function ChatbotWidget() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Show chatbot on customer-facing pages (and for guests/customers)
  const hiddenForPartnerRole =
    user && (user.role === 'admin' || user.role === 'delivery_partner' || user.role === 'restaurant');

  useEffect(() => {
    if (open) {
      apiFetch<{ messages: ChatMessage[] }>('/chat/history')
        .then((res) => setMessages(res.messages))
        .catch(() => {});
    }
  }, [open, user]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  if (hiddenForPartnerRole) return null;

  const sendMessage = async (textToSend?: string) => {
    const query = (textToSend ?? input).trim();
    if (!query || loading) return;
    setErrorMsg(null);
    if (!textToSend) setInput('');

    const optimisticUser: ChatMessage = {
      id: `temp_${Date.now()}`,
      sessionId: 'local',
      role: 'user',
      content: query,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setLoading(true);

    try {
      const res = await apiFetch<{ message: ChatMessage }>('/chat/message', {
        method: 'POST',
        body: JSON.stringify({ message: query }),
      });
      setMessages((prev) => [...prev, res.message]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to reach CraveO Assistant right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleClear = async () => {
    try {
      await apiFetch('/chat/history', { method: 'DELETE' });
      setMessages([]);
      setErrorMsg(null);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#17243A] text-white shadow-xl hover:bg-[#17243A]/95 transition-transform hover:-translate-y-0.5 border border-white/10"
          aria-label="Open CraveO Assistant"
        >
          <MessageSquare className="w-5 h-5 text-[#F47738]" />
          <span className="text-sm font-semibold whitespace-nowrap">CraveO Concierge</span>
        </button>
      ) : (
        <div className="w-[340px] sm:w-[390px] h-[520px] max-h-[80vh] rounded-2xl bg-white border border-[#17243A]/15 shadow-2xl flex flex-col overflow-hidden">
          <div className="px-4 py-3.5 bg-[#17243A] text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#F47738] text-white flex items-center justify-center">
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold leading-tight">CraveO Concierge</h3>
                <p className="text-[11px] text-white/70">Menu, orders & recommendations</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleClear}
                title="Clear conversation"
                aria-label="Clear conversation"
                className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close assistant"
                className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FFF9F3]">
            <div className="rounded-2xl bg-white border border-[#17243A]/10 p-3.5 text-xs text-[#17243A] leading-relaxed">
              Hi{user ? ` ${user.name.split(' ')[0]}` : ''}! Ask me for dishes under a budget,
              vegetarian picks, highest-rated restaurants, coupons, or live updates on your order.
            </div>

            {messages.length === 0 && (
              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-semibold text-[#17243A]/60 px-1">
                  Try asking:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage(q)}
                      className="text-left text-xs px-3 py-1.5 rounded-xl bg-white border border-[#17243A]/12 text-[#17243A] hover:border-[#F47738] hover:text-[#F47738] transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-[#F47738] text-white'
                      : 'bg-white border border-[#17243A]/10 text-[#17243A]'
                  }`}
                >
                  {m.content}
                </div>
                {m.suggestedLinks && m.suggestedLinks.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {m.suggestedLinks.map((lnk) => (
                      <button
                        key={lnk.to}
                        type="button"
                        onClick={() => {
                          navigate(lnk.to);
                          setOpen(false);
                        }}
                        className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[#FFE7D5] text-[#17243A] hover:bg-[#F47738] hover:text-white transition-colors"
                      >
                        {lnk.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-start">
                <div className="rounded-2xl bg-white border border-[#17243A]/10 px-3.5 py-2.5 text-xs text-[#17243A]/65">
                  Checking menus & order records...
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-800">
                {errorMsg}
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 bg-white border-t border-[#17243A]/10 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about dishes, prices, or orders..."
              className="flex-1 px-3.5 py-2 text-xs rounded-xl border border-[#17243A]/15 focus:outline-none focus:border-[#F47738]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="p-2.5 rounded-xl bg-[#F47738] text-white hover:bg-[#DF6426] disabled:opacity-50 transition-colors"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
