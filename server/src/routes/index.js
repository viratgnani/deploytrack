const router = require('express').Router();
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const s = require('../validators/schemas');
const auth = require('../controllers/authController');
const services = require('../controllers/serviceController');
const deployments = require('../controllers/deploymentController');

router.get('/health', (_req, res) => res.json({ success: true, status: 'ok', uptime: process.uptime() }));

// Auth
router.post('/auth/register', validate(s.register), auth.register);
router.post('/auth/login', validate(s.login), auth.login);
router.get('/auth/me', protect, auth.me);

// Resource routes require authentication (scoped so unknown paths still 404).
router.use(['/services', '/deployments'], protect);

// Services
router.route('/services').get(services.list).post(validate(s.serviceBody), services.create);
router
  .route('/services/:id')
  .get(validate(s.idParam, 'params'), services.get)
  .put(validate(s.idParam, 'params'), validate(s.serviceBody), services.update)
  .delete(validate(s.idParam, 'params'), services.remove);

// Deployments (stats must be declared before /:id)
router.get('/deployments/stats', deployments.stats);
router
  .route('/deployments')
  .get(validate(s.deploymentQuery, 'query'), deployments.list)
  .post(validate(s.deploymentCreate), deployments.create);
router
  .route('/deployments/:id')
  .get(validate(s.idParam, 'params'), deployments.get)
  .delete(validate(s.idParam, 'params'), deployments.remove);
router.patch('/deployments/:id/status', validate(s.idParam, 'params'), validate(s.deploymentStatus), deployments.updateStatus);

module.exports = router;
