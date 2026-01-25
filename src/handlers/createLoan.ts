import { PutCommand } from "@aws-sdk/lib-dynamodb";
import { v4 as uuidv4 } from "uuid";
import { ddb } from "../lib/dynamoClient";
import { json, parseBody } from "../lib/http";
import { LoanItem } from "../types/loan";

export const handler = async (event: any) => {
    const body: LoanItem = parseBody(event);
    if (!body) return json(400, { message: "Invalid JSON body" });

    const { memberId, bookId, dueAt } = body;
    if (!memberId || !bookId || !dueAt) {
        return json(400, { message: "memberId, bookId and dueAt are required" });
    }

    const loanId = uuidv4();
    const now = new Date().toISOString();

    const item: LoanItem = {
        PK: `LOAN#${loanId}`,
        SK: `MEMBER#${memberId}`,
        loanId,
        memberId,
        bookId,
        loanedAt: now,
        dueAt,
        status: "active"
    };

    const tableName = process.env.TABLE_NAME;
    if (!tableName) {
        throw new Error("TABLE_NAME environment variable is not set");
    }

    await ddb.send(
        new PutCommand({
            TableName: tableName,
            Item: item,
            ConditionExpression: "attribute_not_exists(PK)"
        })
    );

    return json(201, item);
};
