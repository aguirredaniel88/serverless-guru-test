import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import { ddb } from "../lib/dynamoClient";
import { json } from "../lib/http";
import { LoanResponse } from "../types/loanResponse";
import { LoanItem } from "../types/loan";

export const handler = async (event: any) => {
  const loanId = event?.pathParameters?.loanId;
  if (!loanId) return json(400, { message: "loanId is required" });

  const tableName = process.env.TABLE_NAME;
  const loanByIdIndex = process.env.LOAN_BY_ID_INDEX || "LoanById";
  if (!tableName) {
    throw new Error("TABLE_NAME environment variable is not set");
  }

  const res = await ddb.send(
    new QueryCommand({
      TableName: tableName,
      IndexName: loanByIdIndex,
      KeyConditionExpression: "GSI3PK = :loanId",
      ExpressionAttributeValues: {
        ":loanId": `LOAN#${loanId}`
      },
      Limit: 1
    })
  );

  const item: LoanItem | undefined = res.Items?.[0] as LoanItem | undefined;
  if (!item) return json(404, { message: "Loan not found" });

  const responseBody: LoanResponse = {
    loanId: item.loanId,
    memberId: item.memberId,
    bookId: item.bookId,
    loanedAt: item.loanedAt,
    dueAt: item.dueAt
  };

  return json(200, responseBody);
};
