interface DevToolsInputClient {
    sendCommand(
        method: string,
        commandParams?: Record<string, unknown>,
    ): Promise<unknown>;
}

const ENTER_KEY = {
    key: 'Enter',
    code: 'Enter',
    windowsVirtualKeyCode: 13,
    nativeVirtualKeyCode: 13,
};

async function insertLineBreak(client: DevToolsInputClient): Promise<void> {
    await client.sendCommand('Input.dispatchKeyEvent', {
        type: 'keyDown',
        ...ENTER_KEY,
    });
    await client.sendCommand('Input.dispatchKeyEvent', {
        type: 'keyUp',
        ...ENTER_KEY,
    });
}

export async function insertThreadsText(
    client: DevToolsInputClient,
    text: string,
): Promise<void> {
    const lines = text.replace(/\r\n?/g, '\n').split('\n');

    // Threads' Lexical editor only preserves a paragraph break when it sees
    // an Enter key event; a newline inside Input.insertText is flattened.
    for (const [index, line] of lines.entries()) {
        if (line) {
            await client.sendCommand('Input.insertText', { text: line });
        }
        if (index < lines.length - 1) {
            await insertLineBreak(client);
        }
    }
}
