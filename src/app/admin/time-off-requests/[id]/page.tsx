import { auth } from "@clerk/nextjs/server";
import { redirect, notFound } from "next/navigation";
import { cn, formatDate, calculateDays } from "@/lib/utils";
import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import ApproveRejectButtons from "@/components/approve-reject-button";
import { buttonVariants } from "@/components/ui/button";

type TimeOffRequestProps = {
  params:Promise<{id:string}>
}

const page = async ({
  params,
}:TimeOffRequestProps) => {
  const { userId } = await auth();

  if (!userId) {
    redirect("/");
  }

  const { id } = await params;

  const request = await prisma.timeOffRequest.findUnique({
    where: {
      id,
    },
    include: {
      employee: true,
    },
  });

  if (!request) {
    return notFound();
  }

  const employee = await prisma.user.findUnique({
    where: {
      id: request?.employeeId,
    },
    include: {
      company: true,
    },
  });

  const manager = await prisma.user.findUnique({
    where: {
      clerkId: userId,
    },
    include: {
      company: true,
    },
  });

  if (manager?.companyId !== employee?.companyId) {
    redirect("/admin/time-off-requests");
  }

  const daysCount = calculateDays(request.startDate, request.endDate);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div className="flex flex-col space-y-2">
          <Link
            href="/admin/time-off-requests"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-fit")}
          >
            Back to Time Off Requests
          </Link>
          <h1 className="text-3xl font-bold">Time off request details</h1>
        </div>
        {request.status === "PENDING" && <ApproveRejectButtons id={id} />}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="rounded-lg border bg-card text-card-foreground shadow-sm">
          <div className="p-6 flex flex-col space-y-1.5">
            <h3 className="text-xl font-semibold leading-none tracking-tight">
              Request Information
            </h3>
          </div>
          <div className="px-6 pb-4">
            <dl className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <dt className="text-sm font-medium text-muted-foreground">Status</dt>
                <dd>
                  <Badge
                    variant={
                      request.status === "PENDING"
                        ? "secondary"
                        : request.status === "APPROVED"
                        ? "default"
                        : "destructive"
                    }
                  >
                    {request.status.charAt(0) + request.status.slice(1).toLowerCase()}
                  </Badge>
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="text-sm font-medium text-muted-foreground">Type</dt>
                <dd>{request.type}</dd>
              </div>
              <div className="space-y-1">
                <dt className="text-sm font-medium text-muted-foreground">
                  Start Date
                </dt>
                <dd>{formatDate(request.startDate)}</dd>
              </div>
              <div className="space-y-1">
                <dt className="text-sm font-medium text-muted-foreground">End Date</dt>
                <dd>{formatDate(request.endDate)}</dd>
              </div>
              <div className="space-y-1">
                <dt className="text-sm font-medium text-muted-foreground">Duration</dt>
                <dd>
                  {daysCount} day{daysCount !== 1 ? "s" : ""}
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="text-sm font-medium text-muted-foreground">
                  Working days
                </dt>
                <dd>
                  {request.workingDaysCount} day
                  {request.workingDaysCount !== 1 ? "s" : ""}
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="text-sm font-medium text-muted-foreground">Created</dt>
                <dd>{formatDate(request.createdAt)}</dd>
              </div>
              {request.reason && (
                <div className="grid col-span-2">
                  <dt className="text-sm font-medium text-muted-foreground">Reason</dt>
                  <dd>{request.reason}</dd>
                </div>
              )}
              {request.notes && (
                <div className="grid col-span-2">
                  <dt className="text-sm font-medium text-muted-foreground">Notes</dt>
                  <dd>{request.notes}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>
        <div className="rounded-lg border bg-card text-card-foreground shadow-sm">
          <div className="p-6 flex flex-col space-y-1.5">
            <h3 className="text-xl font-semibold leading-none tracking-tight">
              Employee Information
            </h3>
          </div>
          <div className="px-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <dt className="text-sm font-medium text-muted-foreground">Name</dt>
                <dd>
                  {request.employee.firstName}{request.employee.lastName ? ` ${request.employee.lastName}` : ""}
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="text-sm font-medium text-muted-foreground">Email</dt>
                <dd>{request.employee.email}</dd>
              </div>
              <div className="space-y-1">
                <dt className="text-sm font-medium text-muted-foreground">Role</dt>
                <dd>{request.employee.role}</dd>
              </div>
              <div className="space-y-1">
                <dt className="text-sm font-medium text-muted-foreground">
                  Department
                </dt>
                <dd>
                  {request.employee.department
                    ? request.employee.department
                    : "N/A"}
                </dd>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default page;