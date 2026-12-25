import type { Instrumentation } from 'next';
import { logError } from '@/lib/log';

/**
 * Called by Next.js for every uncaught server error. The route pattern is logged
 * instead of the real path, which can hold record ids and search parameters.
 */
export const onRequestError: Instrumentation.onRequestError = (error, request, context) => {
  logError('request_failed', error, {
    method: request.method,
    route: context.routePath,
    routeType: context.routeType,
  });
};
