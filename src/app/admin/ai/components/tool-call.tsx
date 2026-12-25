"use client";

import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Search,
  ShieldAlert,
  UserCheck,
  UserX,
  Users,
  XCircle,
  type LucideIcon,
} from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

import { cn } from "@/lib/utils";

// --------------------------------------------------
// Types
// --------------------------------------------------

export interface GenericToolPart {
  type: string;
  toolCallId: string;
  state:
    | "input-streaming"
    | "input-available"
    | "approval-requested"
    | "approval-responded"
    | "output-available"
    | "output-error"
    | "output-denied";

  input?: unknown;
  output?: unknown;
  errorText?: string;

  approval?: {
    id: string;
    approved?: boolean;
    reason?: string;
    isAutomatic?: boolean;
  };
}

interface ToolMeta {
  icon: LucideIcon;
  label: string;
  runningLabel: string;
}

interface ToolCallProps {
  part: GenericToolPart;
  onRespond: (approvalId: string, approved: boolean) => void;
  // Confirms this one and leaves every other pending approval unconfirmed.
  onConfirmOnly?: (approvalId: string) => void;
  // Requests already returned by earlier tool calls, so the approval card can show who is affected.
  knownRequests?: Map<string, RequestItem>;
  // Approvals in the same message still waiting for the admin's answer.
  pendingApprovals?: number;
}

// --------------------------------------------------
// Tool metadata
// --------------------------------------------------

const DEFAULT_META: ToolMeta = {
  icon: AlertTriangle,
  label: "Tool execution",
  runningLabel: "Running tool...",
};

const TOOL_META: Record<string, ToolMeta> = {
  get_recent_request: {
    icon: CheckCircle2,
    label: "Getting recent request",
    runningLabel: "Getting the latest request...",
  },

  search_request: {
    icon: Search,
    label: "Searching requests",
    runningLabel: "Searching time-off requests...",
  },

  find_conflicts: {
    icon: CalendarClock,
    label: "Checking who is off",
    runningLabel: "Looking for overlapping time off...",
  },

  get_employee_balance: {
    icon: Users,
    label: "Checking balances",
    runningLabel: "Looking up employee balances...",
  },

  approve_request: {
    icon: UserCheck,
    label: "Approving request",
    runningLabel: "Approving the request...",
  },

  reject_request: {
    icon: UserX,
    label: "Rejecting request",
    runningLabel: "Rejecting the request...",
  },
};

// --------------------------------------------------
// Helpers
// --------------------------------------------------

function getToolName(type: string) {
  return type.startsWith("tool-") ? type.slice("tool-".length) : type;
}

function shortId(id: unknown) {
  if (typeof id !== "string") return String(id);
  return id.length > 10 ? `${id.slice(0, 8)}…` : id;
}

function describeAction(
  toolName: string,
  input: unknown,
  knownRequests?: Map<string, RequestItem>
) {
  if (toolName === "approve_request" || toolName === "reject_request") {
    const verb = toolName === "approve_request" ? "Approve" : "Reject";
    const requestId = (input as { requestId?: unknown } | undefined)?.requestId;
    const request =
      typeof requestId === "string" ? knownRequests?.get(requestId) : undefined;

    if (request) {
      const name = `${request.employee.firstName} ${request.employee.lastName ?? ""}`.trim();
      return `${verb} ${name}'s ${request.type.toLowerCase()} request (${formatDate(
        request.startDate
      )} – ${formatDate(request.endDate)}, ${request.workingDaysCount} working day(s)).`;
    }

    return `${verb} request ${shortId(requestId)}.`;
  }

  if (toolName === "get_recent_request") {
    return "Retrieve the most recently created time-off request.";
  }

  if (toolName === "search_request") {
    return "Search and filter company time-off requests.";
  }

  return `Execute ${toolName.replaceAll("_", " ")}.`;
}

function summarizeOutput(toolName: string, output: unknown) {
  if (!output || typeof output !== "object") {
    return "Completed successfully.";
  }

  const result = output as Record<string, unknown>;

  if (result.success === false) {
    return typeof result.error === "string"
      ? result.error
      : "The tool returned an unsuccessful result.";
  }

  if (toolName === "get_recent_request") {
    return result.request
      ? "Retrieved the most recent request."
      : "No request returned.";
  }

  if (
    (toolName === "approve_request" || toolName === "reject_request") &&
    result.request
  ) {
    return `Request is now ${(result.request as RequestItem).status}.`;
  }

  if (
    (toolName === "search_request" || toolName === "find_conflicts") &&
    Array.isArray(result.requests)
  ) {
    return `Found ${result.requests.length} request(s).`;
  }

  if (toolName === "get_employee_balance" && Array.isArray(result.employees)) {
    return `Found ${result.employees.length} employee(s).`;
  }

  return "Completed successfully.";
}

// --------------------------------------------------
// Request output types
// --------------------------------------------------

export interface RequestItem {
  id: string;
  type: string;
  status: string;
  startDate: string;
  endDate: string;
  workingDaysCount: number;
  reason: string | null;
  employee: {
    firstName: string;
    lastName: string | null;
    department: string | null;
  };
}

function formatDate(value: string) {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString();
}

// --------------------------------------------------
// Request output component
// --------------------------------------------------

function RequestMiniList({ requests }: { requests: RequestItem[] }) {
  if (requests.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        No requests found.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full text-left text-xs">
        <thead className="border-b bg-muted/50">
          <tr>
            <th className="p-2 font-medium">Employee</th>
            <th className="p-2 font-medium">Type</th>
            <th className="p-2 font-medium">Status</th>
            <th className="p-2 font-medium">Dates</th>
            <th className="p-2 font-medium">Days</th>
          </tr>
        </thead>

        <tbody>
          {requests.map((request) => (
            <tr key={request.id} className="border-b last:border-0">
              <td className="p-2">
                {request.employee.firstName}{" "}
                {request.employee.lastName ?? ""}
              </td>

              <td className="p-2">{request.type}</td>

              <td className="p-2">{request.status}</td>

              <td className="whitespace-nowrap p-2">
                {formatDate(request.startDate)} –{" "}
                {formatDate(request.endDate)}
              </td>

              <td className="p-2">{request.workingDaysCount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// --------------------------------------------------
// Employee balance output component
// --------------------------------------------------

interface EmployeeBalanceItem {
  id: string;
  firstName: string;
  lastName: string | null;
  department: string | null;
  availableDays: number;
  pendingDays: number;
}

function EmployeeBalanceList({ employees }: { employees: EmployeeBalanceItem[] }) {
  if (employees.length === 0) {
    return <p className="text-xs text-muted-foreground">No employees found.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full text-left text-xs">
        <thead className="border-b bg-muted/50">
          <tr>
            <th className="p-2 font-medium">Employee</th>
            <th className="p-2 font-medium">Department</th>
            <th className="p-2 font-medium">Available</th>
            <th className="p-2 font-medium">Pending</th>
          </tr>
        </thead>

        <tbody>
          {employees.map((employee) => (
            <tr key={employee.id} className="border-b last:border-0">
              <td className="p-2">
                {employee.firstName} {employee.lastName ?? ""}
              </td>
              <td className="p-2">{employee.department ?? "—"}</td>
              <td className="p-2">{employee.availableDays}</td>
              <td className="p-2">{employee.pendingDays}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// --------------------------------------------------
// Tool output router
// --------------------------------------------------

function ToolOutputDetail({
  toolName,
  output,
}: {
  toolName: string;
  output: unknown;
}) {
  if (!output || typeof output !== "object") return null;

  const result = output as Record<string, unknown>;

  if (result.success === false) {
    return null;
  }

  if (toolName === "get_recent_request" && result.request) {
    return (
      <RequestMiniList
        requests={[result.request as RequestItem]}
      />
    );
  }

  if (
    (toolName === "approve_request" || toolName === "reject_request") &&
    result.request
  ) {
    return <RequestMiniList requests={[result.request as RequestItem]} />;
  }

  if (
    (toolName === "search_request" || toolName === "find_conflicts") &&
    Array.isArray(result.requests)
  ) {
    return (
      <RequestMiniList
        requests={result.requests as RequestItem[]}
      />
    );
  }

  if (toolName === "get_employee_balance" && Array.isArray(result.employees)) {
    return <EmployeeBalanceList employees={result.employees as EmployeeBalanceItem[]} />;
  }

  return null;
}

// --------------------------------------------------
// Main ToolCall component
// --------------------------------------------------

export function ToolCall({
  part,
  onRespond,
  onConfirmOnly,
  knownRequests,
  pendingApprovals = 0,
}: ToolCallProps) {
  const toolName = getToolName(part.type);

  const meta = TOOL_META[toolName] ?? DEFAULT_META;
  const Icon = meta.icon;

  // Tool execution states
  const isRunning =
    part.state === "input-streaming" ||
    part.state === "input-available";

  const isAwaitingApproval =
    part.state === "approval-requested" &&
    !part.approval?.isAutomatic;

  const isAutoApproving =
    part.state === "approval-requested" &&
    part.approval?.isAutomatic;

  const isResponded = part.state === "approval-responded";

  const isDenied = part.state === "output-denied";

  const isError = part.state === "output-error";

  const isDone = part.state === "output-available";

  const isWorking = isRunning || isAutoApproving || isResponded;

  // Approval UI
  if (isAwaitingApproval && part.approval) {
    const approvalId = part.approval.id;

    return (
      <Card className="max-w-md gap-3 border-amber-300/70 bg-amber-50/70 py-3 dark:border-amber-900/60 dark:bg-amber-950/20">
        <CardContent className="space-y-3 px-4">
          <div className="flex items-center gap-2 text-sm font-medium text-amber-900 dark:text-amber-300">
            <ShieldAlert className="size-4" />
            Confirmation needed
          </div>

          <p className="text-sm text-muted-foreground">
            {describeAction(toolName, part.input, knownRequests)}
          </p>

          <Separator className="bg-amber-200/70 dark:bg-amber-900/50" />

          <div className="flex flex-wrap justify-end gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => onRespond(approvalId, false)}
            >
              Cancel
            </Button>

            {pendingApprovals > 1 && onConfirmOnly && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onConfirmOnly(approvalId)}
              >
                Confirm only this one
              </Button>
            )}

            <Button
              size="sm"
              onClick={() => onRespond(approvalId, true)}
            >
              Confirm
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Normal tool execution UI
  return (
    <Card
      className={cn(
        "max-w-md gap-2 py-3",
        isError && "border-destructive/50",
        isDenied && "border-amber-300/50"
      )}
    >
      <CardContent className="space-y-2 px-4">
        <div className="flex items-center gap-2 text-sm">
          {isWorking ? (
            <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" />
          ) : isError ? (
            <XCircle className="size-4 shrink-0 text-destructive" />
          ) : isDenied ? (
            <AlertTriangle className="size-4 shrink-0 text-amber-600" />
          ) : (
            <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
          )}

          <Icon className="size-3.5 shrink-0 text-muted-foreground" />

          <span className="font-medium">{meta.label}</span>
        </div>

        <p className="pl-6 text-xs text-muted-foreground">
          {isRunning && meta.runningLabel}

          {isAutoApproving && "Auto-approved, running..."}

          {isResponded &&
            (part.approval?.approved
              ? pendingApprovals > 0
                ? `Confirmed. Waiting for your other ${pendingApprovals} confirmation(s) before running...`
                : "Confirmed, running..."
              : pendingApprovals > 0
                ? `Cancelled. Waiting for your other ${pendingApprovals} confirmation(s)...`
                : "Cancelling...")}

          {isDenied &&
            (part.approval?.reason ||
              "This action was cancelled and did not run.")}

          {isError &&
            (part.errorText || "Something went wrong running this tool.")}

          {isDone && summarizeOutput(toolName, part.output)}
        </p>

        {isDone && (
          <div className="pl-6">
            <ToolOutputDetail
              toolName={toolName}
              output={part.output}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}