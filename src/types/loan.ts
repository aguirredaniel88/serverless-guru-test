export interface LoanItem {
    PK: string;
    SK: string;
    loanId: string;
    memberId: string;
    bookId: string;
    loanedAt: string;
    dueAt: string;
    status: "active" | "returned";
}