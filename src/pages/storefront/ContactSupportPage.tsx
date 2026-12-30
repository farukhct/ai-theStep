import React, { useState } from 'react';
import { Phone, Mail, MapPin, ChevronDown, Send, CheckCircle2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useAuth } from '../../context/AuthContext';

const FAQS = [
  {
    q: 'How long does delivery take inside and outside Dhaka?',
    a: 'Orders inside Dhaka are delivered within 24–48 hours. Nationwide deliveries across all 64 districts typically arrive within 2–4 business days.'
  },
  {
    q: 'Which online payment methods are supported?',
    a: 'We support instant checkout via bKash, Nagad, Rocket, Upay, Visa, Mastercard, American Express, Internet Banking, and Cash on Delivery (COD).'
  },
  {
    q: 'What is your return and replacement policy?',
    a: 'Most items include a 7-day easy return or replacement guarantee if unused and in original packaging. Electronics carry official brand warranty coverage.'
  },
  {
    q: 'How do I track my order or download an invoice?',
    a: 'Visit the Track Order page anytime with your order number (e.g., SD-26-8891) or mobile number to view live delivery updates and print your invoice.'
  }
];

export const ContactSupportPage: React.FC = () => {
  const { websiteSettings, submitSupportMessage } = useStore();
  const { currentUser } = useAuth();
  const [openFaq, setOpenFaq] = useState<number>(0);

  const [name, setName] = useState(currentUser?.displayName || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [phone, setPhone] = useState(currentUser?.phoneNumber || '');
  const [subject, setSubject] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdTicket, setCreatedTicket] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const ticket = await submitSupportMessage({
        name,
        email,
        phone: phone || undefined,
        subject,
        orderNumber: orderNumber || undefined,
        message
      });
      setCreatedTicket(ticket.ticketNumber);
      setSubject('');
      setOrderNumber('');
      setMessage('');
    } catch (err: any) {
      setError(err?.message || 'Unable to submit your message right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10">
      <div className="max-w-2xl">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#292933]">Contact & Support</h1>
        <p className="text-sm text-neutral-500 mt-1.5">
          Need help with an order, payment, warranty, or return? Reach our team directly or send a support ticket below.
        </p>
      </div>

      {/* Contact Info Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-neutral-200 rounded-lg p-5 flex items-start gap-3.5">
          <Phone className="w-5 h-5 text-[#ff4300] shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Phone Hotline</p>
            <p className="text-base font-bold text-[#292933] font-mono-num mt-1">{websiteSettings.supportPhone}</p>
            <p className="text-xs text-neutral-500 mt-0.5">{websiteSettings.supportPhoneHours}</p>
          </div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-lg p-5 flex items-start gap-3.5">
          <Mail className="w-5 h-5 text-[#008ED2] shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Email Support</p>
            <p className="text-base font-bold text-[#292933] mt-1 break-all">{websiteSettings.supportEmail}</p>
            <p className="text-xs text-neutral-500 mt-0.5">Replies within 24 hours</p>
          </div>
        </div>
        <div className="bg-white border border-neutral-200 rounded-lg p-5 flex items-start gap-3.5">
          <MapPin className="w-5 h-5 text-[#1b8a3a] shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Office & Hub</p>
            <p className="text-sm font-medium text-[#292933] mt-1 leading-snug">{websiteSettings.address}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Support Form */}
        <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-lg p-6 sm:p-8">
          <h2 className="text-lg font-bold text-[#292933] mb-1">Send a Support Message</h2>
          <p className="text-xs text-neutral-500 mb-6">Our support team logs every request straight into the admin inbox.</p>

          {createdTicket && (
            <div className="mb-5 bg-emerald-50 border border-emerald-200 rounded-lg p-4 flex items-start gap-3 text-sm text-emerald-800">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Ticket {createdTicket} submitted</p>
                <p className="text-xs mt-0.5">Thank you for reaching out. We will respond to your email shortly.</p>
              </div>
            </div>
          )}

          {error && (
            <div className="mb-4 bg-red-50 border border-red-200 rounded p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-neutral-200 rounded focus:outline-none focus:border-[#ff4300]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-neutral-200 rounded focus:outline-none focus:border-[#ff4300]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">Phone Number</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full px-3.5 py-2 text-sm border border-neutral-200 rounded focus:outline-none focus:border-[#ff4300]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">Order Number (optional)</label>
                <input
                  type="text"
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  placeholder="e.g., SD-26-8891"
                  className="w-full px-3.5 py-2 text-sm border border-neutral-200 rounded focus:outline-none focus:border-[#ff4300]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Subject *</label>
              <input
                type="text"
                required
                minLength={3}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Order status, payment issue, product inquiry..."
                className="w-full px-3.5 py-2 text-sm border border-neutral-200 rounded focus:outline-none focus:border-[#ff4300]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Message *</label>
              <textarea
                required
                minLength={10}
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe how we can help you..."
                className="w-full px-3.5 py-2 text-sm border border-neutral-200 rounded focus:outline-none focus:border-[#ff4300]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#ff4300] hover:bg-[#d93800] disabled:opacity-60 text-white text-sm font-semibold rounded cursor-pointer transition-colors"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Sending...' : 'Submit Support Request'}</span>
            </button>
          </form>
        </div>

        {/* FAQ Accordion */}
        <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-lg p-6">
          <h2 className="text-lg font-bold text-[#292933] mb-4">Frequently Asked Questions</h2>
          <div className="divide-y divide-neutral-200">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-3.5 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full flex items-center justify-between gap-3 text-left text-sm font-semibold text-[#292933] cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown className={`w-4 h-4 text-neutral-400 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen && <p className="text-xs text-neutral-600 leading-relaxed mt-2">{item.a}</p>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
