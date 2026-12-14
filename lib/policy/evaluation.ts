import type { PolicyCheckDetail } from "./types";

export interface GateEvaluationState {
  attemptId?: string;
  status:
    | "ALLOWED"
    | "DENIED"
    | "COMPLETED"
    | "PENDING_APPROVAL"
    | "PENDING"
    | "CANCELLED"
    | "REFUNDED"
    | "REVERSED"
    | "FAILED";
  amount: number;
  merchant: string;
  category: string;
  reason?: string;
  failedCheck?: string | null;
  paypalCalled: boolean;
  paypalOrderId: string | null;
  paypalCaptureId?: string | null;
  approvalToken?: string | null;
  approvalUrl?: string | null;
  aiExplanation?: string;
  checks?: {
    MANDATE_EXISTS?: PolicyCheckDetail;
    MANDATE_ACTIVE?: PolicyCheckDetail;
    MANDATE_NOT_REVOKED?: PolicyCheckDetail;
    CART_EXISTS?: PolicyCheckDetail;
    MERCHANT_ALLOWED?: PolicyCheckDetail;
    CATEGORY_ALLOWED?: PolicyCheckDetail;
    AMOUNT_VALID?: PolicyCheckDetail;
    BUDGET_SUFFICIENT?: PolicyCheckDetail;
  };
}
