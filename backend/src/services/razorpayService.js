const crypto = require('crypto');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

function getCredentials() {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    throw ApiError.badRequest('Razorpay test credentials are not configured on the server');
  }
  const expectedPrefix = env.RAZORPAY_MODE === 'live' ? 'rzp_live_' : 'rzp_test_';
  if (!env.RAZORPAY_KEY_ID.startsWith(expectedPrefix)) {
    throw ApiError.badRequest(`Razorpay key does not match RAZORPAY_MODE=${env.RAZORPAY_MODE}`);
  }
  return { keyId: env.RAZORPAY_KEY_ID, keySecret: env.RAZORPAY_KEY_SECRET };
}

async function request(path, { method = 'GET', body, headers = {} } = {}) {
  const { keyId, keySecret } = getCredentials();
  const response = await fetch(`https://api.razorpay.com/v1${path}`, {
    method,
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error?.description || 'Razorpay request failed');
    err.statusCode = response.status >= 500 ? 502 : 400;
    throw err;
  }
  return data;
}

function safeEqualHex(expected, supplied) {
  if (typeof supplied !== 'string' || !/^[a-f\d]+$/i.test(supplied) || supplied.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(supplied, 'hex'));
}

function verifyPaymentSignature(orderId, paymentId, signature) {
  if (!env.RAZORPAY_KEY_SECRET || !orderId || !paymentId) return false;
  const digest = crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');
  return safeEqualHex(digest, signature);
}

function verifyWebhookSignature(rawBody, signature) {
  if (!env.RAZORPAY_WEBHOOK_SECRET || !Buffer.isBuffer(rawBody) || typeof signature !== 'string') return false;
  const digest = crypto.createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET).update(rawBody).digest('hex');
  return safeEqualHex(digest, signature);
}

async function createOrder(options) { return request('/orders', { method: 'POST', body: options }); }
async function fetchPayment(paymentId) { return request(`/payments/${encodeURIComponent(paymentId)}`); }
async function createRefund(paymentId, amount, requestId) {
  return request(`/payments/${encodeURIComponent(paymentId)}/refund`, {
    method: 'POST',
    body: { amount, notes: { eventify_request_id: requestId } },
    headers: { 'X-Refund-Idempotency': requestId },
  });
}

module.exports = { createOrder, fetchPayment, createRefund, verifyPaymentSignature, verifyWebhookSignature };
