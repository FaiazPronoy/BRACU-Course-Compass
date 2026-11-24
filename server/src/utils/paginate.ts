import { Request, Response } from 'express';

/** Reads ?page and ?limit safely. The response body stays a plain array; the total goes in a header. */
export function pageOf(req: Request, fallback: number, max = 100) {
  const limit = Math.min(Math.max(1, Number.parseInt(String(req.query.limit), 10) || fallback), max);
  const page = Math.max(1, Number.parseInt(String(req.query.page), 10) || 1);
  return { limit, page, skip: (page - 1) * limit };
}

export const setTotal = (res: Response, total: number) => res.set('X-Total-Count', String(total));
