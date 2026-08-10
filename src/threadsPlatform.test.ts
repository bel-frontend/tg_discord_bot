import { describe, expect, mock, test } from 'bun:test';
import { ThreadsPlatform } from './platforms/threads';

describe('ThreadsPlatform local publisher adapter', () => {
    test('describes the desktop browser connection flow', () => {
        const platform = new ThreadsPlatform();
        expect(platform.desktopOnly).toBe(true);
        expect(platform.setup.connect).toBe('desktop-browser');
        expect(platform.setup.summary).toContain('inside Composer Desktop');
        expect(platform.setup.steps.join('\n')).toContain('Connect Threads');
        expect(platform.setup.notes.join('\n')).toContain('never uploaded');
    });

    test('keeps the Threads markdown preview', () => {
        const platform = new ThreadsPlatform();
        expect(platform.toPreviewHtml('**Hello**')).toContain('Hello');
    });

    test('keeps Threads visible in the desktop picker between heartbeats', async () => {
        const platform = new ThreadsPlatform();

        expect(
            await platform.listChannels({ accountId: 'workspace-id' }),
        ).toEqual([{ id: 'me', name: 'Local Threads profile' }]);
        expect(await platform.listChannels()).toEqual([]);
    });

    test('publishes text over 500 characters as a reply chain', async () => {
        const jobs: Array<Record<string, unknown>> = [];
        const platform = new ThreadsPlatform({
            hasOnlineLocalPublisher: mock(async () => true),
            enqueueLocalPublisherJob: mock(async (job) => {
                jobs.push(job.payload);
                return `job-${jobs.length}`;
            }),
            waitForLocalPublisherJob: mock(async (_accountId, jobId) => {
                const number = Number(jobId.slice('job-'.length));
                return {
                    messageId: `message-${number}`,
                    link: `https://www.threads.com/@composer/post/${number}`,
                };
            }),
        });

        const [result] = await platform.publish(
            ['me'],
            { markdown: 'word '.repeat(120).trim() },
            { accountId: 'workspace-id' },
        );

        expect(jobs).toHaveLength(2);
        expect(String(jobs[0].text).length).toBeLessThanOrEqual(500);
        expect(jobs[0].replyToLink).toBeUndefined();
        expect(jobs[1].replyToLink).toBe(
            'https://www.threads.com/@composer/post/1',
        );
        expect(result).toEqual({
            platform: 'threads',
            channelId: 'me',
            ok: true,
            messageIds: ['message-1', 'message-2'],
            link: 'https://www.threads.com/@composer/post/1',
        });
    });

    test('preserves line breaks in the local publisher payload', async () => {
        const jobs: Array<Record<string, unknown>> = [];
        const platform = new ThreadsPlatform({
            hasOnlineLocalPublisher: mock(async () => true),
            enqueueLocalPublisherJob: mock(async (job) => {
                jobs.push(job.payload);
                return 'job-1';
            }),
            waitForLocalPublisherJob: mock(async () => ({
                messageId: 'ROOT',
                link: 'https://www.threads.com/@composer/post/ROOT',
            })),
        });

        await platform.publish(
            ['me'],
            { markdown: 'first\nsecond\n\nfourth' },
            { accountId: 'workspace-id' },
        );

        expect(jobs).toEqual([{ text: 'first\nsecond\n\nfourth' }]);
    });

    test('preserves line breaks when publishing a reply chain', async () => {
        const jobs: Array<Record<string, unknown>> = [];
        const markdown = Array.from(
            { length: 80 },
            (_, index) => `Line ${index}.`,
        ).join('\n');
        const platform = new ThreadsPlatform({
            hasOnlineLocalPublisher: mock(async () => true),
            enqueueLocalPublisherJob: mock(async (job) => {
                jobs.push(job.payload);
                return `job-${jobs.length}`;
            }),
            waitForLocalPublisherJob: mock(async (_accountId, jobId) => {
                const number = Number(jobId.slice('job-'.length));
                return {
                    messageId: `message-${number}`,
                    link: `https://www.threads.com/@composer/post/${number}`,
                };
            }),
        });

        await platform.publish(
            ['me'],
            { markdown },
            { accountId: 'workspace-id' },
        );

        expect(jobs.length).toBeGreaterThan(1);
        expect(jobs.every((job) => String(job.text).length <= 500)).toBe(true);
        expect(jobs.map((job) => job.text).join('\n')).toBe(markdown);
    });

    test('balances a short introduction across the reply chain', async () => {
        const jobs: Array<Record<string, unknown>> = [];
        const markdown =
            `Short introduction.\n${'long paragraph words '.repeat(45)}`;
        const platform = new ThreadsPlatform({
            hasOnlineLocalPublisher: mock(async () => true),
            enqueueLocalPublisherJob: mock(async (job) => {
                jobs.push(job.payload);
                return `job-${jobs.length}`;
            }),
            waitForLocalPublisherJob: mock(async (_accountId, jobId) => {
                const number = Number(jobId.slice('job-'.length));
                return {
                    messageId: `message-${number}`,
                    link: `https://www.threads.com/@composer/post/${number}`,
                };
            }),
        });

        await platform.publish(
            ['me'],
            { markdown },
            { accountId: 'workspace-id' },
        );

        const lengths = jobs.map((job) => String(job.text).length);
        expect(jobs).toHaveLength(2);
        expect(Math.max(...lengths)).toBeLessThanOrEqual(500);
        expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThan(30);
    });

    test('keeps the first post reference when a later reply fails', async () => {
        let jobNumber = 0;
        const platform = new ThreadsPlatform({
            hasOnlineLocalPublisher: mock(async () => true),
            enqueueLocalPublisherJob: mock(async () => `job-${++jobNumber}`),
            waitForLocalPublisherJob: mock(async (_accountId, jobId) => {
                if (jobId === 'job-2') throw new Error('Reply failed');
                return {
                    messageId: 'ROOT',
                    link: 'https://www.threads.com/@composer/post/ROOT',
                };
            }),
        });

        const [result] = await platform.publish(
            ['me'],
            { markdown: 'word '.repeat(120).trim() },
            { accountId: 'workspace-id' },
        );

        expect(result).toEqual({
            platform: 'threads',
            channelId: 'me',
            ok: false,
            messageIds: ['ROOT'],
            link: 'https://www.threads.com/@composer/post/ROOT',
            error: 'Reply failed',
        });
    });

    test('deletes a stored reply chain from replies back to the root', async () => {
        const jobs: Array<Record<string, unknown>> = [];
        const platform = new ThreadsPlatform({
            hasOnlineLocalPublisher: mock(async () => true),
            enqueueLocalPublisherJob: mock(async (job) => {
                jobs.push(job.payload);
                return `job-${jobs.length}`;
            }),
            waitForLocalPublisherJob: mock(async () => ({})),
        });

        const [result] = await platform.delete!(
            [
                {
                    channelId: 'me',
                    messageIds: ['ROOT', 'REPLY'],
                    link: 'https://www.threads.com/@composer/post/ROOT',
                },
            ],
            { accountId: 'workspace-id' },
        );

        expect(jobs).toEqual([
            { link: 'https://www.threads.com/@composer/post/REPLY' },
            { link: 'https://www.threads.com/@composer/post/ROOT' },
        ]);
        expect(result).toEqual({
            platform: 'threads',
            channelId: 'me',
            ok: true,
            messageIds: ['ROOT', 'REPLY'],
        });
    });
});
