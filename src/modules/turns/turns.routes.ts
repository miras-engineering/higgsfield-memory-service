import type { FastifyInstance } from 'fastify';
import { nanoid } from 'nanoid';
import { z } from 'zod';
import { db } from '../../db/connection.js';
import { extractMemories } from '../../services/extraction.service.js';
import { saveMemory } from '../../services/memory.service.js';

const messageSchema = z.object({
    role: z.enum(['system', 'user', 'assistant']),
    content: z.string(),
});

const createTurnSchema = z.object({
    session_id: z.string().min(1),
    user_id: z.string().min(1).nullable().optional(),
    messages: z.array(messageSchema).min(1),
    timestamp: z.string().optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
});

export function registerTurnRoutes(app: FastifyInstance): void {
    app.post('/turns', async (request, reply) => {
        const body = createTurnSchema.parse(request.body);

        const turnId = `turn_${nanoid()}`;
        const now = new Date().toISOString();
        const text = body.messages.map((message) => message.content).join('\n');

        db.prepare(
            `
                INSERT INTO turns (
                    id,
                    session_id,
                    user_id,
                    messages_json,
                    text,
                    timestamp,
                    metadata_json,
                    created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `,
        ).run(
            turnId,
            body.session_id,
            body.user_id ?? null,
            JSON.stringify(body.messages),
            text,
            body.timestamp ?? now,
            JSON.stringify(body.metadata ?? {}),
            now,
        );

        const memories = extractMemories(text);

        for (const memory of memories) {
            saveMemory({
                ...memory,
                userId: body.user_id ?? null,
                sessionId: body.session_id,
                sourceTurnId: turnId,
            });
        }

        return reply.code(201).send({
            id: turnId,
            extracted_memories_count: memories.length,
        });
    });

    app.delete('/sessions/:session_id', async (request, reply) => {
        const params = z.object({
            session_id: z.string().min(1),
        }).parse(request.params);

        db.prepare(
            `
                DELETE FROM memories_fts
                WHERE memory_id IN (
                    SELECT id
                    FROM memories
                    WHERE session_id = ?
                )
            `,
        ).run(params.session_id);

        db.prepare('DELETE FROM memories WHERE session_id = ?').run(params.session_id);
        db.prepare('DELETE FROM turns WHERE session_id = ?').run(params.session_id);

        return reply.code(204).send();
    });
}
