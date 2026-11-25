import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import {
  DatabaseConnectionError,
  sanitizeMongoUriForLog,
} from './databaseErrors.js';
import { DatabaseTopologyReport, verifyDatabaseTopology } from './topology.js';

export type DatabaseLifecycleState =
  | 'disconnected'
  | 'connecting'
  | 'connected_ready'
  | 'connected_transactions_unavailable'
  | 'recovering'
  | 'failed';

export interface ConnectDatabaseOptions {
  uri?: string;
  dbName?: string;
  expectedReplicaSet?: string;
  requireReplicaSet?: boolean;
  serverSelectionTimeoutMS?: number;
  connectTimeoutMS?: number;
  maxPoolSize?: number;
}

export interface DatabaseStatusSnapshot {
  state: DatabaseLifecycleState;
  readyState: number;
  transactionsSupported: boolean;
  topologyType: DatabaseTopologyReport['topologyType'];
  replicaSetConfigured: boolean;
  lastErrorMessage?: string;
}

class DatabaseConnectionManager {
  private state: DatabaseLifecycleState = 'disconnected';
  private activeUri: string | undefined;
  private activeOptions: ConnectDatabaseOptions = {};
  private connectingPromise: Promise<mongoose.Connection> | null = null;
  private lastTopology: DatabaseTopologyReport | null = null;
  private lastErrorMessage: string | undefined;
  private listenersBound = false;

  private bindConnectionListeners(): void {
    if (this.listenersBound) return;
    this.listenersBound = true;

    mongoose.connection.on('disconnected', () => {
      if (this.state !== 'disconnected') {
        this.state = 'recovering';
        this.lastTopology = null;
        logger.warn('MongoDB connection disconnected; entering recovering state');
      }
    });

    mongoose.connection.on('reconnected', () => {
      logger.info('MongoDB connection re-established; refreshing topology');
      void this.refreshTopology();
    });

    mongoose.connection.on('error', (err) => {
      this.lastErrorMessage = err instanceof Error ? err.message : 'Unknown database error';
      if (mongoose.connection.readyState !== 1) {
        this.state = 'failed';
      }
      logger.error({ errMessage: this.lastErrorMessage }, 'MongoDB connection error event');
    });
  }

  public async connect(options: ConnectDatabaseOptions = {}): Promise<mongoose.Connection> {
    const uri = options.uri ?? env.MONGODB_URI;
    if (!uri) {
      this.state = 'failed';
      this.lastErrorMessage = 'MONGODB_URI is not configured.';
      throw new DatabaseConnectionError('MONGODB_URI is not configured.');
    }

    // Prevent duplicate concurrent connection attempts
    if (this.connectingPromise) {
      return this.connectingPromise;
    }

    // Reuse existing healthy connection if targeting same URI, while refreshing options/topology
    if (
      mongoose.connection.readyState === 1 &&
      this.activeUri === uri &&
      this.state !== 'disconnected'
    ) {
      this.activeOptions = options;
      await this.refreshTopology();
      return mongoose.connection;
    }

    // If connected to a different URI, close cleanly first
    if (mongoose.connection.readyState !== 0 && this.activeUri !== uri) {
      await this.disconnect();
    }

    this.bindConnectionListeners();
    this.state = 'connecting';
    this.lastErrorMessage = undefined;
    this.activeOptions = options;

    const dbName = options.dbName ?? env.MONGODB_DATABASE;
    const expectedReplicaSet = options.expectedReplicaSet ?? env.MONGODB_REPLICA_SET;
    const requireReplicaSet = options.requireReplicaSet ?? env.MONGODB_REQUIRE_REPLICA_SET;
    const serverSelectionTimeoutMS =
      options.serverSelectionTimeoutMS ?? env.MONGODB_SERVER_SELECTION_TIMEOUT_MS;
    const connectTimeoutMS = options.connectTimeoutMS ?? env.MONGODB_CONNECT_TIMEOUT_MS;
    const maxPoolSize = options.maxPoolSize ?? env.MONGODB_MAX_POOL_SIZE;

    const safeUri = sanitizeMongoUriForLog(uri);

    this.connectingPromise = (async () => {
      try {
        logger.info({ uri: safeUri, dbName }, 'Connecting to MongoDB');
        await mongoose.connect(uri, {
          ...(dbName ? { dbName } : {}),
          serverSelectionTimeoutMS,
          connectTimeoutMS,
          maxPoolSize,
          autoIndex: env.NODE_ENV !== 'production',
        });

        this.activeUri = uri;

        const topology = await verifyDatabaseTopology(
          mongoose.connection,
          expectedReplicaSet,
          requireReplicaSet
        );
        this.lastTopology = topology;

        if (!topology.reachable) {
          this.state = 'failed';
          this.lastErrorMessage = topology.reason ?? 'Database unreachable after connect.';
          throw new DatabaseConnectionError(this.lastErrorMessage);
        }

        if (requireReplicaSet && !topology.transactionsSupported) {
          this.state = 'connected_transactions_unavailable';
          this.lastErrorMessage =
            topology.reason ?? 'MongoDB replica-set transactions are unavailable.';
          logger.warn(
            { topologyType: topology.topologyType, reason: this.lastErrorMessage },
            'Connected to MongoDB, but transactions are unavailable'
          );
          return mongoose.connection;
        }

        this.state = 'connected_ready';
        logger.info(
          {
            topologyType: topology.topologyType,
            replicaSetName: topology.replicaSetName,
          },
          'MongoDB connected and verified ready for ACID transactions'
        );

        return mongoose.connection;
      } catch (err) {
        this.state = 'failed';
        this.lastErrorMessage = err instanceof Error ? err.message : 'MongoDB connection failed.';
        logger.error({ uri: safeUri, errMessage: this.lastErrorMessage }, 'MongoDB connection failed');
        if (err instanceof DatabaseConnectionError) {
          throw err;
        }
        throw new DatabaseConnectionError(this.lastErrorMessage);
      } finally {
        this.connectingPromise = null;
      }
    })();

    return this.connectingPromise;
  }

  public async refreshTopology(): Promise<DatabaseTopologyReport> {
    const expectedReplicaSet = this.activeOptions.expectedReplicaSet ?? env.MONGODB_REPLICA_SET;
    const requireReplicaSet = this.activeOptions.requireReplicaSet ?? env.MONGODB_REQUIRE_REPLICA_SET;

    const report = await verifyDatabaseTopology(
      mongoose.connection,
      expectedReplicaSet,
      requireReplicaSet
    );
    this.lastTopology = report;

    if (!report.reachable) {
      this.state = mongoose.connection.readyState === 2 ? 'connecting' : 'disconnected';
      this.lastErrorMessage = report.reason;
    } else if (requireReplicaSet && !report.transactionsSupported) {
      this.state = 'connected_transactions_unavailable';
      this.lastErrorMessage = report.reason;
    } else {
      this.state = 'connected_ready';
      this.lastErrorMessage = undefined;
    }

    return report;
  }

  public async disconnect(): Promise<void> {
    this.state = 'disconnected';
    this.lastTopology = null;
    this.activeUri = undefined;
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
      logger.info('MongoDB connection closed cleanly');
    }
  }

  public getConnection(): mongoose.Connection {
    return mongoose.connection;
  }

  public getStatus(): DatabaseStatusSnapshot {
    return {
      state: this.state,
      readyState: mongoose.connection.readyState,
      transactionsSupported: Boolean(this.lastTopology?.transactionsSupported),
      topologyType: this.lastTopology?.topologyType ?? 'unknown',
      replicaSetConfigured: Boolean(this.lastTopology?.replicaSetName),
      ...(this.lastErrorMessage ? { lastErrorMessage: this.lastErrorMessage } : {}),
    };
  }

  public isReady(): boolean {
    return (
      this.state === 'connected_ready' &&
      mongoose.connection.readyState === 1 &&
      Boolean(this.lastTopology?.transactionsSupported)
    );
  }
}

const manager = new DatabaseConnectionManager();

export const connectDatabase = (options?: ConnectDatabaseOptions) => manager.connect(options);
export const disconnectDatabase = () => manager.disconnect();
export const getDatabaseConnection = () => manager.getConnection();
export const getDatabaseStatus = () => manager.getStatus();
export const isDatabaseReady = () => manager.isReady();
export const refreshDatabaseTopology = () => manager.refreshTopology();
