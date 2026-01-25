import { TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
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

        expect(ddb.send).toHaveBeenCalledWith(expect.any(TransactWriteCommand));
        const command = (ddb.send as jest.Mock).mock.calls[0][0] as any;
        expect(command.input).toMatchObject({
            TransactItems: [
                {
                    Put: {
                        TableName: "test-table",
                        Item: expect.objectContaining({
                            PK: "BOOK#book-1",
                            SK: "ACTIVE_LOAN",
                            GSI1PK: "MEMBER#member-1",
                            GSI1SK: expect.any(String),
                            GSI2PK: "DUE",
                            GSI2SK: expect.stringMatching(/^2024-12-31#/),
                            GSI3PK: expect.stringMatching(/^LOAN#/),
                            GSI3SK: "BOOK#book-1",
                            memberId: "member-1",
                            bookId: "book-1",
                            dueAt: "2024-12-31",
                            loanedAt: expect.any(String),
                            loanId: expect.stringMatching(
                                /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
                            )
                        }),
                        ConditionExpression: "attribute_not_exists(PK)"
                    }
                }
            ]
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

    it("rejects malformed dueAt date", async () => {
        const response = await handler({
            body: JSON.stringify({
                memberId: "member-1",
                bookId: "book-1",
                dueAt: "2024-13-99"
            })
        });

        expect(response.statusCode).toBe(400);
        expect(JSON.parse(response.body).message).toBe("Malformed dueAt");
        expect(ddb.send).not.toHaveBeenCalled();
    });

    it("returns 409 when a loan already exists for the book", async () => {
        (ddb.send as jest.Mock).mockRejectedValue(
            Object.assign(new Error("ConditionalCheckFailed"), { name: "TransactionCanceledException" })
        );

        const response = await handler({
            body: JSON.stringify({
                memberId: "member-1",
                bookId: "book-1",
                dueAt: "2024-12-31"
            })
        });

        expect(response.statusCode).toBe(409);
        expect(JSON.parse(response.body).message).toBe("Book already has an active loan");
    });
});
