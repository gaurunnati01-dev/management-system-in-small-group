// Pravāha Generic Workflow Engine (State Machine + RBAC + Object Scope + Audit)

class WorkflowError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

// 1. Task Workflow Definition
const TASK_WORKFLOW = {
  entityType: 'Task',
  initialState: 'DRAFT',
  terminalStates: ['COMPLETED', 'CANCELLED'],
  transitions: [
    {
      from: 'DRAFT',
      to: 'ASSIGNED',
      allowedRoles: ['Admin', 'Manager'],
      scope: 'TEAM',
      requiredFields: ['assigneeId'],
      auditLabel: 'ASSIGN_TASK',
      buttonLabel: 'Assign',
    },
    {
      // Staff-only: Accept moves baton from ASSIGNED → IN_PROGRESS
      from: 'ASSIGNED',
      to: 'IN_PROGRESS',
      allowedRoles: ['Admin', 'Staff'],
      scope: 'OWN',
      auditLabel: 'START_TASK',
      buttonLabel: 'Accept',
    },
    {
      // Staff-only: Done moves baton from IN_PROGRESS → SUBMITTED (workNote optional)
      from: 'IN_PROGRESS',
      to: 'SUBMITTED',
      allowedRoles: ['Admin', 'Staff'],
      scope: 'OWN',
      requiredFields: [],
      auditLabel: 'SUBMIT_FOR_REVIEW',
      buttonLabel: 'Done',
    },
    {
      from: 'SUBMITTED',
      to: 'COMPLETED',
      allowedRoles: ['Admin', 'Manager'],
      scope: 'TEAM',
      auditLabel: 'APPROVE_TASK',
      buttonLabel: 'Approve',
    },
    {
      from: 'SUBMITTED',
      to: 'IN_PROGRESS',
      allowedRoles: ['Admin', 'Manager'],
      scope: 'TEAM',
      requiredFields: ['rejectionReason'],
      auditLabel: 'REJECT_TASK',
      buttonLabel: 'Reject',
    },
    {
      from: 'DRAFT',
      to: 'CANCELLED',
      allowedRoles: ['Admin', 'Manager'],
      scope: 'TEAM',
      auditLabel: 'CANCEL_TASK',
      buttonLabel: 'Cancel Task',
    },
    {
      from: 'ASSIGNED',
      to: 'CANCELLED',
      allowedRoles: ['Admin', 'Manager'],
      scope: 'TEAM',
      auditLabel: 'CANCEL_TASK',
      buttonLabel: 'Cancel Task',
    },
    {
      from: 'IN_PROGRESS',
      to: 'CANCELLED',
      allowedRoles: ['Admin', 'Manager'],
      scope: 'TEAM',
      auditLabel: 'CANCEL_TASK',
      buttonLabel: 'Cancel Task',
    },
    {
      from: 'SUBMITTED',
      to: 'CANCELLED',
      allowedRoles: ['Admin', 'Manager'],
      scope: 'TEAM',
      auditLabel: 'CANCEL_TASK',
      buttonLabel: 'Cancel Task',
    },
  ],
};

// 2. Leave Request Workflow Definition
const LEAVE_WORKFLOW = {
  entityType: 'LeaveRequest',
  initialState: 'PENDING',
  terminalStates: ['APPROVED', 'REJECTED', 'CANCELLED'],
  transitions: [
    {
      from: 'PENDING',
      to: 'APPROVED',
      allowedRoles: ['Admin', 'Manager'],
      scope: 'TEAM',
      auditLabel: 'APPROVE_LEAVE',
    },
    {
      from: 'PENDING',
      to: 'REJECTED',
      allowedRoles: ['Admin', 'Manager'],
      scope: 'TEAM',
      requiredFields: ['rejectionReason'],
      auditLabel: 'REJECT_LEAVE',
    },
    {
      from: 'PENDING',
      to: 'CANCELLED',
      allowedRoles: ['Admin', 'Manager', 'Staff'],
      scope: 'OWN',
      auditLabel: 'WITHDRAW_LEAVE',
    },
  ],
};

// 3. Issue & Block Workflow Definition
const ISSUE_WORKFLOW = {
  entityType: 'Issue',
  initialState: 'OPEN',
  terminalStates: ['CLOSED'],
  transitions: [
    {
      from: 'OPEN',
      to: 'IN_REVIEW',
      allowedRoles: ['Admin', 'Manager', 'Staff'],
      scope: 'OWN',
      auditLabel: 'TRIAGE_ISSUE',
    },
    {
      from: 'OPEN',
      to: 'ASSIGNED',
      allowedRoles: ['Admin', 'Manager'],
      scope: 'TEAM',
      requiredFields: ['assigneeId'],
      auditLabel: 'ASSIGN_ISSUE',
    },
    {
      from: 'ASSIGNED',
      to: 'IN_REVIEW',
      allowedRoles: ['Admin', 'Manager', 'Staff'],
      scope: 'OWN',
      auditLabel: 'REVIEW_ISSUE',
    },
    {
      from: 'IN_REVIEW',
      to: 'RESOLVED',
      allowedRoles: ['Admin', 'Manager', 'Staff'],
      scope: 'OWN',
      auditLabel: 'RESOLVE_ISSUE',
    },
    {
      from: 'RESOLVED',
      to: 'CLOSED',
      allowedRoles: ['Admin', 'Manager'],
      scope: 'TEAM',
      auditLabel: 'CLOSE_ISSUE',
    },
    {
      from: 'IN_REVIEW',
      to: 'ESCALATED',
      allowedRoles: ['Admin', 'Manager', 'Staff'],
      scope: 'OWN',
      auditLabel: 'ESCALATE_ISSUE',
    },
    {
      from: 'ESCALATED',
      to: 'IN_REVIEW',
      allowedRoles: ['Admin', 'Manager'],
      scope: 'TEAM',
      auditLabel: 'RESUME_ISSUE',
    },
  ],
};

class WorkflowEngine {
  roleAllows(transition, user) {
    return transition.allowedRoles.includes(user.role);
  }

  scopeAllows(scope, user, entityScope) {
    if (user.role === 'Admin' || scope === 'ALL') return true;
    if (scope === 'OWN') {
      return (
        entityScope.ownerId === user.id ||
        entityScope.assigneeId === user.id ||
        entityScope.requesterId === user.id
      );
    }
    if (scope === 'TEAM') {
      return (
        entityScope.departmentId == null ||
        user.departmentId == null ||
        Number(entityScope.departmentId) === Number(user.departmentId)
      );
    }
    return false;
  }

  getAvailableTransitions(def, entity, entityScope, user) {
    const currentStatus = entity.status;
    if (def.terminalStates.includes(currentStatus)) return [];

    const candidates = def.transitions.filter((t) => t.from === currentStatus);

    // Admin sees ALL transitions from current state (universal bypass)
    if (user.role === 'Admin') {
      return candidates.map((t) => ({
        to: t.to,
        label: t.buttonLabel || t.auditLabel,
        requiresFields: t.requiredFields || [],
      }));
    }

    return candidates
      .filter((t) => this.roleAllows(t, user))
      .filter((t) => this.scopeAllows(t.scope, user, entityScope))
      .map((t) => ({
        to: t.to,
        label: t.buttonLabel || t.auditLabel,
        requiresFields: t.requiredFields || [],
      }));
  }

  canTransition(def, entity, entityScope, user, to, payload = {}) {
    if (def.terminalStates.includes(entity.status)) {
      throw new WorkflowError('ILLEGAL_TRANSITION', 'Record is in a terminal state.', 409);
    }

    const t = def.transitions.find((x) => x.from === entity.status && x.to === to);
    if (!t) {
      throw new WorkflowError('ILLEGAL_TRANSITION', `Cannot transition from ${entity.status} to ${to}.`, 400);
    }

    // Admin bypass: skip role and scope checks, only validate requiredFields
    if (user.role !== 'Admin') {
      if (!this.roleAllows(t, user)) {
        throw new WorkflowError('FORBIDDEN_TRANSITION', 'Your role cannot perform this transition.', 403);
      }

      if (!this.scopeAllows(t.scope, user, entityScope)) {
        throw new WorkflowError('FORBIDDEN_TRANSITION', 'This record is outside your scope.', 403);
      }
    }

    for (const field of t.requiredFields || []) {
      if (!payload[field] || String(payload[field]).trim() === '') {
        throw new WorkflowError('MISSING_FIELD', `Field '${field}' is required for this transition.`, 400);
      }
    }

    return t;
  }
}

const workflowEngine = new WorkflowEngine();

module.exports = {
  workflowEngine,
  TASK_WORKFLOW,
  LEAVE_WORKFLOW,
  ISSUE_WORKFLOW,
  WorkflowError,
};
