import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../../db/connection.js';

export function registerMemoryRoutes(app: FastifyInstance): void {
    app.get('/users/:user_id/memories', async (request) => {
        const params = z.object({
            user_id: z.string().min(1),
        }).parse(request.params);

        const memories = db
            .prepare(
                `
        SELECT
          id,
          type,
          topic,
          key,
          value,
          confidence,
          session_id AS source_session,
          source_turn_id AS source_turn,
          created_at,
          updated_at,
          supersedes,
          active
        FROM memories
        WHERE user_id = ?
        ORDER BY active DESC, updated_at DESC
        `,
            )
            .all(params.user_id);

        return {
            memories,
        };
    });

    app.delete('/users/:user_id', async (request, reply) => {
        const params = z.object({
            user_id: z.string().min(1),
        }).parse(request.params);

        db.prepare('DELETE FROM memories_fts WHERE user_id = ?').run(params.user_id);
        db.prepare('DELETE FROM memories WHERE user_id = ?').run(params.user_id);
        db.prepare('DELETE FROM turns WHERE user_id = ?').run(params.user_id);

        return reply.code(204).send();
    });
}
