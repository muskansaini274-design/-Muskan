import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ResilientImage } from '../components/ResilientImage';
import { SeoHead } from '../components/SeoHead';

export function AboutPage() {
  const { navigate } = useStore();
  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 space-y-12">
      <SeoHead
        title="About Smridhi Fashions | Vibe & Fit Men's Denim"
        description="Discover Smridhi Fashions — crafting modern, comfortable men's denim jeans in Tank Road, Delhi."
      />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-5">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#243B5A]">
            Our Heritage
          </p>
          <h1 className="font-display text-4xl font-bold text-[#171717] tracking-tight">
            Born in Delhi&apos;s Denim District. Built for Everyday India.
          </h1>
          <p className="text-base text-neutral-600 leading-relaxed">
            Smridhi Fashions started at 6180, Dev Nagar, Tank Road, Delhi with one straightforward belief: men shouldn&apos;t have to pay ₹4,000+ at a mall to get jeans with crisp tailoring, breathable ring-spun cotton, and fades that hold their character.
          </p>
          <p className="text-base text-neutral-600 leading-relaxed">
            Through our storefront <strong>Vibe &amp; Fit</strong>, we bring five calibrated silhouettes—Regular, Slim, Straight, Relaxed, and Baggy—directly from our cutting tables to customers across every Indian PIN code.
          </p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-6 py-3 bg-[#171717] text-white text-sm font-medium rounded-md hover:bg-[#243B5A]"
          >
            Shop the Collection
          </button>
        </div>
        <div className="lg:col-span-6 aspect-[4/3] rounded-lg overflow-hidden bg-[#F4F4F4]">
          <ResilientImage
            src="/src/assets/images/editorial_craftsmanship_denim_1795845227935.jpg"
            alt="Smridhi Fashions Tank Road Atelier"
            className="w-full h-full object-cover"
          />
        </div>
      </div>
    </div>
  );
}

export function SizeGuidePage() {
  const { sizes, navigate } = useStore();
  const [unit, setUnit] = useState<'in' | 'cm'>('in');

  const toCm = (val: string) => {
    const num = parseFloat(val);
    return Number.isNaN(num) ? val : `${(num * 2.54).toFixed(1)} cm`;
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14 space-y-10">
      <SeoHead
        title="Men's Denim Size & Fit Guide | Vibe & Fit"
        description="Find your exact waist, hip, and inseam measurements across Slim, Straight, Regular, Relaxed, and Baggy fits."
      />
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#171717]">Denim Size &amp; Fit Guide</h1>
          <p className="text-sm text-neutral-600 mt-1">
            All measurements are garment-washed and pre-shrunk for consistent sizing.
          </p>
        </div>
        <div className="inline-flex p-1 bg-[#F4F4F4] rounded-md self-start">
          <button
            type="button"
            onClick={() => setUnit('in')}
            className={`px-3 py-1 text-xs font-medium rounded ${
              unit === 'in' ? 'bg-white text-[#171717] shadow-sm' : 'text-neutral-600'
            }`}
          >
            Inches
          </button>
          <button
            type="button"
            onClick={() => setUnit('cm')}
            className={`px-3 py-1 text-xs font-medium rounded ${
              unit === 'cm' ? 'bg-white text-[#171717] shadow-sm' : 'text-neutral-600'
            }`}
          >
            Centimeters
          </button>
        </div>
      </div>

      <div className="overflow-x-auto border border-neutral-200 rounded-lg">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#F4F4F4] text-xs uppercase text-neutral-600">
            <tr>
              <th className="py-3 px-4 font-semibold">Waist Size</th>
              <th className="py-3 px-4 font-semibold">Actual Waist</th>
              <th className="py-3 px-4 font-semibold">Seat / Hip</th>
              <th className="py-3 px-4 font-semibold">Inseam Length</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200 font-mono tabular-nums">
            {sizes.map((s) => (
              <tr key={s.id}>
                <td className="py-3 px-4 font-semibold text-[#171717]">{s.label}</td>
                <td className="py-3 px-4">{unit === 'in' ? s.waistInches : toCm(s.waistInches)}</td>
                <td className="py-3 px-4">{unit === 'in' ? s.hipInches : toCm(s.hipInches)}</td>
                <td className="py-3 px-4">{unit === 'in' ? s.inseamInches : toCm(s.inseamInches)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[
          { fit: 'Slim Fit', desc: 'Trim through hip and thigh with a clean tapered ankle.' },
          { fit: 'Straight Fit', desc: 'Consistent straight line from knee to hem; classic silhouette.' },
          { fit: 'Regular Fit', desc: 'Balanced everyday rise and comfortable thigh room.' },
          { fit: 'Relaxed Fit', desc: 'Generous seat and thigh built for maximum breathability.' },
          { fit: 'Baggy Fit', desc: 'Wide-leg street cut engineered to stack cleanly on sneakers.' },
        ].map((f) => (
          <div key={f.fit} className="p-4 bg-[#F4F4F4] rounded-lg">
            <h3 className="font-display font-semibold text-sm text-[#171717]">{f.fit}</h3>
            <p className="text-xs text-neutral-600 mt-1">{f.desc}</p>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => navigate('/shop')}
        className="px-6 py-2.5 bg-[#171717] text-white text-xs font-medium rounded-md"
      >
        Shop by Your Size
      </button>
    </div>
  );
}

export function FaqPage() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const faqs = [
    {
      q: 'Do Vibe & Fit jeans shrink or bleed colour after washing?',
      a: 'All Smridhi Fashions denim undergoes enzyme pre-shrinking and sulphur/indigo colour-locking at our Delhi wash house. Wash cold inside-out and line dry in shade for maximum longevity.',
    },
    {
      q: 'How long does shipping take across India?',
      a: 'Delhi NCR orders arrive in 1–2 business days. Metro cities (Mumbai, Bengaluru, Hyderabad, Pune, Jaipur) take 2–4 business days. Rest of India takes 3–6 business days.',
    },
    {
      q: 'Is Cash on Delivery (COD) available?',
      a: 'Yes, Cash on Delivery and Pay-on-Delivery UPI are available across 19,000+ serviceable Indian PIN codes with zero extra COD surcharge.',
    },
    {
      q: 'How do 7-day size exchanges work?',
      a: 'If the waist or length isn\'t right, reach out on WhatsApp (+91 9313739650) or admin@smridhifashions.in within 7 days of delivery with tags intact for a free doorstep exchange pickup.',
    },
    {
      q: 'Which payment methods are accepted online?',
      a: 'We accept UPI (GPay, PhonePe, Paytm), Visa/Mastercard/RuPay Debit & Credit Cards, and Net Banking via Razorpay.',
    },
  ];

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
      <SeoHead
        title="Frequently Asked Questions | Vibe & Fit by Smridhi Fashions"
        description="Answers on sizing, denim care, Cash on Delivery, shipping timelines, and 7-day exchanges."
      />
      <h1 className="font-display text-3xl font-bold text-[#171717] mb-8">
        Frequently Asked Questions
      </h1>
      <div className="divide-y divide-neutral-200 border-y border-neutral-200">
        {faqs.map((item, i) => (
          <div key={item.q} className="py-4">
            <button
              type="button"
              onClick={() => setOpenIdx(openIdx === i ? null : i)}
              className="w-full flex items-center justify-between text-left gap-4"
            >
              <span className="font-medium text-sm text-[#171717]">{item.q}</span>
              <ChevronDown
                className={`w-4 h-4 text-neutral-500 transition-transform ${
                  openIdx === i ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openIdx === i && (
              <p className="mt-3 text-sm text-neutral-600 leading-relaxed">{item.a}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function PolicyPage({ type }: { type: 'shipping' | 'return' | 'privacy' | 'terms' }) {
  const { storeConfig } = useStore();
  const content = {
    shipping: {
      title: 'Shipping Policy',
      body: [
        storeConfig.shippingPolicyNote,
        `Shipping is complimentary on all orders of ₹${storeConfig.freeShippingThresholdInr.toLocaleString('en-IN')} and above. Orders below ₹${storeConfig.freeShippingThresholdInr.toLocaleString('en-IN')} carry a flat ₹${storeConfig.standardShippingInr} pan-India express delivery charge.`,
        'Once dispatched, your tracking ID and courier partner details are updated immediately under Track Order and My Account.',
      ],
    },
    return: {
      title: 'Return & Exchange Policy',
      body: [
        storeConfig.returnPolicyNote,
        'Items must be unworn, unwashed, and returned with original price tags and waist labels intact.',
        'Prepaid refunds are credited back to the original UPI/card source within 3–5 business days after quality inspection. COD refunds are transferred via UPI/IMPS.',
      ],
    },
    privacy: {
      title: 'Privacy Policy',
      body: [
        `${storeConfig.brandName} collects only the information necessary to fulfill your denim orders, save your preferred delivery addresses, and provide order updates.`,
        'Payment card or UPI credentials are processed securely through Razorpay and are never stored on our servers.',
        `For data deletion or privacy requests, email ${storeConfig.contactEmail}.`,
      ],
    },
    terms: {
      title: 'Terms & Conditions',
      body: [
        `All product prices on ${storeConfig.storeName} by ${storeConfig.brandName} are listed in Indian Rupees (INR) inclusive of applicable GST.`,
        'Promotional coupon codes cannot be stacked and are subject to minimum cart value rules verified on the server at checkout.',
        'All disputes are subject to Delhi jurisdiction.',
      ],
    },
  }[type];

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 space-y-5">
      <SeoHead
        title={`${content.title} | Vibe & Fit by Smridhi Fashions`}
        description={`${content.title} for Vibe & Fit by Smridhi Fashions men's denim online store.`}
      />
      <h1 className="font-display text-3xl font-bold text-[#171717]">{content.title}</h1>
      <div className="space-y-4 text-sm text-neutral-600 leading-relaxed">
        {content.body.map((para, idx) => (
          <p key={idx}>{para}</p>
        ))}
      </div>
    </div>
  );
}
