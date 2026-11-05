// Central error handler: turns thrown errors into { success, message, data } responses.
const { sendError } = require('../utils/response');

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Errors we threw on purpose (HttpError) carry a safe message + status.
  if (err.status) return sendError(res, err.status, err.message);
  // Bad JSON body
  if (err.type === 'entity.parse.failed') return sendError(res, 400, 'Invalid JSON');
  // Anything else is a bug: log it, but don't leak details to the client.
  if (process.env.NODE_ENV !== 'test') console.error(err);
  return sendError(res, 500, 'Something went wrong');
}

function notFound(req, res) {
  return sendError(res, 404, 'Route not found');
}

module.exports = { errorHandler, notFound };
