const mongoose = require('mongoose');
const Deployment = require('../models/Deployment');
const Service = require('../models/Service');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const { TRANSITIONS } = Deployment;

exports.list = asyncHandler(async (req, res) => {
  const { page, limit, ...filters } = req.validatedQuery;
  const query = { owner: req.user.id, ...filters };
  const [items, total] = await Promise.all([
    Deployment.find(query)
      .populate('service', 'name tier')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Deployment.countDocuments(query),
  ]);
  res.json({ success: true, data: items, meta: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.create = asyncHandler(async (req, res) => {
  const service = await Service.findOne({ _id: req.body.service, owner: req.user.id });
  if (!service) throw new AppError('Service not found', 404);
  const deployment = await Deployment.create({ ...req.body, owner: req.user.id });
  res.status(201).json({ success: true, data: deployment });
});

exports.get = asyncHandler(async (req, res) => {
  const deployment = await Deployment.findOne({ _id: req.params.id, owner: req.user.id }).populate('service', 'name tier');
  if (!deployment) throw new AppError('Deployment not found', 404);
  res.json({ success: true, data: deployment });
});

exports.updateStatus = asyncHandler(async (req, res) => {
  const { status, notes } = req.body;
  const deployment = await Deployment.findOne({ _id: req.params.id, owner: req.user.id });
  if (!deployment) throw new AppError('Deployment not found', 404);

  if (!TRANSITIONS[deployment.status].includes(status)) {
    throw new AppError(`Cannot move deployment from "${deployment.status}" to "${status}"`, 422);
  }

  deployment.status = status;
  if (notes !== undefined) deployment.notes = notes;
  if (status === 'in_progress') deployment.startedAt = new Date();
  if (['success', 'failed', 'rolled_back'].includes(status)) deployment.finishedAt = new Date();
  await deployment.save();
  res.json({ success: true, data: deployment });
});

exports.remove = asyncHandler(async (req, res) => {
  const deployment = await Deployment.findOneAndDelete({ _id: req.params.id, owner: req.user.id });
  if (!deployment) throw new AppError('Deployment not found', 404);
  res.status(204).send();
});

exports.stats = asyncHandler(async (req, res) => {
  const owner = new mongoose.Types.ObjectId(req.user.id);
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [byStatus, byEnv, perDay, services] = await Promise.all([
    Deployment.aggregate([{ $match: { owner } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Deployment.aggregate([{ $match: { owner } }, { $group: { _id: '$environment', count: { $sum: 1 } } }]),
    Deployment.aggregate([
      { $match: { owner, createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Service.countDocuments({ owner }),
  ]);

  const statusCounts = Object.fromEntries(byStatus.map((s) => [s._id, s.count]));
  const finished = (statusCounts.success || 0) + (statusCounts.failed || 0) + (statusCounts.rolled_back || 0);
  const successRate = finished ? Math.round(((statusCounts.success || 0) / finished) * 1000) / 10 : null;

  res.json({
    success: true,
    data: {
      services,
      totalDeployments: byStatus.reduce((n, s) => n + s.count, 0),
      successRate,
      byStatus: statusCounts,
      byEnvironment: Object.fromEntries(byEnv.map((e) => [e._id, e.count])),
      last30Days: perDay.map((d) => ({ date: d._id, count: d.count })),
    },
  });
});
