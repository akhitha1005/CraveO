import { ChevronDown, Mail, MapPin, Phone, Send } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '../../context/ToastContext.tsx';
import { apiFetch } from '../../services/api.ts';

const FAQS = [
  {
    q: 'What payment methods are supported on CraveO?',
    a: 'CraveO supports Cash on Delivery (COD), simulated UPI, and simulated Debit/Credit Card checkout for academic demonstration. No real card numbers are collected or stored.',
  },
  {
    q: 'Can I cancel an order after placing it?',
    a: 'Yes. You can cancel any order directly from your Customer Dashboard (or via the CraveO Assistant with confirmation) while it is in Pending or Accepted status.',
  },
  {
    q: 'How do restaurant registrations get approved?',
    a: 'New restaurant owners can register directly from the Sign Up page. Their kitchen appears in an Administrator review queue and goes live as soon as an Admin approves it.',
  },
  {
    q: 'Does CraveO use live GPS coordinates?',
    a: 'CraveO currently uses structured milestone-based delivery tracking (Assigned, Picked Up, Out for Delivery, Delivered) and is architected for future Google Maps API integration.',
  },
];

export function ContactPage() {
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, subject, message }),
      });
      showToast(res.message, 'success');
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to send message', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#FFF9F3] py-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Contact Form */}
        <div className="lg:col-span-7 rounded-2xl bg-white border border-[#17243A]/10 p-6 sm:p-8">
          <h1 className="text-3xl font-bold text-[#17243A] font-display">Contact CraveO Support</h1>
          <p className="mt-1.5 text-sm text-[#17243A]/70">
            Have a question about an order, restaurant onboarding, or feedback? Send us a ticket.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#17243A] mb-1">Your Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full name"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#17243A]/15 focus:outline-none focus:border-[#F47738]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#17243A] mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#17243A]/15 focus:outline-none focus:border-[#F47738]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#17243A] mb-1">Subject</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Order inquiry, partnership, or feedback"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#17243A]/15 focus:outline-none focus:border-[#F47738]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#17243A] mb-1">Message</label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe how our team can help..."
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#17243A]/15 focus:outline-none focus:border-[#F47738]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 rounded-xl bg-[#F47738] text-white text-sm font-semibold hover:bg-[#DF6426] disabled:opacity-60 transition-colors inline-flex items-center gap-2"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Sending...' : 'Submit Support Request'}
            </button>
          </form>
        </div>

        {/* Support Info & FAQ */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl bg-[#17243A] text-white p-6 space-y-4">
            <h2 className="text-lg font-bold font-display">Customer Care Channels</h2>
            <div className="space-y-3 text-sm text-white/80">
              <div className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-[#F47738] shrink-0" />
                <span>support@craveo.in</span>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-[#F47738] shrink-0" />
                <span>+91 40 4820 9900</span>
              </div>
              <div className="flex items-center gap-3">
                <MapPin className="w-4 h-4 text-[#F47738] shrink-0" />
                <span>Road No. 12, Banjara Hills, Hyderabad</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#17243A]/10 p-6 space-y-3">
            <h2 className="text-lg font-bold text-[#17243A] font-display">
              Frequently Asked Questions
            </h2>
            <div className="divide-y divide-[#17243A]/10">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q} className="py-3">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full flex items-center justify-between gap-3 text-left text-sm font-semibold text-[#17243A]"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180 text-[#F47738]' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-2 text-xs text-[#17243A]/75 leading-relaxed">{item.a}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
