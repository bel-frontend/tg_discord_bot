import { describe, expect, mock, test } from 'bun:test';
import { insertThreadsText } from './textInput';

describe('insertThreadsText', () => {
    test('types line breaks as Enter key presses', async () => {
        const commands: Array<{
            method: string;
            params?: Record<string, unknown>;
        }> = [];
        const client = {
            sendCommand: mock(
                async (method: string, params?: Record<string, unknown>) => {
                    commands.push({ method, params });
                },
            ),
        };

        await insertThreadsText(client, 'first\nsecond\n\nfourth');

        expect(commands).toEqual([
            { method: 'Input.insertText', params: { text: 'first' } },
            {
                method: 'Input.dispatchKeyEvent',
                params: {
                    type: 'keyDown',
                    key: 'Enter',
                    code: 'Enter',
                    windowsVirtualKeyCode: 13,
                    nativeVirtualKeyCode: 13,
                },
            },
            {
                method: 'Input.dispatchKeyEvent',
                params: {
                    type: 'keyUp',
                    key: 'Enter',
                    code: 'Enter',
                    windowsVirtualKeyCode: 13,
                    nativeVirtualKeyCode: 13,
                },
            },
            { method: 'Input.insertText', params: { text: 'second' } },
            {
                method: 'Input.dispatchKeyEvent',
                params: {
                    type: 'keyDown',
                    key: 'Enter',
                    code: 'Enter',
                    windowsVirtualKeyCode: 13,
                    nativeVirtualKeyCode: 13,
                },
            },
            {
                method: 'Input.dispatchKeyEvent',
                params: {
                    type: 'keyUp',
                    key: 'Enter',
                    code: 'Enter',
                    windowsVirtualKeyCode: 13,
                    nativeVirtualKeyCode: 13,
                },
            },
            {
                method: 'Input.dispatchKeyEvent',
                params: {
                    type: 'keyDown',
                    key: 'Enter',
                    code: 'Enter',
                    windowsVirtualKeyCode: 13,
                    nativeVirtualKeyCode: 13,
                },
            },
            {
                method: 'Input.dispatchKeyEvent',
                params: {
                    type: 'keyUp',
                    key: 'Enter',
                    code: 'Enter',
                    windowsVirtualKeyCode: 13,
                    nativeVirtualKeyCode: 13,
                },
            },
            { method: 'Input.insertText', params: { text: 'fourth' } },
        ]);
    });

    test('normalizes CRLF and lone CR line endings', async () => {
        const commands: string[] = [];
        const client = {
            sendCommand: mock(
                async (method: string, params?: Record<string, unknown>) => {
                    commands.push(
                        method === 'Input.insertText'
                            ? String(params?.text)
                            : String(params?.type),
                    );
                },
            ),
        };

        await insertThreadsText(client, 'one\r\ntwo\rthree');

        expect(commands).toEqual([
            'one',
            'keyDown',
            'keyUp',
            'two',
            'keyDown',
            'keyUp',
            'three',
        ]);
    });
});
