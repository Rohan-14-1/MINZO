import express from 'express';
import {
  getPaymentConfig,
  validateCoupon,
  createOrder,
  verifyRazorpayPayment,
  getMyOrders,
  trackOrder,
  trackOrdersByContact,
} from './orderController.js';
import { protect, optionalAuth } from './authMiddleware.js';

const router = express.Router();

router.get('/payment-config', getPaymentConfig);
router.post('/validate-coupon', validateCoupon);
router.post('/', optionalAuth, createOrder);
router.post('/verify-razorpay', optionalAuth, verifyRazorpayPayment);
router.get('/my-orders', protect, getMyOrders);
router.get('/track', trackOrdersByContact);
router.get('/track/:orderNumber', optionalAuth, trackOrder);

export default router;
