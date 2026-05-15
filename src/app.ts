import Fastify from 'fastify';
import { ZodError } from 'zod';
import { initializeSchema } from './db/schema.js';
import { registerTurnRoutes } from './modules/turns/turns.routes.js';
import { registerMemoryRoutes } from './modules/memories/memories.routes.js';
import { registerRecallRoutes } from './modules/recall/recall.routes.js';
import { registerSearchRoutes } from './modules/search/search.routes.js';

export function buildApp() {
    initializeSchema();

    const app = Fastify({
        logger: true,
    });

    app.setErrorHandler((error, _request, reply) => {
        if (error instanceof ZodError) {
            return reply.code(400).send({
                error: 'Validation error',
                details: error.issues,
            });
        }

        app.log.error(error);

        return reply.code(500).send({
            error: 'Internal server error',
        });
    });

    app.get('/health', async () => {
        return {
            status: 'ok',
            service: 'higgsfield-memory-service',
        };
    });

    registerTurnRoutes(app);
    registerMemoryRoutes(app);
    registerRecallRoutes(app);
    registerSearchRoutes(app);

    return app;
}
