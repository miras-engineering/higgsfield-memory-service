import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../../db/connection.js';

const searchSchema = z.object({
    query: z.string().min(1),
    user_id: z.string().optional(),
    limit: z.number().int().positive().max(50).default(10),
});

type SearchRow = {
    content: string;
    session_id: string;
    timestamp: string;
    score: number;
    key: string;
    topic: string;
};

export function registerSearchRoutes(app: FastifyInstance): void {
    app.post('/search', async (request) => {
        const body = searchSchema.parse(request.body);
        const ftsQuery = buildFtsQuery(body.query);

        if (!ftsQuery) {
            return {
                results: [],
            };
        }

        const rows = db
            .prepare(
                `
                SELECT
                    m.value AS content,
                    m.session_id,
                    m.updated_at AS timestamp,
                    m.confidence AS score,
                    m.key,
                    m.topic
                FROM memories_fts f
                JOIN memories m ON m.id = f.memory_id
                WHERE memories_fts MATCH ?
                  AND (? IS NULL OR m.user_id = ?)
                  AND m.active = 1
                LIMIT ?
                `,
            )
            .all(ftsQuery, body.user_id ?? null, body.user_id ?? null, body.limit) as SearchRow[];

        return {
            results: rows.map((row) => ({
                content: row.content,
                score: row.score,
                session_id: row.session_id,
                timestamp: row.timestamp,
                metadata: {
                    key: row.key,
                    topic: row.topic,
                },
            })),
        };
    });
}

function buildFtsQuery(query: string): string {
    const tokens = query
        .toLowerCase()
        .match(/[a-z0-9]+/g);

    return tokens?.join(' OR ') ?? '';
}
