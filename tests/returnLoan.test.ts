import { DeleteCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { handler } from "../src/handlers/returnLoan";
import { ddb } from "../src/lib/dynamoClient";

jest.mock("../src/lib/dynamoClient", () => ({
    ddb: { send: jest.fn() }
}));

describe("returnLoan", () => {
    beforeAll(() => {
        process.env.TABLE_NAME = "test-table";
        process.env.LOAN_BY_ID_INDEX = "LoanById";
    });

    beforeEach(() => jest.clearAllMocks());

    it("deletes an active loan by id", async () => {
        const existing = {
            PK: "BOOK#book-1",
            SK: "ACTIVE_LOAN",
            loanId: "loan-1",
            memberId: "member-1",
            bookId: "book-1",
            dueAt: "2024-02-01"
        };

        (ddb.send as jest.Mock)
            .mockResolvedValueOnce({ Items: [existing] }) // query
            .mockResolvedValueOnce({ Attributes: existing }); // delete

        const response = await handler({ pathParameters: { loanId: "loan-1" } });

        expect(ddb.send).toHaveBeenNthCalledWith(1, expect.any(QueryCommand));
        expect(ddb.send).toHaveBeenNthCalledWith(2, expect.any(DeleteCommand));
        const deleteCommand = (ddb.send as jest.Mock).mock.calls[1][0] as any;
        expect(deleteCommand.input).toMatchObject({
            TableName: "test-table",
            Key: { PK: "BOOK#book-1", SK: "ACTIVE_LOAN" },
            ConditionExpression: "attribute_exists(PK) AND loanId = :loanId",
            ExpressionAttributeValues: { ":loanId": "loan-1" }
        });

        expect(response.statusCode).toBe(200);
        const body = JSON.parse(response.body);
        expect(body.loanId).toBe("loan-1");
        expect(body.bookId).toBe("book-1");
    });

    it("returns 400 when loanId is missing", async () => {
        const response = await handler({ pathParameters: {} });
        expect(response.statusCode).toBe(400);
        expect(JSON.parse(response.body).message).toBe("loanId is required");
        expect(ddb.send).not.toHaveBeenCalled();
    });

    it("returns 404 when loan not found", async () => {
        (ddb.send as jest.Mock).mockResolvedValueOnce({ Items: [] });

        const response = await handler({ pathParameters: { loanId: "missing" } });

        expect(response.statusCode).toBe(404);
        expect(JSON.parse(response.body).message).toBe("Loan not found");
    });

    it("returns 404 when delete condition fails", async () => {
        const existing = {
            PK: "BOOK#book-1",
            SK: "ACTIVE_LOAN",
            loanId: "loan-1"
        };

        (ddb.send as jest.Mock)
            .mockResolvedValueOnce({ Items: [existing] })
            .mockRejectedValueOnce(
                Object.assign(new Error("Conditional check failed"), { name: "ConditionalCheckFailedException" })
            );

        const response = await handler({ pathParameters: { loanId: "loan-1" } });

        expect(response.statusCode).toBe(404);
        expect(JSON.parse(response.body).message).toBe("Loan not found or already returned");
    });
});
