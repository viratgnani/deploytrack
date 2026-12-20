const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    repoUrl: { type: String, trim: true, default: '' },
    tier: { type: String, enum: ['critical', 'standard', 'experimental'], default: 'standard' },
  },
  { timestamps: true }
);

// A user cannot have two services with the same name.
serviceSchema.index({ owner: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Service', serviceSchema);
