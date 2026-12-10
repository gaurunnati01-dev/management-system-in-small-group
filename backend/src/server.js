require('dotenv').config();
const app = require('./app');
const { sequelize } = require('./models');
const { seedDemoWorkspace } = require('./config/seedDemo');

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await sequelize.authenticate();
    console.log('Database connection verified successfully.');

    await sequelize.sync();
    console.log('Database synchronized.');

    await seedDemoWorkspace();
    console.log('Workspace baseline verified.');

    app.listen(PORT, () => {
      console.log(`Role-Based Operations Console API running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

if (process.env.NODE_ENV !== 'test') {
  startServer();
}
