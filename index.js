'use strict';

const { BounceZero }    = require('./nodes/BounceZero.node');
const { BounceZeroApi } = require('./credentials/BounceZeroApi.credentials');

module.exports = {
  nodes:       [BounceZero],
  credentials: [BounceZeroApi],
};
