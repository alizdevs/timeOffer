import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import CompanyProfileForm from "@/components/company-profile-form";


const page = async () => {
  const { userId } = await auth();

  if (!userId) {
    redirect("/");
  }

  const user = await prisma.user.findUnique({
    where: {
      clerkId: userId,
    },
    select: {
      role: true,
      companyId: true,
    },
  });

  if (!user) {
    redirect("/onboarding");
  }

  if (user.role !== "ADMIN") {
    redirect("/");
  }

  const company = await prisma.company.findUnique({
    where: {
      id: user.companyId,
    },
    select: {
      id: true,
      name: true,
      logo: true,
      website: true,
    },
  });

  if (!company) {
    redirect("/onboarding");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Company Profile</h1>
        <p className="text-muted-foreground">Update your company profile</p>
      </div>
      <CompanyProfileForm
        initialData={{
          name: company.name,
          website: company.website || "",
          logo: company.logo || "",
        }}
      />
    </div>
  );
};

export default page;