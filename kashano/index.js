// backend/kashano/index.js
const mongoose = require('mongoose');
const config = require('./config');
const engine = require('./engine');

async function bootstrap() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(config.mongoUri);
    console.log('✔ MongoDB Connected Successfully.');

    // Execute crawler
    await engine.run({ maxPages: 5, hydrateDetails: true });

    // Disconnect after standalone run
    await mongoose.disconnect();
    console.log('MongoDB connection closed.');
    process.exit(0);
  } catch (error) {
    console.error('Fatal initialization error:', error);
    process.exit(1);
  }
}

// Run immediately if called directly from CLI
if (require.main === module) {
  bootstrap();
}

module.exports = {
  engine,
  kashanoService: require('./services/kashanoService'),
  KashanoLead: require('./models/KashanoLead'),
};
