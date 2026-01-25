import { TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { v4 as uuidv4 } from "uuid";
import { ddb } from "../lib/dynamoClient";
import { json, parseBody } from "../lib/http";
import { LoanItem } from "../types/loan";
import { LoanResponse } from "../types/loanResponse";

function parseDueDate(value: string): Date | null{
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return null;
    }
    const [y, m, d] = value.split("-").map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
        return null; 
    }
    return date;
}

export const handler = async (event: any) => {
    const body: LoanItem = parseBody(event);
    if (!body) return json(400, { message: "Invalid JSON body" });

    const { memberId, bookId, dueAt } = body;
    if (!memberId || !bookId || !dueAt) {
        return json(400, { message: "memberId, bookId and dueAt are required" });
    }

    const dueDate: Date | null = parseDueDate(dueAt);

    if (!dueDate) {
        return json(400, { message: "Malformed dueAt" });
    }

    const loanId = uuidv4();
    const now = new Date().toISOString();

    const item: LoanItem = {
        PK: `BOOK#${bookId}`,
        SK: `ACTIVE_LOAN`,
        GSI1PK: `MEMBER#${memberId}`,
        GSI1SK: now,
        GSI2PK: "DUE",
        GSI2SK: `${dueAt}#${loanId}`,
        loanId,
        memberId,
        bookId,
        loanedAt: now,
        dueAt
    };

    const tableName = process.env.TABLE_NAME;
    if (!tableName) {
        throw new Error("TABLE_NAME environment variable is not set");
    }

    try {
        await ddb.send(
            new TransactWriteCommand({
                TransactItems: [
                    {
                        Put: {
                            TableName: tableName,
                            Item: item,
                            ConditionExpression: "attribute_not_exists(PK)"
                        }
                    }
                ]
            })
        );
    } catch (error: any) {
        if (error?.name === "TransactionCanceledException") {
            return json(409, { message: "Book already has an active loan" });
        }
        throw error;
    }

    const responseBody: LoanResponse = {
        loanId,
        memberId,
        bookId,
        loanedAt: now,
        dueAt
    };

    return json(201, responseBody);
};
