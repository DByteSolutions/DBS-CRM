import { ClientSession, Model } from 'mongoose';
import { PaginationMeta } from '@dream-byte/shared';
import { buildPaginationMeta } from '../contracts/response.js';
import { MongoSortSpec } from '../contracts/sorting.js';

export interface RepositoryContext {
  session?: ClientSession;
  requestId?: string;
}

export interface PaginatedResult<T> {
  items: T[];
  pagination: PaginationMeta;
}

export interface FindPaginatedParams {
  filter: Record<string, unknown>;
  page: number;
  limit: number;
  sort: MongoSortSpec;
}

export interface BaseRepository<TDoc> {
  findById(id: string, ctx?: RepositoryContext): Promise<TDoc | null>;
  findPaginated(
    params: FindPaginatedParams,
    ctx?: RepositoryContext
  ): Promise<PaginatedResult<TDoc>>;
  create(
    payload: Partial<TDoc>,
    ctx?: RepositoryContext
  ): Promise<TDoc>;
  updateById(
    id: string,
    update: Record<string, unknown>,
    ctx?: RepositoryContext
  ): Promise<TDoc | null>;
}

/**
 * Shared Mongoose repository base that consistently propagates ClientSession
 * across reads and writes for transactional safety.
 */
export abstract class BaseMongooseRepository<TDoc extends object>
  implements BaseRepository<TDoc>
{
  protected constructor(protected readonly model: Model<TDoc>) {}

  async findById(id: string, ctx?: RepositoryContext): Promise<TDoc | null> {
    const query = this.model.findById(id);
    if (ctx?.session) {
      query.session(ctx.session);
    }
    return query.lean<TDoc | null>().exec();
  }

  async findPaginated(
    params: FindPaginatedParams,
    ctx?: RepositoryContext
  ): Promise<PaginatedResult<TDoc>> {
    const skip = (params.page - 1) * params.limit;

    const findQuery = this.model
      .find(params.filter)
      .sort(params.sort)
      .skip(skip)
      .limit(params.limit);
    const countQuery = this.model.countDocuments(params.filter);

    if (ctx?.session) {
      findQuery.session(ctx.session);
      countQuery.session(ctx.session);
    }

    const [items, totalCount] = await Promise.all([
      findQuery.lean<TDoc[]>().exec(),
      countQuery.exec(),
    ]);

    return {
      items,
      pagination: buildPaginationMeta(params.page, params.limit, totalCount),
    };
  }

  async create(
    payload: Partial<TDoc>,
    ctx?: RepositoryContext
  ): Promise<TDoc> {
    const doc = new this.model(payload);
    const saved = await doc.save({ session: ctx?.session });
    return saved.toObject() as TDoc;
  }

  async updateById(
    id: string,
    update: Record<string, unknown>,
    ctx?: RepositoryContext
  ): Promise<TDoc | null> {
    const query = this.model.findByIdAndUpdate(id, update, {
      new: true,
      runValidators: true,
      session: ctx?.session,
    });
    return query.lean<TDoc | null>().exec();
  }
}
