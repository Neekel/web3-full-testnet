"use client"

import * as Sentry from "@sentry/nextjs"

export default function SentryExamplePage() {
  return (
    <div className="min-h-screen bg-black flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-[#FF9500] mb-8">
          Sentry Error Testing
        </h1>
        
        <div className="space-y-4">
          <button
            onClick={() => {
              throw new Error("Sentry Test Error - Client Side")
            }}
            className="block w-full px-6 py-3 bg-red-500 text-white font-bold hover:bg-red-600 transition"
          >
            Trigger Client Error
          </button>

          <button
            onClick={async () => {
              const res = await fetch("/api/sentry-example-api")
              const data = await res.json()
              console.log(data)
            }}
            className="block w-full px-6 py-3 bg-orange-500 text-white font-bold hover:bg-orange-600 transition"
          >
            Trigger Server Error
          </button>

          <button
            onClick={() => {
              Sentry.captureMessage("Test message from Sentry", "info")
              alert("Message sent to Sentry!")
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
