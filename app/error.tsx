'use client'
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="bound section">
      <h1>We couldn’t open this space.</h1>
      <p>Check the connection or sign in again. Changes that were already saved will still be there.</p>
      <div className="row">
        <button onClick={reset} className="btn">
          Try again
        </button>
        <a href="/">Return home</a>
      </div>
    </main>
  )
}
