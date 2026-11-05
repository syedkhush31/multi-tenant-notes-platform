// Every API response has the same shape: { success, message, data }.
// Using these helpers everywhere guarantees that (CLAUDE.md rule #2).

function sendSuccess(res, data = null, message = 'OK', status = 200) {
  return res.status(status).json({ success: true, message, data });
}

function sendError(res, status, message, data = null) {
  return res.status(status).json({ success: false, message, data });
}

// Error with an HTTP status attached, thrown from routes and caught by errorHandler.
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = { sendSuccess, sendError, HttpError };
