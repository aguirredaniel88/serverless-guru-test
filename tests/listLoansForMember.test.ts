import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import { handler } from "../src/handlers/listLoansForMember";
import { ddb } from "../src/lib/dynamoClient";

jest.mock("../src/lib/dynamoClient", () => ({
    ddb: { send: jest.fn() }
}));

describe("listLoansForMember", () => {
    beforeAll(() => {
        process.env.TABLE_NAME = "test-table";
        process.env.MEMBER_LOANS_INDEX = "MemberLoans";
    });

    beforeEach(() => jest.clearAllMocks());

    it("returns loans for a member with pagination cap", async () => {
        (ddb.send as jest.Mock).mockResolvedValueOnce({
            Count: 2,
            Items: [
                {
                    loanId: "loan-1",
                    memberId: "member-1",
                    bookId: "book-1",
                    loanedAt: "2024-01-01",
                    dueAt: "2024-02-01"
                },
                {
                    loanId: "loan-2",
                    memberId: "member-1",
                    bookId: "book-2",
                    loanedAt: "2024-03-01",
                    dueAt: "2024-04-01"
                }
            ]
        });

        const response = await handler({
            pathParameters: { memberId: "member-1" },
            queryStringParameters: { limit: "150" }
        });

        expect(ddb.send).toHaveBeenCalledWith(expect.any(QueryCommand));
        const command = (ddb.send as jest.Mock).mock.calls[0][0] as any;
        expect(command.input).toMatchObject({
            TableName: "test-table",
            IndexName: "MemberLoans",
            KeyConditionExpression: "GSI1PK = :pk",
            ExpressionAttributeValues: { ":pk": "MEMBER#member-1" },
            Limit: 100, // capped to 100
            ScanIndexForward: false
        });

        expect(response.statusCode).toBe(200);
        const body = JSON.parse(response.body);
        expect(body.memberId).toBe("member-1");
        expect(body.count).toBe(2);
        expect(body.items).toHaveLength(2);
        expect(body.items[0]).toMatchObject({
            loanId: "loan-1",
            bookId: "book-1",
            dueAt: "2024-02-01"
        });
    });

    it("returns 400 when memberId is missing", async () => {
        const response = await handler({ pathParameters: {} });
        expect(response.statusCode).toBe(400);
        expect(JSON.parse(response.body).message).toBe("memberId is required");
        expect(ddb.send).not.toHaveBeenCalled();
    });

    it("returns 400 when limit is invalid", async () => {
        const response = await handler({
            pathParameters: { memberId: "member-1" },
            queryStringParameters: { limit: "abc" }
        });

        expect(response.statusCode).toBe(400);
        expect(JSON.parse(response.body).message).toBe("limit must be a positive integer");
        expect(ddb.send).not.toHaveBeenCalled();
    });
});
