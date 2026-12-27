import express from 'express';
import {
  getDashboardAnalytics,
  adminUploadImage,
  adminCreateProduct,
  adminUpdateProduct,
  adminDeleteProduct,
  adminGetOrders,
  adminUpdateOrderStatus,
  adminGetCustomers,
  adminGetCoupons,
  adminCreateCoupon,
  adminToggleCoupon,
  adminDeleteCoupon,
} from './adminController.js';
import { protect, requireAdmin } from './authMiddleware.js';
import { uploadImage } from './upload.js';

const router = express.Router();

router.use(protect, requireAdmin);

router.get('/analytics', getDashboardAnalytics);
router.post('/upload', uploadImage.single('image'), adminUploadImage);

router.post('/products', adminCreateProduct);
router.put('/products/:id', adminUpdateProduct);
router.delete('/products/:id', adminDeleteProduct);

router.get('/orders', adminGetOrders);
router.put('/orders/:id', adminUpdateOrderStatus);

router.get('/customers', adminGetCustomers);

router.get('/coupons', adminGetCoupons);
router.post('/coupons', adminCreateCoupon);
router.patch('/coupons/:id/toggle', adminToggleCoupon);
router.delete('/coupons/:id', adminDeleteCoupon);

export default router;
