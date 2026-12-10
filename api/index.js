const app = require('../backend/src/app');
const { sequelize } = require('../backend/src/models');
const { seedDemoWorkspace } = require('../backend/src/config/seedDemo');

let initPromise = null;

async function ensureInitialized() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    await sequelize.authenticate();
    await sequelize.sync();
    await seedDemoWorkspace();
  })().catch((err) => {
    initPromise = null;
    throw err;
  });
  return initPromise;
}

module.exports = async (req, res) => {
  await ensureInitialized();
  return app(req, res);
};
