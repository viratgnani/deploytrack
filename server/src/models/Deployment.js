const mongoose = require('mongoose');

const ENVIRONMENTS = ['dev', 'staging', 'production'];
const STATUSES = ['pending', 'in_progress', 'success', 'failed', 'rolled_back'];

// Allowed status transitions keep the audit trail meaningful.
const TRANSITIONS = {
  pending: ['in_progress', 'failed'],
  in_progress: ['success', 'failed'],
  success: ['rolled_back'],
  failed: [],
  rolled_back: [],
};

const deploymentSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true, index: true },
    version: { type: String, required: true, trim: true, maxlength: 40 },
    environment: { type: String, enum: ENVIRONMENTS, required: true },
    status: { type: String, enum: STATUSES, default: 'pending' },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
    startedAt: { type: Date },
    finishedAt: { type: Date },
  },
  { timestamps: true }
);

deploymentSchema.index({ owner: 1, createdAt: -1 });

deploymentSchema.virtual('durationMs').get(function durationMs() {
  if (!this.startedAt || !this.finishedAt) return null;
  return this.finishedAt - this.startedAt;
});

deploymentSchema.set('toJSON', { virtuals: true, transform: (_d, ret) => { delete ret.id; delete ret.__v; return ret; } });

module.exports = mongoose.model('Deployment', deploymentSchema);
module.exports.ENVIRONMENTS = ENVIRONMENTS;
module.exports.STATUSES = STATUSES;
module.exports.TRANSITIONS = TRANSITIONS;
