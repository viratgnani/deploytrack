const AppError = require('../utils/AppError');

// validate(schema, 'body' | 'query' | 'params') -> replaces the source with parsed data.
const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    return next(new AppError('Validation failed', 400, details));
  }
  if (source === 'query') {
    // Express 5 makes req.query read-only; stash parsed values instead.
    req.validatedQuery = result.data;
  } else {
    req[source] = result.data;
  }
  next();
};

module.exports = validate;
