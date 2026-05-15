import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { recall } from '../../services/recall.service.js';

const recallSchema = z.object({
    query: z.string().min(1),
    session_id: z.string().optional(),
    user_id: z.string().min(1),
    max_tokens: z.number().int().positive().default(512),
});

export function registerRecallRoutes(app: FastifyInstance): void {
    app.post('/recall', async (request) => {
        const body = recallSchema.parse(request.body);

        return recall({
            userId: body.user_id,
            query: body.query,
            maxTokens: body.max_tokens,
        });
    });
}
