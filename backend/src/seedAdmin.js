require('dotenv').config();
const bcrypt = require('bcrypt');
const { sequelize, User, AuditLog } = require('./models');

async function seedAdmin() {
  try {
    await sequelize.authenticate();
    await sequelize.sync();

    const email = 'admin@company.com';
    const rawPassword = process.env.DEMO_SEED_PASSWORD || 'Password123!';
    const role = 'Admin';
    const name = 'System Administrator';
    const teamId = 'GLOBAL';

    if (rawPassword.length < 10 || !/[A-Z]/.test(rawPassword) || !/[0-9]/.test(rawPassword)) {
      throw new Error('DEMO_SEED_PASSWORD must be at least 10 chars, contain an uppercase letter and a digit.');
    }

    const existing = await User.findOne({ where: { email } });
    const hashedPassword = await bcrypt.hash(rawPassword, 12);

    if (existing) {
      existing.password = hashedPassword;
      existing.role = role;
      existing.name = name;
      existing.failedLoginAttempts = 0;
      existing.lockUntil = null;
      await existing.save();
      console.log(`[OK] Updated existing user ${email} to role '${role}' with password '${rawPassword}'`);
    } else {
      const newUser = await User.create({
        name,
        email,
        password: hashedPassword,
        role,
        teamId,
      });

      await AuditLog.create({
        action: 'USER_REGISTER_SEED',
        resource: 'User',
        resourceId: newUser.id,
        userEmail: email,
        role,
        details: { seeded: true },
        ipAddress: '127.0.0.1'
      });

      console.log(`[OK] Created new user ${email} with role '${role}' and password '${rawPassword}'`);
    }

    process.exit(0);
  } catch (error) {
    console.error('[Error] Seeding admin user failed:', error);
    process.exit(1);
  }
}

seedAdmin();
