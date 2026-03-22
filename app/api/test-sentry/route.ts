import { NextResponse } from "next/server"
import * as Sentry from "@sentry/nextjs"

export async function GET() {
  try {
    // Test Sentry error capture
    Sentry.captureMessage("Sentry test message from API", {
      level: "info",
      tags: {
        test: true,
        endpoint: "/api/test-sentry"
      }
    })

    // Test error capture
    const testError = new Error("Test error from Sentry integration")
    Sentry.captureException(testError, {
      tags: {
        test: true,
        type: "integration_test"
      },
      extra: {
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV
      }
    })

    return NextResponse.json({
      success: true,
      message: "Sentry test events sent! Check your Sentry dashboard.",
      dsn: process.env.NEXT_PUBLIC_SENTRY_DSN ? "configured" : "not configured",
      environment: process.env.NODE_ENV
    })
  } catch (error) {
    console.error("[Test Sentry] Error:", error)
    return NextResponse.json(
      { success: false, error: "Failed to send test events" },
      { status: 500 }
    )
  }
}
