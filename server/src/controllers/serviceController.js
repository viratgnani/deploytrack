const Service = require('../models/Service');
const Deployment = require('../models/Deployment');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const findOwned = async (id, userId) => {
  const service = await Service.findOne({ _id: id, owner: userId });
  if (!service) throw new AppError('Service not found', 404);
  return service;
};

exports.list = asyncHandler(async (req, res) => {
  const services = await Service.find({ owner: req.user.id }).sort({ name: 1 });
  res.json({ success: true, data: services });
});

exports.create = asyncHandler(async (req, res) => {
  const service = await Service.create({ ...req.body, owner: req.user.id });
  res.status(201).json({ success: true, data: service });
});

exports.get = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await findOwned(req.params.id, req.user.id) });
});

exports.update = asyncHandler(async (req, res) => {
  const service = await findOwned(req.params.id, req.user.id);
  service.set(req.body);
  await service.save();
  res.json({ success: true, data: service });
});

exports.remove = asyncHandler(async (req, res) => {
  const service = await findOwned(req.params.id, req.user.id);
  // Cascade: deployments are meaningless without their service.
  await Deployment.deleteMany({ service: service.id });
  await service.deleteOne();
  res.status(204).send();
});
