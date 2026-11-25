import mongoose from 'mongoose';

export type DatabaseTopologyType = 'replica_set' | 'sharded' | 'standalone' | 'unknown';

export interface DatabaseTopologyReport {
  reachable: boolean;
  topologyType: DatabaseTopologyType;
  replicaSetName?: string;
  isWritablePrimary: boolean;
  logicalSessionTimeoutMinutes?: number;
  transactionsSupported: boolean;
  reason?: string;
}

interface HelloCommandResult {
  ok?: number;
  setName?: string;
  isWritablePrimary?: boolean;
  ismaster?: boolean;
  msg?: string;
  logicalSessionTimeoutMinutes?: number;
}

export async function verifyDatabaseTopology(
  connection: mongoose.Connection,
  expectedReplicaSet?: string,
  requireReplicaSet = true
): Promise<DatabaseTopologyReport> {
  if (connection.readyState !== 1 || !connection.db) {
    return {
      reachable: false,
      topologyType: 'unknown',
      isWritablePrimary: false,
      transactionsSupported: false,
      reason: 'Mongoose connection is not open.',
    };
  }

  try {
    const admin = connection.db.admin();
    await admin.ping();

    const hello = (await admin.command({ hello: 1 })) as HelloCommandResult;
    if (hello.ok !== 1) {
      return {
        reachable: false,
        topologyType: 'unknown',
        isWritablePrimary: false,
        transactionsSupported: false,
        reason: 'MongoDB hello command did not return ok=1.',
      };
    }

    const isSharded = hello.msg === 'isdbgrid';
    const setName = typeof hello.setName === 'string' ? hello.setName : undefined;
    const isWritablePrimary = Boolean(hello.isWritablePrimary ?? hello.ismaster);
    const sessionTimeout =
      typeof hello.logicalSessionTimeoutMinutes === 'number'
        ? hello.logicalSessionTimeoutMinutes
        : undefined;

    let topologyType: DatabaseTopologyType = 'standalone';
    if (isSharded) {
      topologyType = 'sharded';
    } else if (setName) {
      topologyType = 'replica_set';
    }

    if (requireReplicaSet && topologyType === 'standalone') {
      return {
        reachable: true,
        topologyType: 'standalone',
        isWritablePrimary,
        logicalSessionTimeoutMinutes: sessionTimeout,
        transactionsSupported: false,
        reason: 'Standalone MongoDB instance detected; multi-document transactions require a replica set.',
      };
    }

    if (expectedReplicaSet && topologyType === 'replica_set' && setName !== expectedReplicaSet) {
      return {
        reachable: true,
        topologyType: 'replica_set',
        replicaSetName: setName,
        isWritablePrimary,
        logicalSessionTimeoutMinutes: sessionTimeout,
        transactionsSupported: false,
        reason: `Replica set mismatch: expected '${expectedReplicaSet}', found '${setName ?? 'none'}'.`,
      };
    }

    if (!isWritablePrimary) {
      return {
        reachable: true,
        topologyType,
        replicaSetName: setName,
        isWritablePrimary: false,
        logicalSessionTimeoutMinutes: sessionTimeout,
        transactionsSupported: false,
        reason: 'Connected MongoDB node is not a writable primary.',
      };
    }

    if (!sessionTimeout || sessionTimeout <= 0) {
      return {
        reachable: true,
        topologyType,
        replicaSetName: setName,
        isWritablePrimary: true,
        logicalSessionTimeoutMinutes: sessionTimeout,
        transactionsSupported: false,
        reason: 'Logical sessions are not enabled on this MongoDB deployment.',
      };
    }

    const transactionsSupported =
      topologyType === 'replica_set' || topologyType === 'sharded';

    return {
      reachable: true,
      topologyType,
      replicaSetName: setName,
      isWritablePrimary: true,
      logicalSessionTimeoutMinutes: sessionTimeout,
      transactionsSupported,
    };
  } catch (err) {
    return {
      reachable: false,
      topologyType: 'unknown',
      isWritablePrimary: false,
      transactionsSupported: false,
      reason: err instanceof Error ? err.message : 'Topology verification failed.',
    };
  }
}
