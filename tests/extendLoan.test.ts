import { QueryCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { handler } from "../src/handlers/extendLoan";
import { ddb } from "../src/lib/dynamoClient";

jest.mock("../src/lib/dynamoClient", () => ({
    ddb: { send: jest.fn() }
}));

describe("extendLoan", () => {
    beforeAll(() => {
        process.env.TABLE_NAME = "test-table";
        process.env.LOAN_BY_ID_INDEX = "LoanById";
    });

    beforeEach(() => jest.clearAllMocks());

    it("extends due date for an existing loan", async () => {
        const existingLoan = {
            PK: "BOOK#book-1",
            SK: "ACTIVE_LOAN",
            loanId: "loan-1",
            memberId: "member-1",
            bookId: "book-1",
            dueAt: "2024-12-31"
        };

        (ddb.send as jest.Mock)
            .mockResolvedValueOnce({ Items: [existingLoan] }) // query
            .mockResolvedValueOnce({
                Attributes: { ...existingLoan, dueAt: "2025-01-31", GSI2SK: "2025-01-31#loan-1" }
            }); // update

        const response = await handler({
            pathParameters: { loanId: "loan-1" },
            body: JSON.stringify({ dueAt: "2025-01-31" })
        });

        expect(ddb.send).toHaveBeenNthCalledWith(1, expect.any(QueryCommand));
        expect(ddb.send).toHaveBeenNthCalledWith(2, expect.any(UpdateCommand));

        const update = (ddb.send as jest.Mock).mock.calls[1][0] as any;
        expect(update.input).toMatchObject({
            TableName: "test-table",
            Key: { PK: "BOOK#book-1", SK: "ACTIVE_LOAN" },
            ConditionExpression: "attribute_exists(PK) AND loanId = :loanId AND dueAt <= :newDue",
            ExpressionAttributeValues: {
                ":loanId": "loan-1",
                ":newDue": "2025-01-31",
                ":newGsi2": "2025-01-31#loan-1"
            }
        });

        expect(response.statusCode).toBe(200);
        const body = JSON.parse(response.body);
        expect(body.dueAt).toBe("2025-01-31");
    });

    it("returns 404 when loanId is not found", async () => {
        (ddb.send as jest.Mock).mockResolvedValueOnce({ Items: [] });

        const response = await handler({
            pathParameters: { loanId: "missing" },
            body: JSON.stringify({ dueAt: "2025-01-31" })
        });

        expect(response.statusCode).toBe(404);
        expect(JSON.parse(response.body).message).toBe("Loan not found");
        expect(ddb.send).toHaveBeenCalledTimes(1);
    });

    it("returns 409 when condition fails (earlier due date or stale item)", async () => {
        const existingLoan = {
            PK: "BOOK#book-1",
            SK: "ACTIVE_LOAN",
            loanId: "loan-1",
            memberId: "member-1",
            bookId: "book-1",
            dueAt: "2024-12-31"
        };

        (ddb.send as jest.Mock)
            .mockResolvedValueOnce({ Items: [existingLoan] })
            .mockRejectedValueOnce(
                Object.assign(new Error("Conditional check failed"), { name: "ConditionalCheckFailedException" })
            );

        const response = await handler({
            pathParameters: { loanId: "loan-1" },
            body: JSON.stringify({ dueAt: "2024-01-01" })
        });

        expect(response.statusCode).toBe(409);
        expect(JSON.parse(response.body).message).toBe("Loan not found or new due date earlier than current");
    });
});
