export function json(statusCode: number, body: unknown) {
    return {
        statusCode,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    };
}

export function parseBody(event: any) {
    if (!event?.body) return null;
    try {
        return JSON.parse(event.body);
    } catch {
        return null;
    }
}