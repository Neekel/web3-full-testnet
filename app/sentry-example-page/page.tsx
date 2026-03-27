"use client"

import * as Sentry from "@sentry/nextjs"
import { useEffect, useState } from "react"

export default function SentryExamplePage() {
  const [sentryStatus, setSentryStatus] = useState<string>("Checking...")

  useEffect(() => {
    // Check if Sentry is initialized
    const client = Sentry.getClient()
    if (client) {
      const options = client.getOptions()
      setSentryStatus(options.dsn ? `✅ Sentry initialized with DSN` : `❌ DSN is missing`)
    } else {
      setSentryStatus("❌ Sentry client not initialized")
    }
  }, [])

  return (
    <div className="min-h-screen bg-black flex items-center justify-center">
      <div className="text-center max-w-md">
        <h1 className="text-3xl font-bold text-[#FF9500] mb-4">
          Sentry Error Testing
        </h1>
        
        <div className="mb-8 p-4 bg-white/5 rounded">
          <p className="text-white/70 text-sm mb-2">Sentry Status:</p>
          <p className="text-white font-mono text-sm">{sentryStatus}</p>
        </div>
        
        <div className="space-y-4">
          <button
            onClick={() => {
              console.log("Throwing client error...")
              throw new Error("Sentry Test Error - Client Side")
            }}
            className="block w-full px-6 py-3 bg-red-500 text-white font-bold hover:bg-red-600 transition"
          >
            Trigger Client Error
          </button>

          <button
            onClick={async () => {
              console.log("Calling server API...")
              try {
                const res = await fetch("/api/sentry-example-api")
                const data = await res.json()
                console.log(data)
              } catch (error) {
                console.error("Server error:", error)
              }
            }}
            className="block w-full px-6 py-3 bg-orange-500 text-white font-bold hover:bg-orange-600 transition"
          >
            Trigger Server Error
          </button>

          <button
            onClick={() => {
              console.log("Sending test message...")
              Sentry.captureMessage("Test message from Sentry", "info")
              alert("Message sent to Sentry! Check your dashboard.")
            }}
            className="block w-full px-6 py-3 bg-blue-500 text-white font-bold hover:bg-blue-600 transition"
          >
            Send Test Message
          </button>

          <a
            href="/"
            className="block w-full px-6 py-3 bg-[#FF9500] text-black font-bold hover:bg-[#FFB340] transition"
          >
            Back to Home
          </a>
        </div>

        <p className="mt-8 text-white/50 text-sm">
          Click buttons to test Sentry error tracking
        </p>
      </div>
    </div>
  )
}
