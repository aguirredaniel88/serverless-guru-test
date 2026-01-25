import { DeleteCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { ddb } from "../lib/dynamoClient";
import { json } from "../lib/http";

export const handler = async (event: any) => {
  const loanId = event?.pathParameters?.loanId;
  if (!loanId) return json(400, { message: "loanId is required" });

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
      new DeleteCommand({
        TableName: tableName,
        Key: { PK: pk, SK: sk },
        ExpressionAttributeValues: {
          ":loanId": loanId
        },
        ConditionExpression:
          "attribute_exists(PK) AND loanId = :loanId"
      })
    );

    return json(200, res.Attributes || { message: "Loan returned" });
  } catch (err: any) {
    if (err?.name === "ConditionalCheckFailedException") {
      return json(404, { message: "Loan not found or already returned" });
    }
    console.error("Failed to return loan", err);
    return json(500, { message: "Failed to return loan" });
  }
};
