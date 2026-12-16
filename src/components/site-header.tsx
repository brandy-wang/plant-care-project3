import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { Suspense } from "react";

export function SiteHeader() {
  return (
    <header className="mx-auto flex w-full max-w-2xl items-center justify-between px-4 py-4">
      <Link href="/" className="flex items-center gap-2 text-lg font-semibold text-green-900">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="M5 19c0-8 6-14 14-14 0 8-6 14-14 14zM5 19l7-7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Plantcast
      </Link>
      <nav className="flex min-h-11 items-center gap-2 text-sm">
        <Suspense>
          <Show when="signed-out">
            <SignInButton>
              <button className="h-11 rounded-full px-4 font-medium text-green-900 hover:bg-green-50">Sign in</button>
            </SignInButton>
            <SignUpButton>
              <button className="h-11 rounded-full bg-green-900 px-4 font-medium text-white hover:bg-green-800">
                Sign up
              </button>
            </SignUpButton>
          </Show>
          <Show when="signed-in">
            <Link href="/home" className="h-11 rounded-full px-4 leading-[44px] font-medium hover:bg-green-50">
              My plants
            </Link>
            <UserButton />
          </Show>
        </Suspense>
      </nav>
    </header>
  );
}
