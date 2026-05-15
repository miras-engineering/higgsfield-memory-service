import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';

describe('memory service', () => {
    let app: FastifyInstance;

    beforeAll(async () => {
        app = buildApp();
        await app.ready();
    });

    afterAll(async () => {
        await app.close();
    });

    it('returns health status', async () => {
        const response = await app.inject({
            method: 'GET',
            url: '/health',
        });

        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual({
            status: 'ok',
            service: 'higgsfield-memory-service',
        });
    });

    it('stores turns and extracts structured memories', async () => {
        const response = await app.inject({
            method: 'POST',
            url: '/turns',
            payload: {
                session_id: 'test-session-1',
                user_id: 'test-user-1',
                messages: [
                    {
                        role: 'user',
                        content: 'I just moved to Berlin from NYC last month. I work at Stripe. My dog is named Biscuit. I prefer concise answers.',
                    },
                ],
            },
        });

        expect(response.statusCode).toBe(201);
        expect(response.json().extracted_memories_count).toBeGreaterThan(0);

        const memoriesResponse = await app.inject({
            method: 'GET',
            url: '/users/test-user-1/memories',
        });

        const body = memoriesResponse.json();

        expect(memoriesResponse.statusCode).toBe(200);
        expect(body.memories).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    key: 'location.current_city',
                    value: 'Berlin',
                    active: 1,
                }),
                expect.objectContaining({
                    key: 'employment.current_company',
                    value: 'Stripe',
                    active: 1,
                }),
            ]),
        );
    });

    it('recalls relevant user context', async () => {
        const response = await app.inject({
            method: 'POST',
            url: '/recall',
            payload: {
                query: 'Where does this user live?',
                user_id: 'test-user-1',
                max_tokens: 512,
            },
        });

        expect(response.statusCode).toBe(200);

        const body = response.json();

        expect(body.context).toContain('Berlin');
        expect(body.citations.length).toBeGreaterThan(0);
    });

    it('handles contradictions by superseding old memories', async () => {
        const response = await app.inject({
            method: 'POST',
            url: '/turns',
            payload: {
                session_id: 'test-session-2',
                user_id: 'test-user-1',
                messages: [
                    {
                        role: 'user',
                        content: 'I just joined Notion.',
                    },
                ],
            },
        });

        expect(response.statusCode).toBe(201);

        const memoriesResponse = await app.inject({
            method: 'GET',
            url: '/users/test-user-1/memories',
        });

        const memories = memoriesResponse.json().memories;

        expect(memories).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    key: 'employment.current_company',
                    value: 'Notion',
                    active: 1,
                }),
                expect.objectContaining({
                    key: 'employment.current_company',
                    value: 'Stripe',
                    active: 0,
                }),
            ]),
        );
    });

    it('searches memories', async () => {
        const response = await app.inject({
            method: 'POST',
            url: '/search',
            payload: {
                query: 'Berlin',
                user_id: 'test-user-1',
                limit: 10,
            },
        });

        expect(response.statusCode).toBe(200);

        const body = response.json();

        expect(body.results).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    content: 'Berlin',
                    session_id: 'test-session-1',
                }),
            ]),
        );
    });

    it('returns 400 for malformed input', async () => {
        const response = await app.inject({
            method: 'POST',
            url: '/turns',
            payload: {
                user_id: 'broken-user',
                messages: [],
            },
        });

        expect(response.statusCode).toBe(400);
    });
});
