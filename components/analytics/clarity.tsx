"use client"

import { useEffect } from 'react'
import Script from 'next/script'

declare global {
  interface Window {
    clarity?: (action: string, ...args: any[]) => void
  }
}

export function MicrosoftClarity() {
  // Hardcoded Clarity Project ID
  const clarityId = "w2i9zli49i"

  useEffect(() => {
    if (clarityId && typeof window !== 'undefined') {
      console.log('[Clarity] Initialized with project:', clarityId)
    }
  }, [clarityId])

  return (
    <Script
      id="microsoft-clarity"
      strategy="afterInteractive"
      dangerouslySetInnerHTML={{
        __html: `
          (function(c,l,a,r,i,t,y){
            c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
            t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
            y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
          })(window, document, "clarity", "script", "${clarityId}");
        `,
      }}
    />
  )
}
