
import {
    clerkMiddleware,
    createRouteMatcher,
    clerkClient,
} from "@clerk/nextjs/server"

import { NextRequest, NextResponse } from "next/server"

const isPublicRoute = createRouteMatcher([
    "/",
    "/api/webhooks(.*)",
])

const isOnboardingRoute = createRouteMatcher([
    "/onboarding",
])

const isAdminRoute = createRouteMatcher([
    "/admin",
    "/admin(.*)",
])

const isEmployeeRoute = createRouteMatcher([
    "/employee",
    "/employee(.*)",
])

export default clerkMiddleware(async (auth, req: NextRequest) => {

    const { userId, sessionClaims, redirectToSignIn } = await auth()

    // Allow public routes
    if (isPublicRoute(req)) {
        return NextResponse.next()
    }

    // Require authentication
    if (!userId) {
        return redirectToSignIn({
            returnBackUrl: req.url,
        })
    }

    // Read metadata from the current session token
    let metadata = sessionClaims?.metadata as {
        onboardingCompleted?: boolean
        role?: "ADMIN" | "EMPLOYEE"
        companyId?: string
    } | undefined

    /*
     * IMPORTANT:
     * Clerk session claims can be stale immediately after
     * updateUserMetadata().
     *
     * If the session says onboarding is incomplete,
     * check Clerk directly for the latest public metadata.
     */
    if (!metadata?.onboardingCompleted || !metadata?.role) {

        const clerk = await clerkClient()
        const user = await clerk.users.getUser(userId)

        metadata = user.publicMetadata as {
            onboardingCompleted?: boolean
            role?: "ADMIN" | "EMPLOYEE"
            companyId?: string
        }
    }

    const isOnboarded = metadata?.onboardingCompleted === true
    const role = metadata?.role

    // Redirect users who haven't completed onboarding
    if (!isOnboarded) {
        if (!isOnboardingRoute(req)) {
            return NextResponse.redirect(
                new URL("/onboarding", req.url)
            )
        }

        return NextResponse.next()
    }

    // Redirect onboarded users away from onboarding
    if (isOnboardingRoute(req)) {

        if (role === "ADMIN") {
            return NextResponse.redirect(
                new URL("/admin", req.url)
            )
        }

        if (role === "EMPLOYEE") {
            return NextResponse.redirect(
                new URL("/employee", req.url)
            )
        }

        return NextResponse.redirect(
            new URL("/", req.url)
        )
    }

    // Protect admin routes
    if (isAdminRoute(req)) {
        
        if (role !== "ADMIN") {
            return NextResponse.redirect(
                new URL("/employee", req.url)
            )
        }

        return NextResponse.next()
    }

    // Protect employee routes
    if (isEmployeeRoute(req)) {

        if (role !== "EMPLOYEE") {
            return NextResponse.redirect(
                new URL("/", req.url)
            )
        }

        return NextResponse.next()
    }

    return NextResponse.next()
})

export const config = {
    matcher: [
        "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
        "/(api|trpc)(.*)",
    ],
}
