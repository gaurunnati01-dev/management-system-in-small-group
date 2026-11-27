const { Sequelize, DataTypes } = require('sequelize');
const dbConfig = require('./config/database');

const env = process.env.NODE_ENV || 'development';
const config = dbConfig[env];

let sequelize;
if (config.use_env_variable && process.env[config.use_env_variable]) {
  sequelize = new Sequelize(process.env[config.use_env_variable], config);
} else if (config.dialect === 'sqlite') {
  sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: config.storage || './database.sqlite',
    logging: config.logging
  });
} else {
  sequelize = new Sequelize(
    process.env.DB_NAME || 'management_db',
    process.env.DB_USER || 'postgres',
    process.env.DB_PASS || 'postgres',
    config
  );
}

// Department Model
const Department = sequelize.define('Department', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
  managerId: {
    type: DataTypes.UUID,
    allowNull: true,
  }
}, {
  tableName: 'departments',
  timestamps: true,
});

// User Model
const User = sequelize.define('User', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    validate: { isEmail: true },
  },
  password: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  role: {
    type: DataTypes.ENUM('Admin', 'Manager', 'Staff', 'Viewer'),
    allowNull: false,
    defaultValue: 'Staff',
  },
  departmentId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  teamId: {
    type: DataTypes.STRING,
    allowNull: true,
    defaultValue: 'TEAM-A',
  },
  failedLoginAttempts: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  lockUntil: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
  lastLoginAt: {
    type: DataTypes.DATE,
    allowNull: true,
  }
}, {
  tableName: 'users',
  timestamps: true,
});

// Refresh Token Revocation / Storage Model
const RefreshToken = sequelize.define('RefreshToken', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  tokenHash: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  revoked: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  expiresAt: {
    type: DataTypes.DATE,
    allowNull: false,
  },
  ipAddress: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  userAgent: {
    type: DataTypes.STRING,
    allowNull: true,
  }
}, {
  tableName: 'refresh_tokens',
  timestamps: true,
});

// Pravaha Task Model (Flagship Workflow Entity)
const Task = sequelize.define('Task', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  status: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'DRAFT', // DRAFT -> ASSIGNED -> IN_PROGRESS -> SUBMITTED -> COMPLETED | CANCELLED
  },
  priority: {
    type: DataTypes.ENUM('LOW', 'MED', 'HIGH', 'URGENT'),
    defaultValue: 'MED',
  },
  departmentId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  assigneeId: {
    type: DataTypes.UUID,
    allowNull: true,
  },
  creatorId: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  dueDate: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  version: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  }
}, {
  tableName: 'tasks',
  timestamps: true,
});

// Task Event History (Timeline Audit)
const TaskEvent = sequelize.define('TaskEvent', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  taskId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  actorId: {
    type: DataTypes.UUID,
    allowNull: true,
  },
  type: {
    type: DataTypes.STRING, // CREATED | ASSIGNED | STATUS_CHANGED | REASSIGNED | COMMENTED
    allowNull: false,
  },
  fromValue: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  toValue: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  note: {
    type: DataTypes.TEXT,
    allowNull: true,
  }
}, {
  tableName: 'task_events',
  timestamps: true,
});

// Leave Types & Balances (Phase 5)
const LeaveType = sequelize.define('LeaveType', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  code: {
    type: DataTypes.STRING,
    unique: true,
    allowNull: false,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  maxDaysPerYear: {
    type: DataTypes.INTEGER,
    defaultValue: 15,
  },
  isPaid: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  }
}, {
  tableName: 'leave_types',
  timestamps: true,
});

const LeaveBalance = sequelize.define('LeaveBalance', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  leaveTypeId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  year: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  entitledDays: {
    type: DataTypes.INTEGER,
    defaultValue: 15,
  },
  usedDays: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  pendingDays: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  }
}, {
  tableName: 'leave_balances',
  timestamps: true,
});

// Leave Request Model
const LeaveRequest = sequelize.define('LeaveRequest', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  requesterId: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  leaveTypeId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  startDate: {
    type: DataTypes.DATEONLY,
    allowNull: false,
  },
  endDate: {
    type: DataTypes.DATEONLY,
    allowNull: false,
  },
  reason: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  status: {
    type: DataTypes.STRING,
    defaultValue: 'PENDING', // PENDING -> APPROVED | REJECTED | CANCELLED
  },
  approverId: {
    type: DataTypes.UUID,
    allowNull: true,
  },
  rejectionReason: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  version: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  }
}, {
  tableName: 'leave_requests',
  timestamps: true,
});

// Issues & Blocks Model (Phase 6)
const Issue = sequelize.define('Issue', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  type: {
    type: DataTypes.ENUM('ENVIRONMENTAL', 'PERSONNEL', 'OPERATIONAL', 'RESOURCE'),
    defaultValue: 'OPERATIONAL',
  },
  severity: {
    type: DataTypes.ENUM('LOW', 'MED', 'HIGH', 'CRITICAL'),
    defaultValue: 'MED',
  },
  status: {
    type: DataTypes.STRING,
    defaultValue: 'OPEN', // OPEN -> ASSIGNED -> IN_REVIEW -> RESOLVED -> CLOSED | ESCALATED
  },
  reporterId: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  assigneeId: {
    type: DataTypes.UUID,
    allowNull: true,
  },
  departmentId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  linkedTaskId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  version: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  }
}, {
  tableName: 'issues',
  timestamps: true,
});

// Polymorphic Comments Model
const Comment = sequelize.define('Comment', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  entityType: {
    type: DataTypes.STRING, // Task | LeaveRequest | Issue
    allowNull: false,
  },
  entityId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  authorId: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  body: {
    type: DataTypes.TEXT,
    allowNull: false,
  }
}, {
  tableName: 'comments',
  timestamps: true,
});

// In-App Notifications Model
const Notification = sequelize.define('Notification', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  type: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  payload: {
    type: DataTypes.JSON,
    allowNull: false,
  },
  readAt: {
    type: DataTypes.DATE,
    allowNull: true,
  }
}, {
  tableName: 'notifications',
  timestamps: true,
});

// Team Shared Document Model (Replaces CSV Export with Team Knowledge & Asset Sharing)
const Document = sequelize.define('Document', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  content: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  fileUrl: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  category: {
    type: DataTypes.ENUM('SOP', 'HANDBOOK', 'SPEC', 'TEMPLATE', 'REPORT', 'GENERAL'),
    defaultValue: 'GENERAL',
  },
  visibility: {
    type: DataTypes.ENUM('ORGANIZATION', 'DEPARTMENT', 'PRIVATE'),
    defaultValue: 'ORGANIZATION',
  },
  departmentId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  uploaderId: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  version: {
    type: DataTypes.INTEGER,
    defaultValue: 1,
  }
}, {
  tableName: 'documents',
  timestamps: true,
});

// Append-only Immutable Audit Log Model
const AuditLog = sequelize.define('AuditLog', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  action: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  resource: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  resourceId: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: true,
  },
  userEmail: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  role: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  details: {
    type: DataTypes.JSON,
    allowNull: true,
  },
  ipAddress: {
    type: DataTypes.STRING,
    allowNull: true,
  }
}, {
  tableName: 'audit_logs',
  timestamps: true,
});

// Model Associations
Department.hasMany(User, { foreignKey: 'departmentId', as: 'members' });
User.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });

User.hasMany(RefreshToken, { foreignKey: 'userId', onDelete: 'CASCADE' });
RefreshToken.belongsTo(User, { foreignKey: 'userId' });

Task.belongsTo(User, { foreignKey: 'assigneeId', as: 'assignee' });
Task.belongsTo(User, { foreignKey: 'creatorId', as: 'creator' });
Task.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });
Task.hasMany(TaskEvent, { foreignKey: 'taskId', as: 'events', onDelete: 'CASCADE' });
TaskEvent.belongsTo(User, { foreignKey: 'actorId', as: 'actor' });

LeaveRequest.belongsTo(User, { foreignKey: 'requesterId', as: 'requester' });
LeaveRequest.belongsTo(User, { foreignKey: 'approverId', as: 'approver' });
LeaveRequest.belongsTo(LeaveType, { foreignKey: 'leaveTypeId', as: 'leaveType' });
LeaveBalance.belongsTo(LeaveType, { foreignKey: 'leaveTypeId', as: 'leaveType' });
LeaveBalance.belongsTo(User, { foreignKey: 'userId', as: 'user' });

Issue.belongsTo(User, { foreignKey: 'reporterId', as: 'reporter' });
Issue.belongsTo(User, { foreignKey: 'assigneeId', as: 'assignee' });
Issue.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });
Issue.belongsTo(Task, { foreignKey: 'linkedTaskId', as: 'linkedTask' });

Comment.belongsTo(User, { foreignKey: 'authorId', as: 'author' });
Notification.belongsTo(User, { foreignKey: 'userId', as: 'recipient' });

Document.belongsTo(User, { foreignKey: 'uploaderId', as: 'uploader' });
Document.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });
User.hasMany(Document, { foreignKey: 'uploaderId', as: 'uploadedDocuments' });

module.exports = {
  sequelize,
  Department,
  User,
  RefreshToken,
  Task,
  TaskEvent,
  LeaveType,
  LeaveBalance,
  LeaveRequest,
  Issue,
  Comment,
  Notification,
  Document,
  AuditLog,
};
