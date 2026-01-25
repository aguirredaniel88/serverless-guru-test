import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import { handler } from "../src/handlers/listOverdueLoans";
import { ddb } from "../src/lib/dynamoClient";

jest.mock("../src/lib/dynamoClient", () => ({
    ddb: { send: jest.fn() }
}));

describe("listOverdueLoans", () => {
    beforeAll(() => {
        process.env.TABLE_NAME = "test-table";
        process.env.DUE_DATE_INDEX = "DueDateIndex";
    });

    beforeEach(() => jest.clearAllMocks());

    it("lists overdue loans up to provided date", async () => {
        (ddb.send as jest.Mock).mockResolvedValueOnce({
            Count: 1,
            Items: [
                {
                    loanId: "loan-1",
                    memberId: "member-1",
                    bookId: "book-1",
                    loanedAt: "2024-01-01",
                    dueAt: "2024-02-01"
                }
            ]
        });

        const response = await handler({
            queryStringParameters: { before: "2024-03-01" }
        });

        expect(ddb.send).toHaveBeenCalledWith(expect.any(QueryCommand));
        const command = (ddb.send as jest.Mock).mock.calls[0][0] as any;
        expect(command.input).toMatchObject({
            TableName: "test-table",
            IndexName: "DueDateIndex",
            KeyConditionExpression: "GSI2PK = :pk AND GSI2SK <= :before",
            ExpressionAttributeValues: {
                ":pk": "DUE",
                ":before": "2024-03-01#~"
            }
        });

        expect(response.statusCode).toBe(200);
        const body = JSON.parse(response.body);
        expect(body.dueDate).toBe("2024-03-01");
        expect(body.count).toBe(1);
        expect(body.items[0]).toMatchObject({
            loanId: "loan-1",
            bookId: "book-1",
            dueAt: "2024-02-01"
        });
    });

    it("returns 400 for malformed date", async () => {
        const response = await handler({
            queryStringParameters: { before: "2024-13-99" }
        });

        expect(response.statusCode).toBe(400);
        expect(JSON.parse(response.body).message).toBe("before must be YYYY-MM-DD");
        expect(ddb.send).not.toHaveBeenCalled();
    });
});
