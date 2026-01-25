import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import { handler } from "../src/handlers/getLoan";
import { ddb } from "../src/lib/dynamoClient";

jest.mock("../src/lib/dynamoClient", () => ({
    ddb: { send: jest.fn() }
}));

describe("getLoan", () => {
    beforeAll(() => {
        process.env.TABLE_NAME = "test-table";
        process.env.LOAN_BY_ID_INDEX = "LoanById";
    });

    beforeEach(() => jest.clearAllMocks());

    it("returns loan by loanId", async () => {
        (ddb.send as jest.Mock).mockResolvedValueOnce({
            Items: [
                {
                    PK: "BOOK#book-1",
                    SK: "ACTIVE_LOAN",
                    loanId: "loan-1",
                    memberId: "member-1",
                    bookId: "book-1",
                    dueAt: "2024-12-31"
                }
            ]
        });

        const response = await handler({ pathParameters: { loanId: "loan-1" } });

        expect(ddb.send).toHaveBeenCalledWith(expect.any(QueryCommand));
        const command = (ddb.send as jest.Mock).mock.calls[0][0] as any;
        expect(command.input).toMatchObject({
            TableName: "test-table",
            IndexName: "LoanById",
            KeyConditionExpression: "GSI3PK = :loanId",
            ExpressionAttributeValues: { ":loanId": "LOAN#loan-1" },
            Limit: 1
        });
        expect(response.statusCode).toBe(200);
        const body = JSON.parse(response.body);
        expect(body.loanId).toBe("loan-1");
        expect(body.bookId).toBe("book-1");
    });

    it("returns 404 when loan not found", async () => {
        (ddb.send as jest.Mock).mockResolvedValueOnce({ Items: [] });

        const response = await handler({ pathParameters: { loanId: "missing" } });

        expect(response.statusCode).toBe(404);
        expect(JSON.parse(response.body).message).toBe("Loan not found");
    });
});
