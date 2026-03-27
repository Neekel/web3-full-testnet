import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"

export async function GET() {
  throw new Error("Sentry Test Error - Server Side API")
  
  return NextResponse.json({ message: "This should not be reached" })
}
