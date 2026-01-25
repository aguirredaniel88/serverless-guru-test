import { PutCommand } from "@aws-sdk/lib-dynamodb";
import { handler } from "../src/handlers/createLoan";
import { ddb } from "../src/lib/dynamoClient";

jest.mock("../src/lib/dynamoClient", () => ({
    ddb: { send: jest.fn() }
}));

describe("createLoan", () => {
    beforeAll(() => {
        process.env.TABLE_NAME = "test-table";
    });

    beforeEach(() => jest.clearAllMocks());

    it("writes full loan and returns 201", async () => {
        (ddb.send as jest.Mock).mockResolvedValue({});
        const response = await handler({
            body: JSON.stringify({
                memberId: "member-1",
                bookId: "book-1",
                dueAt: "2024-12-31"
            })
        });

        expect(ddb.send).toHaveBeenCalledWith(expect.any(PutCommand));
        const command = (ddb.send as jest.Mock).mock.calls[0][0] as any;
        expect(command.input).toMatchObject({
            TableName: "test-table",
            Item: expect.objectContaining({
                PK: expect.stringMatching(/^LOAN#/),
                SK: "MEMBER#member-1",
                memberId: "member-1",
                bookId: "book-1",
                dueAt: "2024-12-31",
                status: "active"
            }),
            ConditionExpression: "attribute_not_exists(PK)"
        });
        expect(response.statusCode).toBe(201);
        const body = JSON.parse(response.body);
        expect(body.loanId).toBeDefined();
    });

    it("rejects missing fields", async () => {
        const response = await handler({ body: "{}" });
        expect(response.statusCode).toBe(400);
        expect(ddb.send).not.toHaveBeenCalled();
    });
});