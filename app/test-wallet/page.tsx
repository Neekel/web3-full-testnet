import { SimpleWalletConnect } from "@/components/ui/simple-wallet-connect"

export default function TestWalletPage() {
  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-gray-900 border border-[#FF9500]/50 p-8 space-y-6">
        <h1 className="text-3xl font-bold text-[#FF9500] text-center">
          Test Wallet Connection
        </h1>
        
        <p className="text-white/70 text-center">
          Simple direct MetaMask connection without AppKit
        </p>
        
        <SimpleWalletConnect />
        
        <div className="text-xs text-white/50 space-y-1">
          <p>✅ Direct MetaMask connection</p>
          <p>✅ No AppKit modal</p>
          <p>✅ Simple and fast</p>
        </div>
      </div>
    </div>
  )
}
