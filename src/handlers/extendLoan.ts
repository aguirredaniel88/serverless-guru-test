import { QueryCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { ddb } from "../lib/dynamoClient";
import { json, parseBody } from "../lib/http";
import { parseDate } from "../lib/dateUtil";
import { LoanResponse } from "../types/loanResponse";
import { LoanItem } from "../types/loan";

export const handler = async (event: any) => {
  const loanId = event?.pathParameters?.loanId;
  if (!loanId) return json(400, { message: "loanId is required" });

  const body = parseBody(event);
  const newDueAt = body?.dueAt;
  if (!newDueAt) return json(400, { message: "dueAt is required" });
  if (!parseDate(newDueAt)) {
    return json(400, { message: "dueAt must be YYYY-MM-DD" });
  }

  const tableName = process.env.TABLE_NAME;
  const loanByIdIndex = process.env.LOAN_BY_ID_INDEX || "LoanById";
  if (!tableName) {
    throw new Error("TABLE_NAME environment variable is not set");
  }

  const lookup = await ddb.send(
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

  const loanItem = lookup.Items?.[0];
  if (!loanItem) {
    return json(404, { message: "Loan not found" });
  }

  const pk = loanItem.PK;
  const sk = loanItem.SK;

  try {
    const res = await ddb.send(
      new UpdateCommand({
        TableName: tableName,
        Key: { PK: pk, SK: sk },
        ConditionExpression:
          "attribute_exists(PK) AND loanId = :loanId AND dueAt <= :newDue",
        UpdateExpression: "SET dueAt = :newDue, GSI2SK = :newGsi2",
        ExpressionAttributeValues: {
          ":loanId": loanId,
          ":newDue": newDueAt,
          ":newGsi2": `${newDueAt}#${loanId}`
        },
        ReturnValues: "ALL_NEW"
      })
    );

    const updated = res.Attributes as LoanItem | undefined;
    const response: LoanResponse[] = updated
      ? [
          {
            loanId: updated.loanId,
            memberId: updated.memberId,
            bookId: updated.bookId,
            loanedAt: updated.loanedAt,
            dueAt: updated.dueAt
          }
        ]
      : [];

    // Convert to array for typing, then return the single updated record expected by callers/tests.
    return json(200, response[0] || { message: "Extended" });
  } catch (err: any) {
    if (err?.name === "ConditionalCheckFailedException") {
      return json(409, { message: "Loan not found or new due date earlier than current" });
    }
    console.error("Failed to extend loan", err);
    return json(500, { message: "Failed to extend loan" });
  }
};
