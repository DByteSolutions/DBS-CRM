import {
  DatabaseStatusSnapshot,
  getDatabaseStatus,
  isDatabaseReady,
  refreshDatabaseTopology,
} from './connection.js';

export interface SystemReadinessReport {
  ready: boolean;
  status: 'ready' | 'unavailable';
  database: {
    state: DatabaseStatusSnapshot['state'];
    transactionsSupported: boolean;
    topologyType: DatabaseStatusSnapshot['topologyType'];
    replicaSetConfigured: boolean;
  };
}

export async function checkSystemReadiness(): Promise<SystemReadinessReport> {
  const current = getDatabaseStatus();

  if (current.readyState === 1) {
    await refreshDatabaseTopology();
  }

  const updated = getDatabaseStatus();
  const ready = isDatabaseReady();

  return {
    ready,
    status: ready ? 'ready' : 'unavailable',
    database: {
      state: updated.state,
      transactionsSupported: updated.transactionsSupported,
      topologyType: updated.topologyType,
      replicaSetConfigured: updated.replicaSetConfigured,
    },
  };
}
