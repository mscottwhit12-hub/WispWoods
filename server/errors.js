'use strict';
// An error whose message is safe and useful to show in the UI.
class UserError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
module.exports = { UserError };
