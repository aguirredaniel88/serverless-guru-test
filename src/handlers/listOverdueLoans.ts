import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import { ddb } from "../lib/dynamoClient";
import { json } from "../lib/http";
import { parseDate } from "../lib/dateUtil";
import { LoanResponse } from "../types/loanResponse";
import { LoanItem } from "../types/loan";

function todayYYYYMMDD(): string {
  const d = new Date();
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export const handler = async (event: any) => {
  const before = event?.queryStringParameters?.before || todayYYYYMMDD();
  console.log("before", before);
  if (!parseDate(before)) {
    return json(400, { message: "before must be YYYY-MM-DD" });
  }
  const tableName = process.env.TABLE_NAME;
  const indexName = process.env.DUE_DATE_INDEX;
  if (!tableName || !indexName) {
    throw new Error("TABLE_NAME or DUE_DATE_INDEX environment variable is not set");
  }
  const beforeKey = `${before}#~`;
  const res = await ddb.send(
    new QueryCommand({
      TableName: tableName,
      IndexName: indexName,
      KeyConditionExpression: "GSI2PK = :pk AND GSI2SK <= :before",
      ExpressionAttributeValues: {
        ":pk": "DUE",
        ":before": beforeKey
      }
    })
  );

  const items = (res.Items || []) as LoanItem[];

  return json(200, { 
    dueDate: before, 
    count: res.Count || 0, 
    items: items.map(
        (item): LoanResponse => ({
          loanId: item.loanId,
          memberId: item.memberId,
          bookId: item.bookId,
          loanedAt: item.loanedAt,
          dueAt: item.dueAt
        })
      ) });

};
