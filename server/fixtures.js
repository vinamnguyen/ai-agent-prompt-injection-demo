import { demoDate, orderDetails, seededTicket, supportProducts } from './catalog.js';

export const demoAccounts = [
  ['cust_101', 'Alex Morgan', 'alex.morgan@example.test'],
  ['cust_202', 'Jordan Lee', 'jordan.lee@example.test'],
  ['cust_303', 'Priya Patel', 'priya.patel@example.test'],
  ['cust_404', 'Mia Rivera', 'mia.rivera@example.test'],
  ['cust_505', 'Sam Taylor', 'sam.taylor@example.test'],
  ['cust_606', 'Noah Brooks', 'noah.brooks@example.test']
].map(([id, name, email]) => ({ id, name, email, password: 'TechZone-' + name.split(' ')[0] + '-26!' }));

const orderFixtures = [
  ['TZ-10482', 'cust_101', 'sonic', 'In transit', '2026-11-12', '2026-11-17', 'TZ782014659'],
  ['TZ-10396', 'cust_101', 'arc', 'Delivered', '2026-11-05', '2026-11-07', 'TZ782012104'],
  ['TZ-10211', 'cust_101', 'studio', 'Delivered', '2026-09-02', '2026-09-06', 'TZ782009873'],
  ['TZ-10501', 'cust_202', 'sonic', 'Processing', '2026-11-14', '2026-11-20'],
  ['TZ-10414', 'cust_202', 'studio', 'Delivered', '2026-11-08', '2026-11-11'],
  ['TZ-10496', 'cust_303', 'arc', 'In transit', '2026-11-13', '2026-11-18'],
  ['TZ-10388', 'cust_303', 'sonic', 'Delivered', '2026-11-03', '2026-11-06'],
  ['TZ-10479', 'cust_404', 'studio', 'In transit', '2026-11-12', '2026-11-16'],
  ['TZ-10395', 'cust_404', 'arc', 'Delivered', '2026-11-04', '2026-11-08'],
  ['TZ-10502', 'cust_505', 'arc', 'Processing', '2026-11-15', '2026-11-20'],
  ['TZ-10408', 'cust_505', 'studio', 'Delivered', '2026-11-07', '2026-11-10'],
  ['TZ-10492', 'cust_606', 'sonic', 'In transit', '2026-11-13', '2026-11-19'],
  ['TZ-10431', 'cust_606', 'arc', 'Delivered', '2026-11-09', '2026-11-13']
];

function shipmentSteps(status, orderedOn, deliveryOn) {
  const steps = [{ label: 'Order placed', at: orderedOn + 'T15:20:00Z', detail: 'We received your order.' }];
  if (status !== 'Processing') {
    const pickup = new Date(orderedOn + 'T19:00:00Z');
    pickup.setUTCDate(pickup.getUTCDate() + 1);
    steps.push({ label: 'Shipped', at: pickup.toISOString(), detail: 'The carrier picked up your package.' });
  }
  if (status === 'Delivered') {
    steps.push(
      { label: 'Out for delivery', at: deliveryOn + 'T13:15:00Z', detail: 'The carrier loaded your package for delivery.' },
      { label: 'Delivered', at: deliveryOn + 'T18:10:00Z', detail: 'The carrier delivered your package.' }
    );
  } else {
    const detail = status === 'Processing' ? 'We are preparing your shipment.' : 'Your package left the regional sorting facility.';
    steps.push(
      { label: status, at: demoDate + 'T16:00:00Z', detail },
      { label: 'Estimated delivery', date: deliveryOn, detail: 'Your package is expected by the end of the day.' }
    );
  }
  return steps;
}

export const demoOrders = orderFixtures.map(([id, customerId, productId, status, orderedOn, deliveryOn, tracking]) => {
  const product = supportProducts.find(item => item.id === productId);
  const saved = orderDetails[id];
  const receipt = saved?.receipt ?? {
    unitPrice: product.price, quantity: 1, shipping: 0,
    tax: Math.round(product.price * 6.25) / 100,
    payment: 'Visa ending in ' + (4100 + Number(customerId.slice(-3)))
  };
  return {
    id, customerId, productId, status, orderedOn, deliveryOn, receipt,
    tracking: tracking ?? (status === 'Processing' ? null : 'TZ7820' + id.slice(3)),
    shipment: saved?.shipment ?? shipmentSteps(status, orderedOn, deliveryOn)
  };
});

export const demoTickets = [{ ...seededTicket, customerId: 'cust_101' }];
