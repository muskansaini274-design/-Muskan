import React, { useState } from 'react';
import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch } from '../lib/api';
import { StoreMap } from '../components/StoreMap';
import { SeoHead } from '../components/SeoHead';

export function ContactPage() {
  const { showToast, storeConfig } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('Sizing & Fit Enquiry');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone, subject, message }),
      });
      setSubmittedMsg(res.message);
      setName('');
      setEmail('');
      setPhone('');
      setMessage('');
      showToast('Enquiry sent successfully.');
    } catch (err: any) {
      showToast(err.message || 'Unable to send enquiry.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-12">
      <SeoHead
        title="Contact Smridhi Fashions | Tank Road, Delhi"
        description="Reach Vibe & Fit by Smridhi Fashions via WhatsApp, phone (9313739650), email, or visit our Dev Nagar, Tank Road, Delhi studio."
      />

      <div className="max-w-2xl">
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#243B5A]">
          Customer Support &amp; Studio
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#171717] mt-2">
          Get in Touch With Smridhi Fashions
        </h1>
        <p className="text-sm text-neutral-600 mt-3 leading-relaxed">
          Have a question about waist sizing, bulk retail enquiries, or an active order? Connect directly with our Tank Road, Delhi team via WhatsApp, call, email, or the enquiry form below.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Direct Contact Channels & Business Hours */}
        <div className="lg:col-span-5 space-y-6">
          <div className="p-6 bg-[#F4F4F4] rounded-lg space-y-5">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#243B5A] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-[#171717]">Business Address</h2>
                <p className="text-sm text-neutral-600 mt-1 leading-relaxed">
                  {storeConfig.contactAddress}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-[#243B5A] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-[#171717]">Phone &amp; WhatsApp</h2>
                <p className="text-sm font-mono text-neutral-700 mt-1">{storeConfig.contactPhone}</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <a
                    href={`https://wa.me/${storeConfig.whatsappNumber}?text=Hello%20${encodeURIComponent(storeConfig.brandName)}%2C%20I%20would%20like%20assistance%20with%20Vibe%20%26%20Fit%20jeans.`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#171717] text-white text-xs font-medium rounded-md hover:bg-[#243B5A] transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> Chat on WhatsApp
                  </a>
                  <a
                    href={`tel:${storeConfig.contactPhone.replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-neutral-300 bg-white text-[#171717] text-xs font-medium rounded-md hover:border-[#171717]"
                  >
                    <Phone className="w-3.5 h-3.5" /> Call Now
                  </a>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Mail className="w-5 h-5 text-[#243B5A] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-[#171717]">Email</h2>
                <a
                  href={`mailto:${storeConfig.contactEmail}`}
                  className="text-sm text-[#243B5A] hover:underline mt-1 inline-block"
                >
                  {storeConfig.contactEmail}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3 pt-3 border-t border-neutral-200">
              <Clock className="w-5 h-5 text-[#243B5A] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-[#171717]">Business Hours</h2>
                <p className="text-xs text-neutral-600 mt-1">{storeConfig.businessHours}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Contact Enquiry Form */}
        <div className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            className="p-6 sm:p-8 border border-neutral-200 rounded-lg bg-white space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-[#171717]">Send an Enquiry</h2>

            {submittedMsg && (
              <div className="p-4 bg-[#F4F4F4] border border-neutral-200 rounded-md text-sm text-[#243B5A]">
                {submittedMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Your Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Email *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Phone / WhatsApp
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Topic *</label>
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md bg-white"
                >
                  <option>Sizing &amp; Fit Enquiry</option>
                  <option>Order Status / Exchange</option>
                  <option>Wholesale / Bulk Denim Order</option>
                  <option>General Feedback</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Message *</label>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us how we can help..."
                className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 bg-[#171717] text-white text-sm font-semibold rounded-md hover:bg-[#243B5A] transition-colors"
            >
              {submitting ? 'Sending...' : 'Submit Enquiry'}
            </button>
          </form>
        </div>
      </div>

      {/* Interactive Google Map */}
      <div className="mt-12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <h2 className="font-display text-xl font-bold text-[#171717]">
            Find Us in Dev Nagar, Tank Road, Delhi
          </h2>
          <a
            href="https://www.google.com/maps/dir/?api=1&destination=28.6538,77.1856"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-medium text-[#243B5A] underline underline-offset-4"
          >
            Get Directions in Google Maps
          </a>
        </div>
        <StoreMap />
      </div>
    </div>
  );
}
