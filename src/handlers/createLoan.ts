import { TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { v4 as uuidv4 } from "uuid";
import { ddb } from "../lib/dynamoClient";
import { json, parseBody } from "../lib/http";
import { LoanItem } from "../types/loan";
import { LoanResponse } from "../types/loanResponse";
;import { parseDate } from "../lib/dateUtil";


export const handler = async (event: any) => {
    const body: LoanItem = parseBody(event);
    if (!body) return json(400, { message: "Invalid JSON body" });

    const { memberId, bookId, dueAt } = body;
    if (!memberId || !bookId || !dueAt) {
        return json(400, { message: "memberId, bookId and dueAt are required" });
    }

    const dueDate: Date | null = parseDate(dueAt);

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
        GSI3PK: `LOAN#${loanId}`,
        GSI3SK: `BOOK#${bookId}`,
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
        loanId: item.loanId,
        memberId: item.memberId,
        bookId: item.bookId,
        loanedAt: item.loanedAt,
        dueAt: item.dueAt
    };

    return json(201, responseBody);
};
