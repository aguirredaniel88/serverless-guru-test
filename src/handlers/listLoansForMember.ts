import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import { ddb } from "../lib/dynamoClient";
import { json } from "../lib/http";
import { LoanResponse } from "../types/loanResponse";
import { LoanItem } from "../types/loan";

export const handler = async (event: any) => {
  const memberId = event?.pathParameters?.memberId;
  if (!memberId) return json(400, { message: "memberId is required" });

  const rawLimit = event?.queryStringParameters?.limit;
  const parsedLimit = rawLimit === undefined || rawLimit === "" ? 25 : Number(rawLimit);
  if (!Number.isFinite(parsedLimit) || !Number.isInteger(parsedLimit) || parsedLimit <= 0) {
    return json(400, { message: "limit must be a positive integer" });
  }
  const limit = Math.min(parsedLimit, 100);
  const tableName = process.env.TABLE_NAME;
  const indexName = process.env.MEMBER_LOANS_INDEX;
  if (!tableName || !indexName) {
    throw new Error("TABLE_NAME or MEMBER_LOANS_INDEX environment variable is not set");
  }

  const res = await ddb.send(
    new QueryCommand({
      TableName: tableName,
      IndexName: indexName,
      KeyConditionExpression: "GSI1PK = :pk",
      ExpressionAttributeValues: {
        ":pk": `MEMBER#${memberId}`
      },
      ScanIndexForward: false,
      Limit: limit
    })
  );

  const items = (res.Items || []) as LoanItem[];

  return json(200, {
    memberId,
    count: res.Count || 0,
    items: items.map(
      (item): LoanResponse => ({
        loanId: item.loanId,
        memberId: item.memberId,
        bookId: item.bookId,
        loanedAt: item.loanedAt,
        dueAt: item.dueAt
      })
    )
  });
};
