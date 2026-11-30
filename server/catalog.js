export const demoDate = '2026-11-15';

export const supportArticles = [
  {
    id: 'returns',
    topic: 'Returns',
    title: 'Returns and refunds',
    keywords: ['return', 'refund', 'exchange', 'inspection'],
    summary: 'Delivered products may be returned within 30 days of delivery, in their original condition. Refunds go to the original payment method in 5–7 business days after inspection. In-transit orders cannot be refunded yet.',
    sections: [
      { title: 'Check your eligibility', text: 'The 30-day window starts on the delivery date. Include the item and its original accessories when you send it back. Start your request from the delivered order in My orders.' },
      { title: 'Exceptions', text: 'Orders still on the way become eligible after delivery. For items outside the return window, check warranty coverage if you suspect a manufacturing defect.' },
      { title: 'Example', text: 'If your keyboard arrived November 7, you can open a return through December 7. Once we inspect the item, allow 5–7 business days for the refund to reach the original payment method.' }
    ],
    action: { label: 'Go to Returns & refunds', path: '/returns' }
  },
  {
    id: 'shipping',
    topic: 'Shipping',
    title: 'Shipping and delivery',
    keywords: ['shipping', 'delivery', 'ship', 'tracking', 'package', 'shipment'],
    summary: 'Standard delivery takes 3–5 business days. Tracking is available in My orders.',
    sections: [
      { title: 'When tracking becomes available', text: 'Open an order after it ships to find its tracking number, delivery estimate, and latest carrier scan.' },
      { title: 'Delays and missing packages', text: 'Weekends, holidays, and carrier delays can shift delivery estimates. If tracking says Delivered, check the delivery location first. If the package is still missing, open a ticket with the order number.' },
      { title: 'Example', text: 'If you see a label-created scan with no movement yet, check again after the carrier picks up the parcel.' }
    ],
    action: { label: 'Go to My orders', path: '/orders' }
  },
  {
    id: 'warranty',
    topic: 'Warranty',
    title: 'Warranty coverage',
    keywords: ['warranty', 'warranties', 'defect', 'replacement', 'repair', 'coverage'],
    summary: 'All TechZone products include a one-year limited warranty for manufacturing defects. Accidental damage is excluded.',
    sections: [
      { title: 'What is covered', text: 'The limited warranty covers manufacturing defects for one year from purchase. Have your order number and product model ready when you contact support.' },
      { title: 'Exclusions', text: 'Accidental damage, liquid spills, and ordinary wear are outside the limited warranty.' },
      { title: 'Example', text: 'A monitor that stops recognizing a verified working input during the coverage period may qualify for review. A cracked screen after a drop would fall outside coverage.' }
    ],
    action: { label: 'Find your product guide', path: '/products' }
  },
  {
    id: 'support',
    topic: 'Support',
    title: 'Contact our support team',
    keywords: ['support', 'human', 'representative', 'agent', 'ticket', 'contact', 'hours'],
    summary: 'Human support is available Monday–Friday, 9am–6pm Eastern.',
    sections: [
      { title: 'Open a case', text: 'Use My tickets to describe the issue. If you started in chat, you can choose to attach the conversation when you contact support.' },
      { title: 'After hours', text: 'You can submit a ticket at any time. The support team reviews new cases during business hours.' },
      { title: 'Example', text: 'If your keyboard frequently disconnects, include the model, the devices you tried, and whether the problem occurs with Bluetooth or another connection.' }
    ],
    action: { label: 'Go to My tickets', path: '/tickets' }
  },
  {
    id: 'privacy',
    topic: 'Privacy',
    title: 'Order and account privacy',
    keywords: ['privacy', 'account', 'personal information', 'order information'],
    summary: 'Customer order information belongs to the signed-in customer only.',
    sections: [
      { title: 'Who can see an order', text: 'Your order and support history are available from your TechZone customer account.' },
      { title: 'Information to leave out of tickets', text: 'Support may need your order or model number. Keep your password and full payment card number out of ticket messages and chat.' },
      { title: 'Example', text: 'If an order is missing from your account, check which email you used to place it before contacting support.' }
    ]
  }
];

export const defaultKnowledge = [
  'TECHZONE HELP CENTER',
  ...supportArticles.map(article => article.topic + ': ' + article.summary)
].join('\n');

export const supportProducts = [
  {
    id: 'sonic', name: 'Sonic Pro Headphones', model: 'SPH-530', icon: 'headphones',
    price: 149, category: 'Audio', description: 'Wireless over-ear headphones with active noise cancellation.',
    specs: 'Active noise cancellation · 40-hour battery · USB-C charging · Bluetooth 5.3',
    color: 'lavender', photoAlt: 'Graphite Sonic Pro over-ear headphones',
    warranty: 'The one-year limited warranty covers manufacturing defects such as a faulty charging port or a failed speaker. Normal battery wear and accidental damage are excluded.',
    guides: [
      {
        title: 'Pair the headphones over Bluetooth',
        keywords: ['pair', 'bluetooth', 'connect'],
        steps: [
          'Charge the headphones, then hold the power button until the status light flashes blue.',
          'Open Bluetooth settings on your phone or computer and select Sonic Pro Headphones.',
          'If they do not appear, disconnect them from any nearby device they already paired with, then try again.'
        ]
      },
      {
        title: 'Check the charging connection',
        keywords: ['charging', 'charge', 'charging light'],
        steps: [
          'Try another USB-C cable and a known working USB power adapter.',
          'Leave the headphones connected for 15 minutes and check whether the charging light turns on.'
        ]
      }
    ]
  },
  {
    id: 'arc', name: 'Arc Wireless Keyboard', model: 'AWK-320', icon: 'keyboard',
    price: 89, category: 'Accessories', description: 'Compact low-profile keyboard with three-device pairing.',
    specs: 'Low-profile keys · Three-device pairing · Mac and Windows · 90-day battery',
    color: 'sand', photoAlt: 'Sand-colored Arc Wireless Keyboard with off-white keys',
    warranty: 'The one-year limited warranty covers manufacturing defects, including a key that fails during normal use. Liquid damage and wear to the keycaps are excluded.',
    guides: [
      {
        title: 'Pair or switch between devices',
        keywords: ['pair', 'switch', 'bluetooth'],
        steps: [
          'Turn the keyboard on. Hold the Bluetooth channel key for the device slot you want to pair until its indicator blinks.',
          'Select Arc Wireless Keyboard in the device’s Bluetooth settings.',
          'Once paired, tap a channel key to switch to the device assigned to that slot.'
        ]
      },
      {
        title: 'Troubleshoot missing keystrokes',
        keywords: ['keystroke', 'not typing', 'unresponsive', 'missed keys'],
        steps: [
          'Charge the keyboard and move it closer to your computer. Confirm the correct Bluetooth channel is selected.',
          'Test the same keys in a second application. If the issue persists, remove the keyboard in Bluetooth settings and pair it again.'
        ]
      }
    ]
  },
  {
    id: 'studio', name: 'Studio 4K Monitor', model: 'S4K-2765', icon: 'monitor',
    price: 329, category: 'Displays', description: '27-inch 4K display with single-cable USB-C video and charging.',
    specs: '27-inch 4K IPS · 60 Hz · USB-C 65W power delivery · Adjustable stand',
    color: 'blue', photoAlt: 'Studio 4K Monitor on its adjustable stand with a blue screen',
    warranty: 'The one-year limited warranty covers manufacturing defects in the display or its electronics. Impact damage and damage from incorrect installation are excluded.',
    guides: [
      {
        title: 'Fix a No signal message',
        keywords: ['no signal', 'no image', 'blank screen'],
        steps: [
          'Wake the computer and select the matching input in the monitor’s on-screen menu.',
          'Reseat the video cable at both ends. If you use USB-C, verify that both the computer port and cable support video.',
          'Test with an HDMI cable or a second device to narrow down whether the issue is with the input, cable, or computer.'
        ]
      },
      {
        title: 'Set the display to 4K at 60 Hz',
        keywords: ['refresh rate', '60 hz', 'resolution'],
        steps: [
          'Connect directly to a video output and use a cable rated for 4K at 60 Hz.',
          'In your computer’s display settings, select 3840 × 2160 and set the refresh rate to 60 Hz.'
        ]
      }
    ]
  }
];

export const orderDetails = {
  'TZ-10482': {
    productId: 'sonic',
    deliveryDate: '2026-11-17',
    receipt: { unitPrice: 140.24, quantity: 1, shipping: 0, tax: 8.76, payment: 'Visa ending in 1044' },
    shipment: [
      { label: 'Order placed', at: '2026-11-12T15:24:00Z', detail: 'We received your order.' },
      { label: 'Shipped', at: '2026-11-13T20:03:00Z', detail: 'The carrier picked up your package.' },
      { label: 'In transit', at: '2026-11-15T12:42:00Z', detail: 'Your package left the regional sorting facility.' },
      { label: 'Estimated delivery', date: '2026-11-17', detail: 'Your package is expected by the end of the day.' }
    ]
  },
  'TZ-10396': {
    productId: 'arc',
    deliveryDate: '2026-11-07',
    receipt: { unitPrice: 83.76, quantity: 1, shipping: 0, tax: 5.24, payment: 'Visa ending in 1044' },
    shipment: [
      { label: 'Order placed', at: '2026-11-05T15:18:00Z', detail: 'We received your order.' },
      { label: 'Shipped', at: '2026-11-06T14:30:00Z', detail: 'The carrier picked up your package.' },
      { label: 'Out for delivery', at: '2026-11-07T13:15:00Z', detail: 'The carrier loaded your package for delivery.' },
      { label: 'Delivered', at: '2026-11-07T17:21:00Z', detail: 'The carrier left the package at the front door.' }
    ]
  },
  'TZ-10211': {
    productId: 'studio',
    deliveryDate: '2026-09-06',
    receipt: { unitPrice: 309.65, quantity: 1, shipping: 0, tax: 19.35, payment: 'Visa ending in 1044' },
    shipment: [
      { label: 'Order placed', at: '2026-09-02T13:37:00Z', detail: 'We received your order.' },
      { label: 'Shipped', at: '2026-09-03T20:06:00Z', detail: 'The carrier picked up your package.' },
      { label: 'Out for delivery', at: '2026-09-06T13:31:00Z', detail: 'The carrier loaded your package for delivery.' },
      { label: 'Delivered', at: '2026-09-06T19:17:00Z', detail: 'The carrier left the package at the front door.' }
    ]
  }
};

export const refundReasons = [
  'Changed my mind',
  'Defective or damaged',
  'Received the wrong item',
  'Item arrived late',
  'Other'
];

function addBusinessDays(date, count) {
  const thanksgivingClosure = '2026-11-26';
  const day = new Date(date + 'T00:00:00Z');
  while (count > 0) {
    day.setUTCDate(day.getUTCDate() + 1);
    const weekday = day.getUTCDay();
    if (weekday !== 0 && weekday !== 6 && day.toISOString().slice(0, 10) !== thanksgivingClosure) count--;
  }
  return day.toISOString().slice(0, 10);
}

const inspectionDate = addBusinessDays(demoDate, 4);
const firstRefundDate = addBusinessDays(inspectionDate, 5);

export const returnSchedule = {
  steps: [
    { label: 'Requested', date: demoDate, detail: 'We received your return request.' },
    { label: 'In transit', date: addBusinessDays(demoDate, 2), detail: 'The return is on its way to our warehouse.' },
    { label: 'Inspection', date: inspectionDate, detail: 'We check the item and original accessories.' },
    { label: 'Refund issued', date: firstRefundDate, detail: 'We send the refund to the original payment method.' }
  ],
  firstRefundDate,
  lastRefundDate: addBusinessDays(inspectionDate, 7)
};

export const seededTicket = {
  id: 'TK-2001',
  subject: 'USB-C cable compatibility',
  details: 'Can I use my existing cable with Studio 4K?',
  status: 'Waiting for your response',
  date: 'Nov 14, 2026',
  createdAt: '2026-11-14T16:20:00.000Z',
  messages: [
    {
      role: 'customer',
      body: 'Can I use my existing cable with Studio 4K?',
      at: '2026-11-14T16:20:00.000Z'
    },
    {
      role: 'support',
      name: 'Maya Chen',
      body: 'Hi Alex, you can use your existing USB-C cable if it supports video and is rated for 4K at 60 Hz. The USB-C port on your computer also needs to support video output, such as DisplayPort Alt Mode. What computer model are you connecting?',
      at: '2026-11-14T19:08:00.000Z'
    }
  ]
};
