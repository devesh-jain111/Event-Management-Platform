const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';

let mongo;
exports.start = async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  const { Booking, Ticket, User } = require('../src/models');
  await Promise.all([Booking.syncIndexes(), Ticket.syncIndexes(), User.syncIndexes()]);
};
exports.stop = async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
};
