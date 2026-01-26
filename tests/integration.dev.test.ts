import { LoanResponse } from "../src/types/loanResponse";

const baseUrl = (process.env.API_BASE_URL || process.env.INTEGRATION_BASE_URL || "").replace(/\/$/, "");
const describeIntegration = baseUrl ? describe : describe.skip;

function yyyymmddPlus(days: number): string {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
}

describeIntegration("dev integration: loan lifecycle", () => {
    const headers = { "Content-Type": "application/json" };
    const memberId = `int-member-${Date.now()}`;
    const bookId = `int-book-${Date.now()}`;
    const initialDueAt = yyyymmddPlus(14);
    const extendedDueAt = yyyymmddPlus(30);
    let loanId: string;

    test("create, fetch, list, extend, return, then verify gone", async () => {
        // Create
        const createRes = await fetch(`${baseUrl}/loans`, {
            method: "POST",
            headers,
            body: JSON.stringify({ memberId, bookId, dueAt: initialDueAt })
        });
        expect(createRes.status).toBe(201);
        const created = await createRes.json() as LoanResponse;
        loanId = created.loanId;
        expect(created).toMatchObject({ memberId, bookId, dueAt: initialDueAt });

        // Get
        const getRes = await fetch(`${baseUrl}/loans/${loanId}`);
        expect(getRes.status).toBe(200);
        const fetched = await getRes.json() as LoanResponse;
        expect(fetched.loanId).toBe(loanId);

        // List by member
        const listRes = await fetch(`${baseUrl}/members/${memberId}/loans`);
        expect(listRes.status).toBe(200);
        const listBody = await listRes.json() as any;
        const loans = listBody.items as LoanResponse[]
        expect(loans.some((i: any) => i.loanId === loanId)).toBe(true);

        // Extend
        const extendRes = await fetch(`${baseUrl}/loans/${loanId}/extend`, {
            method: "PATCH",
            headers,
            body: JSON.stringify({ dueAt: extendedDueAt })
        });
        expect(extendRes.status).toBe(200);
        const extended = await extendRes.json() as LoanResponse;
        expect(extended.dueAt).toBe(extendedDueAt);

        // Return
        const returnRes = await fetch(`${baseUrl}/loans/${loanId}`, { method: "DELETE" });
        expect(returnRes.status).toBe(200);

        // Verify gone
        const getAfterDelete = await fetch(`${baseUrl}/loans/${loanId}`);
        expect(getAfterDelete.status).toBe(404);
    });
});

if (!baseUrl) {
    // eslint-disable-next-line no-console
    console.warn("Skipping integration tests: set API_BASE_URL or INTEGRATION_BASE_URL to the dev stage URL.");
}
