import express from 'express';
import {
  getCategories,
  getProducts,
  getSearchSuggestions,
  getProductBySlug,
  addProductReview,
  checkDeliveryPincode,
} from './productController.js';
import { protect } from './authMiddleware.js';

const router = express.Router();

router.get('/categories', getCategories);
router.get('/products', getProducts);
router.get('/products/suggestions', getSearchSuggestions);
router.get('/products/:slug', getProductBySlug);
router.post('/products/:id/reviews', protect, addProductReview);
router.get('/pincode/:pincode', checkDeliveryPincode);

export default router;
