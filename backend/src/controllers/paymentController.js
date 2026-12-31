const ApiError = require('../utils/ApiError');
const bookingService = require('../services/bookingService');
const razorpay = require('../services/razorpayService');

exports.verify = async (req, res) => {
  const result = await bookingService.verifyCheckout({
    user: req.user,
    orderId: req.body.razorpay_order_id,
    paymentId: req.body.razorpay_payment_id,
    signature: req.body.razorpay_signature,
  });
  res.json({ success: true, booking: result.booking, tickets: result.tickets, verified: result.booking?.paymentStatus === 'paid' });
};

exports.webhook = async (req, res) => {
  const signature = req.get('X-Razorpay-Signature');
  if (!razorpay.verifyWebhookSignature(req.rawBody, signature)) throw ApiError.badRequest('Invalid Razorpay webhook signature');
  let payload;
  try { payload = JSON.parse(req.rawBody.toString('utf8')); }
  catch { throw ApiError.badRequest('Invalid webhook JSON'); }
  await bookingService.handleWebhook(payload.event, payload.payload);
  res.json({ success: true, received: true });
};
