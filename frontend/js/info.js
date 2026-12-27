import { escapeHtml } from './api.js';
import { initLayout } from './layout.js';

const INFO_CONTENT = {
  'about-us': {
    title: 'About MINZO',
    body: [
      'MINZO (minzo.store) is a modern Indian e-commerce marketplace built around one simple promise: Everything You Love, For Less.',
      'We curate trending, aesthetic, cute, and genuinely useful lifestyle products—from warm bedroom lamps and soft plushies to desk organizers and thoughtful gifts—without inflated retail markups.',
    ],
  },
  'contact-us': {
    title: 'Contact Us',
    body: [
      'Need help with an order, product question, or feedback? Our customer support team is here for you.',
      'Email: support@minzo.store | Hours: Monday – Saturday, 10:00 AM to 7:00 PM IST.',
      'Location: Bengaluru, Karnataka, India.',
    ],
  },
  faqs: {
    title: 'Frequently Asked Questions',
    body: [
      'How do I place an order? Click Buy Now or Add to Cart on any product, enter your delivery address, and confirm your Cash on Delivery (COD) order—no account or login is required.',
      'How do I track my order? Open the Track Order page and enter either your Email ID or 10-digit Contact Number used during checkout.',
      'What are the shipping charges? Orders ₹499 and above qualify for FREE shipping. Orders below ₹499 have a flat ₹49 shipping fee.',
      'What payment method do you accept? We currently accept Cash on Delivery (COD) so you can pay when your order arrives at your doorstep.',
      'How long does delivery take? Standard shipping across India takes 3–7 business days depending on your PIN code.',
    ],
  },
  'shipping-policy': {
    title: 'Shipping Policy',
    body: [
      'Orders are processed and dispatched within 24–48 business hours after confirmation.',
      'Free shipping applies automatically on order subtotals of ₹499 or more. A flat ₹49 shipping charge applies on orders below ₹499.',
      'Delivery timelines range between 3–7 business days across serviceable Indian PIN codes.',
      'You can check live delivery updates anytime on the Track Order page using your Email ID or Contact Number.',
    ],
  },
  'return-refund-policy': {
    title: 'Return & Refund Policy',
    body: [
      'We offer a 7-day easy return or replacement window for damaged, defective, or incorrect items in unused condition with original packaging.',
      'To request a return, contact support@minzo.store with your Order Number and registered Contact Number or Email ID.',
      'Once pickup and quality verification are complete, Cash on Delivery (COD) order refunds are transferred via UPI or bank transfer within 5–7 business days.',
    ],
  },
  'privacy-policy': {
    title: 'Privacy Policy',
    body: [
      'MINZO respects your privacy. No account registration or password is required to shop on minzo.store.',
      'We only collect the contact and delivery details you enter at checkout (name, contact number, optional email, and shipping address) to process, deliver, and help you track your orders.',
      'Your browser stores your shopping cart, wishlist, and delivery address locally (localStorage) for faster repeat checkout—you can clear this anytime on the checkout page.',
      'We never sell or share your personal details with third parties outside of order delivery and customer support.',
    ],
  },
  'terms-conditions': {
    title: 'Terms & Conditions',
    body: [
      'By placing an order on minzo.store, you agree to provide accurate contact details, a valid 10-digit Indian mobile number, and a complete delivery address with a valid 6-digit PIN code.',
      'All orders are fulfilled on a Cash on Delivery (COD) basis; please ensure someone is available at the delivery address to receive and pay for the order.',
      'Product prices, offers, and stock availability are subject to change without prior notice.',
    ],
  },
};

async function main() {
  await initLayout();
  const page = new URLSearchParams(window.location.search).get('page') || 'about-us';
  const content = INFO_CONTENT[page] || INFO_CONTENT['about-us'];
  document.title = `${content.title} | MINZO`;

  document.getElementById('info-root').innerHTML = `
    <div class="card" style="padding:36px;">
      <h1 class="section-title mb-4">${escapeHtml(content.title)}</h1>
      <div style="display:flex;flex-direction:column;gap:14px;font-size:15px;line-height:1.7;">
        ${content.body.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}
      </div>
    </div>
  `;
}

main();
