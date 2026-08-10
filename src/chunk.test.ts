import { describe, expect, test } from 'bun:test';
import { splitTextIntoBalancedChunks } from './chunk';

describe('splitTextIntoBalancedChunks', () => {
    test('balances a short introduction with a long paragraph', () => {
        const text =
            `Short introduction.\n${'long paragraph words '.repeat(45)}`;

        const chunks = splitTextIntoBalancedChunks(text, 500);
        const lengths = chunks.map((chunk) => chunk.length);

        expect(chunks).toHaveLength(2);
        expect(Math.max(...lengths)).toBeLessThanOrEqual(500);
        expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThan(30);
        expect(
            chunks.map((chunk) => chunk.replace(/\s+/g, ' ')).join(' '),
        ).toBe(text.trim().replace(/\s+/g, ' '));
    });

    test('prefers a nearby line break over splitting a line', () => {
        const text = Array.from(
            { length: 80 },
            (_, index) => `Line ${index}.`,
        ).join('\n');

        const chunks = splitTextIntoBalancedChunks(text, 500);

        expect(chunks).toHaveLength(2);
        expect(chunks.join('\n')).toBe(text);
    });

    test('hard-splits an unbroken value into balanced chunks', () => {
        const chunks = splitTextIntoBalancedChunks('x'.repeat(1_001), 500);

        expect(chunks.map((chunk) => chunk.length)).toEqual([334, 334, 333]);
    });
});
